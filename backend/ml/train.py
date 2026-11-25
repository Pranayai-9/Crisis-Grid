"""Training pipeline for CrisisGrid Phase 1 Predictive Risk Priority Engine."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.pipeline import Pipeline

from backend.ml.config import (
    DATA_ML_DIR,
    FEATURE_SCHEMA_PATH,
    FORECAST_HORIZON_MINUTES,
    MODEL_ARTIFACT_PATH,
    MODEL_METADATA_PATH,
    MODELS_DIR,
    PREPROCESSING_CONFIG_PATH,
)
from backend.ml.preprocessing import (
    build_preprocessing_pipeline,
    save_preprocessing_config,
    validate_and_clean_dataframe,
)
from backend.ml.schema import FEATURE_NAMES, export_feature_schema_dict
from backend.ml.simulator import generate_training_datasets

logger = logging.getLogger(__name__)


def heuristic_baseline_predict(df: pd.DataFrame) -> np.ndarray:
    """
    Documented preliminary heuristic baseline (mirroring the legacy Eq. 1 formula)
    computed strictly from current-step features on a 0..100 scale.
    """
    exposure = np.clip(df["population_exposure_pct"].to_numpy(dtype=float), 0.0, 100.0)
    inc_growth = np.clip(df["incident_growth_rate_pct"].to_numpy(dtype=float) * 1.2 + 25.0, 0.0, 100.0)
    hazard = np.clip(
        (df["flood_depth_cm"].to_numpy(dtype=float) / 200.0) * 60.0
        + (df["rainfall_intensity_mm_hr"].to_numpy(dtype=float) / 200.0) * 40.0,
        0.0,
        100.0,
    )
    cap_stress = np.clip(df["emergency_response_capacity_stress_pct"].to_numpy(dtype=float), 0.0, 100.0)
    infra_risk = np.clip(100.0 - df["road_accessibility_pct"].to_numpy(dtype=float), 0.0, 100.0)
    score = 0.25 * exposure + 0.25 * inc_growth + 0.20 * hazard + 0.20 * cap_stress + 0.10 * infra_risk
    return np.clip(score, 0.0, 100.0)


def _compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(root_mean_squared_error(y_true, y_pred))
    r2 = float(r2_score(y_true, y_pred))
    sp_corr = float(spearmanr(y_true, y_pred).statistic)
    if np.isnan(sp_corr):
        sp_corr = 0.0
    return {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
        "spearman_rho": round(sp_corr, 4),
    }


def train_risk_model(
    regenerate_data: bool = True,
    seed: int = 42,
) -> Dict[str, Any]:
    """
    Execute end-to-end Phase 1 training:
    1. Generate/load scenario-partitioned datasets
    2. Validate schema & clean
    3. Fit preprocessing + structured RF & GBR hyperparameter search on validation set
    4. Select best model and persist joblib pipeline + metadata
    """
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    if regenerate_data or not (DATA_ML_DIR / "risk_training_data.csv").exists():
        generate_training_datasets(output_dir=DATA_ML_DIR, seed_base=100)

    train_raw = pd.read_csv(DATA_ML_DIR / "risk_training_data.csv")
    val_raw = pd.read_csv(DATA_ML_DIR / "risk_validation_data.csv")

    train_df, train_report = validate_and_clean_dataframe(train_raw)
    val_df, _ = validate_and_clean_dataframe(val_raw)

    save_preprocessing_config(train_report, PREPROCESSING_CONFIG_PATH, partition_seed=100)
    FEATURE_SCHEMA_PATH.write_text(
        json.dumps(export_feature_schema_dict(), indent=2), encoding="utf-8"
    )

    X_train = train_df[FEATURE_NAMES]
    y_train = train_df["target_future_impact"].to_numpy(dtype=float)
    X_val = val_df[FEATURE_NAMES]
    y_val = val_df["target_future_impact"].to_numpy(dtype=float)

    # Structured hyperparameter grid (controlled, no uncontrolled search)
    rf_candidates: List[Dict[str, Any]] = [
        {"n_estimators": 100, "max_depth": 10, "min_samples_split": 4, "min_samples_leaf": 2, "max_features": 0.7},
        {"n_estimators": 200, "max_depth": 14, "min_samples_split": 4, "min_samples_leaf": 2, "max_features": 0.7},
        {"n_estimators": 250, "max_depth": None, "min_samples_split": 2, "min_samples_leaf": 1, "max_features": "sqrt"},
    ]

    val_experiments: List[Dict[str, Any]] = []
    best_score = float("inf")
    best_pipeline: Pipeline | None = None
    best_label = ""
    best_params: Dict[str, Any] = {}

    for idx, params in enumerate(rf_candidates, start=1):
        pipe = Pipeline(
            steps=[
                ("preprocessor", build_preprocessing_pipeline()),
                (
                    "regressor",
                    RandomForestRegressor(
                        random_state=seed,
                        n_jobs=-1,
                        **params,
                    ),
                ),
            ]
        )
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_val)
        metrics = _compute_regression_metrics(y_val, preds)
        val_experiments.append(
            {
                "candidate": f"RandomForest_cfg_{idx}",
                "algorithm": "RandomForestRegressor",
                "params": params,
                "val_metrics": metrics,
            }
        )
        if metrics["rmse"] < best_score:
            best_score = metrics["rmse"]
            best_pipeline = pipe
            best_label = f"RandomForest_cfg_{idx}"
            best_params = params

    # Optional secondary candidate: GradientBoostingRegressor
    gbr_params = {
        "n_estimators": 180,
        "max_depth": 4,
        "learning_rate": 0.06,
        "subsample": 0.85,
        "random_state": seed,
    }
    gbr_pipe = Pipeline(
        steps=[
            ("preprocessor", build_preprocessing_pipeline()),
            ("regressor", GradientBoostingRegressor(**gbr_params)),
        ]
    )
    gbr_pipe.fit(X_train, y_train)
    gbr_preds = gbr_pipe.predict(X_val)
    gbr_metrics = _compute_regression_metrics(y_val, gbr_preds)
    val_experiments.append(
        {
            "candidate": "GradientBoosting_cfg_1",
            "algorithm": "GradientBoostingRegressor",
            "params": gbr_params,
            "val_metrics": gbr_metrics,
        }
    )

    # Keep RandomForest if it is within 0.25 RMSE of GBR (primary model per spec) or better
    assert best_pipeline is not None
    if gbr_metrics["rmse"] + 0.25 < best_score:
        selected_pipeline = gbr_pipe
        selected_algo = "GradientBoostingRegressor"
        selected_params = gbr_params
        selected_label = "GradientBoosting_cfg_1"
    else:
        selected_pipeline = best_pipeline
        selected_algo = "RandomForestRegressor"
        selected_params = best_params
        selected_label = best_label

    # Baselines on validation set
    persistence_val = _compute_regression_metrics(
        y_val, val_df["current_impact_index"].to_numpy(dtype=float)
    )
    heuristic_val = _compute_regression_metrics(y_val, heuristic_baseline_predict(val_df))

    # Persist complete inference pipeline (preprocessing + model)
    joblib.dump(selected_pipeline, MODEL_ARTIFACT_PATH)

    metadata: Dict[str, Any] = {
        "model_version": "1.0.0",
        "training_date_utc": datetime.now(timezone.utc).isoformat(),
        "model_algorithm": selected_algo,
        "selected_candidate": selected_label,
        "hyperparameters": selected_params,
        "forecast_horizon_minutes": FORECAST_HORIZON_MINUTES,
        "feature_count": len(FEATURE_NAMES),
        "feature_list": FEATURE_NAMES,
        "target_definition": "Composite 0-100 FutureImpactIndex at t+30min (flood depth 30%, exposure 25%, infra disruption 20%, evac demand 15%, capacity stress 10%)",
        "dataset_version": "varuna_sim_v1",
        "training_scenario_count": int(train_df["simulation_run_id"].nunique()),
        "validation_scenario_count": int(val_df["simulation_run_id"].nunique()),
        "training_observation_count": int(len(train_df)),
        "validation_observation_count": int(len(val_df)),
        "random_seed": seed,
        "validation_experiments": val_experiments,
        "validation_baselines": {
            "persistence": persistence_val,
            "heuristic_eq1": heuristic_val,
        },
        "modeling_disclaimer": (
            "Trained on synthetic Varuna simulator trajectories to predict simulator t+30min impact. "
            "Not a real-world hydrological forecast model."
        ),
    }
    MODEL_METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    meta = train_risk_model(regenerate_data=True)
    print(f"Trained {meta['model_algorithm']} ({meta['selected_candidate']}) -> {MODEL_ARTIFACT_PATH}")
