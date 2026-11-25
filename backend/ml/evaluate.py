"""Evaluation, error analysis, and diagnostic visualizations for CrisisGrid Phase 1."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import joblib
import matplotlib
import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

from backend.ml.config import (
    DATA_ML_DIR,
    FIGURES_DIR,
    MODEL_ARTIFACT_PATH,
    MODEL_METADATA_PATH,
    REPORTS_DIR,
)
from backend.ml.preprocessing import validate_and_clean_dataframe
from backend.ml.schema import FEATURE_NAMES
from backend.ml.train import heuristic_baseline_predict


def _top_k_critical_recall(df: pd.DataFrame, pred_col: str, k: int = 2) -> float:
    """
    Compute average Top-k critical-zone recall across all (simulation_run_id, simulation_step)
    snapshots in the test dataset.
    """
    recalls: List[float] = []
    for _, grp in df.groupby(["simulation_run_id", "simulation_step"]):
        if len(grp) < k:
            continue
        true_top = set(grp.nlargest(k, "target_future_impact")["zone_id"])
        pred_top = set(grp.nlargest(k, pred_col)["zone_id"])
        recalls.append(len(true_top & pred_top) / float(k))
    return round(float(np.mean(recalls)) if recalls else 0.0, 4)


def _calc_metrics(df: pd.DataFrame, pred_col: str) -> Dict[str, float]:
    y_true = df["target_future_impact"].to_numpy(dtype=float)
    y_pred = df[pred_col].to_numpy(dtype=float)
    sp = float(spearmanr(y_true, y_pred).statistic)
    if np.isnan(sp):
        sp = 0.0
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 4),
        "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 4),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
        "spearman_rho": round(sp, 4),
        "top_2_critical_recall": _top_k_critical_recall(df, pred_col, k=2),
    }


def evaluate_risk_model(
    test_csv: Path = DATA_ML_DIR / "risk_test_data.csv",
    model_path: Path = MODEL_ARTIFACT_PATH,
    reports_dir: Path = REPORTS_DIR,
    figures_dir: Path = FIGURES_DIR,
) -> Dict[str, Any]:
    """
    Evaluate the trained pipeline on unseen test scenarios, compare against
    Persistence and Heuristic baselines, run error analysis, and export reports + plots.
    """
    reports_dir.mkdir(parents=True, exist_ok=True)
    figures_dir.mkdir(parents=True, exist_ok=True)

    pipeline = joblib.load(model_path)
    test_raw = pd.read_csv(test_csv)
    test_df, _ = validate_and_clean_dataframe(test_raw)

    X_test = test_df[FEATURE_NAMES]
    y_test = test_df["target_future_impact"].to_numpy(dtype=float)

    test_df = test_df.copy()
    test_df["pred_ml"] = np.clip(pipeline.predict(X_test), 0.0, 100.0)
    test_df["pred_persistence"] = np.clip(test_df["current_impact_index"].to_numpy(dtype=float), 0.0, 100.0)
    test_df["pred_heuristic"] = heuristic_baseline_predict(test_df)
    test_df["residual_ml"] = test_df["pred_ml"] - test_df["target_future_impact"]
    test_df["abs_error_ml"] = test_df["residual_ml"].abs()

    ml_metrics = _calc_metrics(test_df, "pred_ml")
    pers_metrics = _calc_metrics(test_df, "pred_persistence")
    heur_metrics = _calc_metrics(test_df, "pred_heuristic")

    # Zone-wise error analysis
    zone_errors = (
        test_df.groupby("zone_id")
        .agg(
            observations=("abs_error_ml", "count"),
            mae=("abs_error_ml", "mean"),
            rmse=("residual_ml", lambda s: float(np.sqrt(np.mean(s**2)))),
            mean_target=("target_future_impact", "mean"),
            mean_pred=("pred_ml", "mean"),
        )
        .reset_index()
    )

    # Scenario-category error analysis
    scenario_errors = (
        test_df.groupby("scenario_category")
        .agg(
            observations=("abs_error_ml", "count"),
            mae=("abs_error_ml", "mean"),
            rmse=("residual_ml", lambda s: float(np.sqrt(np.mean(s**2)))),
        )
        .reset_index()
    )

    # Conditional error analysis: rapid flood escalation & infrastructure disruption
    rapid_mask = test_df["flood_depth_change_cm"] >= 4.0
    disrupt_mask = test_df["blocked_road_count"] >= 2.0
    conditional_analysis = {
        "rapid_flood_escalation": {
            "count": int(rapid_mask.sum()),
            "mae": round(float(test_df.loc[rapid_mask, "abs_error_ml"].mean()), 4) if rapid_mask.any() else None,
        },
        "infrastructure_disruption": {
            "count": int(disrupt_mask.sum()),
            "mae": round(float(test_df.loc[disrupt_mask, "abs_error_ml"].mean()), 4) if disrupt_mask.any() else None,
        },
    }

    # Permutation importance on unseen test set (model-level association, not causation)
    perm = permutation_importance(
        pipeline, X_test, y_test, n_repeats=10, random_state=42, n_jobs=-1
    )
    importance_df = (
        pd.DataFrame(
            {
                "feature": FEATURE_NAMES,
                "importance_mean": np.round(perm.importances_mean, 5),
                "importance_std": np.round(perm.importances_std, 5),
            }
        )
        .sort_values("importance_mean", ascending=False)
        .reset_index(drop=True)
    )

    # Save CSV reports
    test_df[
        [
            "simulation_run_id",
            "scenario_id",
            "scenario_category",
            "zone_id",
            "simulation_step",
            "simulation_timestamp",
            "current_impact_index",
            "target_future_impact",
            "pred_ml",
            "pred_persistence",
            "pred_heuristic",
            "residual_ml",
            "abs_error_ml",
        ]
    ].to_csv(reports_dir / "risk_model_evaluation.csv", index=False)

    comparison_df = pd.DataFrame(
        [
            {"model": "CrisisGrid_ML", **ml_metrics},
            {"model": "Persistence_Baseline", **pers_metrics},
            {"model": "Heuristic_Eq1_Baseline", **heur_metrics},
        ]
    )
    comparison_df.to_csv(reports_dir / "risk_model_comparison.csv", index=False)

    summary: Dict[str, Any] = {
        "test_scenario_count": int(test_df["simulation_run_id"].nunique()),
        "test_observation_count": int(len(test_df)),
        "models": {
            "crisisgrid_ml": ml_metrics,
            "persistence_baseline": pers_metrics,
            "heuristic_eq1_baseline": heur_metrics,
        },
        "zone_error_analysis": zone_errors.round(4).to_dict(orient="records"),
        "scenario_error_analysis": scenario_errors.round(4).to_dict(orient="records"),
        "conditional_error_analysis": conditional_analysis,
        "top_10_permutation_importance": importance_df.head(10).to_dict(orient="records"),
        "note": "Permutation importance reflects predictive association within the Varuna simulator, not real-world causation.",
    }
    (reports_dir / "risk_model_metrics.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )

    # Update model_metadata.json with test metrics
    if MODEL_METADATA_PATH.exists():
        meta = json.loads(MODEL_METADATA_PATH.read_text(encoding="utf-8"))
        meta["test_evaluation_metrics"] = ml_metrics
        meta["test_scenario_count"] = int(test_df["simulation_run_id"].nunique())
        MODEL_METADATA_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    # Generate diagnostic visualizations
    _generate_phase1_plots(test_df, zone_errors, scenario_errors, importance_df, figures_dir)
    return summary


def _generate_phase1_plots(
    test_df: pd.DataFrame,
    zone_errors: pd.DataFrame,
    scenario_errors: pd.DataFrame,
    importance_df: pd.DataFrame,
    figures_dir: Path,
) -> None:
    # 1. Actual vs Predicted
    fig, ax = plt.subplots(figsize=(6.5, 5.5))
    ax.scatter(test_df["target_future_impact"], test_df["pred_ml"], alpha=0.45, s=18, color="#2563eb")
    ax.plot([0, 100], [0, 100], "r--", linewidth=1.2, label="Ideal y = x")
    ax.set_xlabel("Actual Simulated Future Impact Y(t+30)")
    ax.set_ylabel("Predicted Future Impact")
    ax.set_title("Actual vs. Predicted 30-Min Future Impact (Unseen Test Scenarios)")
    ax.legend()
    ax.grid(True, alpha=0.25)
    fig.tight_layout()
    fig.savefig(figures_dir / "phase1_actual_vs_predicted.png", dpi=150)
    plt.close(fig)

    # 2. Residual distribution
    fig, ax = plt.subplots(figsize=(6.5, 4.5))
    ax.hist(test_df["residual_ml"], bins=30, color="#0ea5e9", edgecolor="white", alpha=0.85)
    ax.axvline(0.0, color="red", linestyle="--", linewidth=1.2)
    ax.set_xlabel("Prediction Residual (Predicted - Actual)")
    ax.set_ylabel("Observation Count")
    ax.set_title("Residual Distribution on Unseen Test Scenarios")
    ax.grid(True, alpha=0.25)
    fig.tight_layout()
    fig.savefig(figures_dir / "phase1_residual_distribution.png", dpi=150)
    plt.close(fig)

    # 3. Permutation Feature Importance (Top 12)
    top12 = importance_df.head(12).iloc[::-1]
    fig, ax = plt.subplots(figsize=(7.5, 5.0))
    ax.barh(top12["feature"], top12["importance_mean"], xerr=top12["importance_std"], color="#10b981")
    ax.set_xlabel("Mean Decrease in R² (Permutation Importance)")
    ax.set_title("Top 12 Predictive Features (Unseen Test Set)")
    ax.grid(True, axis="x", alpha=0.25)
    fig.tight_layout()
    fig.savefig(figures_dir / "phase1_feature_importance.png", dpi=150)
    plt.close(fig)

    # 4. Scenario-wise & Zone-wise MAE
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.0, 4.5))
    ax1.bar(scenario_errors["scenario_category"], scenario_errors["mae"], color="#6366f1")
    ax1.set_ylabel("MAE (Impact Index Points)")
    ax1.set_title("Error Across Scenario Categories")
    ax1.tick_params(axis="x", rotation=28)
    ax1.grid(True, axis="y", alpha=0.25)

    ax2.bar(zone_errors["zone_id"], zone_errors["mae"], color="#f59e0b")
    ax2.set_ylabel("MAE (Impact Index Points)")
    ax2.set_title("Zone-wise Prediction MAE")
    ax2.grid(True, axis="y", alpha=0.25)

    fig.tight_layout()
    fig.savefig(figures_dir / "phase1_error_breakdown.png", dpi=150)
    plt.close(fig)


if __name__ == "__main__":
    summary = evaluate_risk_model()
    print(json.dumps(summary["models"], indent=2))
