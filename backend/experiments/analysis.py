"""Research benchmarking, statistical analysis, and Matplotlib visualizations (Phase 3)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import matplotlib
import numpy as np
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

from backend.experiments.registry import build_parameter_sweep, load_scenario_registry
from backend.experiments.runner import EXPERIMENTS_RESULTS_DIR, run_experiment
from backend.experiments.validation import (
    check_optimization_invariants,
    check_prediction_invariants,
    check_simulation_invariants,
)
from backend.ml.config import FIGURES_DIR, REPORTS_DIR
from backend.ml.inference import predict_zone_risk
from backend.ml.simulator import VarunaDistrictSimulator
from backend.optimization.dispatch import run_dispatch_optimization
from backend.optimization.inventory import WarehouseInventoryManager


def _bootstrap_ci(values: np.ndarray, n_boot: int = 500, seed: int = 42) -> List[float]:
    if len(values) < 2:
        v = float(values[0]) if len(values) == 1 else 0.0
        return [round(v, 4), round(v, 4)]
    rng = np.random.default_rng(seed)
    means = [float(np.mean(rng.choice(values, size=len(values), replace=True))) for _ in range(n_boot)]
    return [round(float(np.percentile(means, 2.5)), 4), round(float(np.percentile(means, 97.5)), 4)]


def _summarize_array(vals: List[float]) -> Dict[str, Any]:
    arr = np.asarray(vals, dtype=float)
    return {
        "n_independent_runs": int(len(arr)),
        "mean": round(float(np.mean(arr)), 4),
        "median": round(float(np.median(arr)), 4),
        "std": round(float(np.std(arr, ddof=1)) if len(arr) > 1 else 0.0, 4),
        "min": round(float(np.min(arr)), 4),
        "max": round(float(np.max(arr)), 4),
        "p95": round(float(np.percentile(arr, 95)), 4),
        "bootstrap_95_ci": _bootstrap_ci(arr),
    }


def run_phase3_suite(
    reports_dir: Path = REPORTS_DIR,
    figures_dir: Path = FIGURES_DIR,
    results_dir: Path = EXPERIMENTS_RESULTS_DIR,
) -> Dict[str, Any]:
    """Execute E1..E8 + rainfall parameter sweep, validate invariants, and generate reports & figures."""
    reports_dir.mkdir(parents=True, exist_ok=True)
    figures_dir.mkdir(parents=True, exist_ok=True)

    registry = load_scenario_registry()
    sweep_e1 = build_parameter_sweep(registry["E1"], "environmental_parameters.rainfall_peak_mm_hr", [90.0, 150.0, 210.0])

    all_scenarios = [registry[k] for k in sorted(registry.keys())] + sweep_e1
    run_metrics: List[Dict[str, Any]] = []

    for sc in all_scenarios:
        m = run_experiment(sc, output_root=results_dir, run_id=f"canonical_{sc.scenario_id}")
        run_metrics.append(m)

    summary_df = pd.DataFrame(
        [
            {
                "experiment_run_id": m["experiment_run_id"],
                "scenario_id": m["scenario_id"],
                "scenario_category": m["scenario_category"],
                "random_seed": m["random_seed"],
                "peak_flood_depth_cm": m["peak_flood_depth_cm"],
                "mean_risk_score": m["mean_risk_score"],
                "max_risk_score": m["max_risk_score"],
                "final_fulfillment_pct": m["final_fulfillment_pct"],
                "final_unmet_index": m["final_unmet_index"],
                "final_avg_delivery_min": m["final_avg_delivery_min"],
                "nh27_closed_steps": m["nh27_closed_steps"],
                "mean_sim_step_ms": m["performance_ms"]["mean_sim_step_ms"],
                "mean_risk_pred_ms": m["performance_ms"]["mean_risk_pred_ms"],
                "mean_opt_solve_ms": m["performance_ms"]["mean_opt_solve_ms"],
            }
            for m in run_metrics
        ]
    )
    summary_df.to_csv(reports_dir / "experiment_summary.csv", index=False)

    # Canonical E1..E8 comparison
    e_only = summary_df[summary_df["scenario_id"].isin([f"E{i}" for i in range(1, 9)])]
    e_only.to_csv(reports_dir / "scenario_comparison.csv", index=False)

    # Statistical summary across independent scenario runs
    perf_summary = {
        "independent_scenario_runs": int(len(run_metrics)),
        "peak_flood_depth_cm": _summarize_array(summary_df["peak_flood_depth_cm"].tolist()),
        "mean_risk_score": _summarize_array(summary_df["mean_risk_score"].tolist()),
        "final_fulfillment_pct": _summarize_array(summary_df["final_fulfillment_pct"].tolist()),
        "mean_sim_step_ms": _summarize_array(summary_df["mean_sim_step_ms"].tolist()),
        "mean_risk_pred_ms": _summarize_array(summary_df["mean_risk_pred_ms"].tolist()),
        "mean_opt_solve_ms": _summarize_array(summary_df["mean_opt_solve_ms"].tolist()),
    }
    (reports_dir / "performance_metrics.json").write_text(json.dumps(perf_summary, indent=2), encoding="utf-8")

    # System-level invariants verification on E4 (road closure scenario)
    sim_e4 = VarunaDistrictSimulator(registry["E4"].to_simulator_config())
    for _ in range(12):
        sim_e4.step_forward()
    st_e4 = sim_e4.get_state()
    rk_e4 = predict_zone_risk(st_e4)
    inv_e4 = WarehouseInventoryManager()
    pre_stock = {w: dict(inv_e4.warehouses[w].undispatched_inventory) for w in inv_e4.warehouses}
    opt_e4 = run_dispatch_optimization(st_e4, rk_e4, inv_e4, road_depth_overrides_cm={"NH-27": 115.0})

    sim_viol = check_simulation_invariants(st_e4)
    pred_viol = check_prediction_invariants(rk_e4)
    opt_viol = check_optimization_invariants(opt_e4, pre_stock)

    sys_val = {
        "checked_scenario": "E4",
        "simulation_invariants_passed": len(sim_viol) == 0,
        "prediction_invariants_passed": len(pred_viol) == 0,
        "optimization_invariants_passed": len(opt_viol) == 0,
        "violations": sim_viol + pred_viol + opt_viol,
    }
    (reports_dir / "system_validation.json").write_text(json.dumps(sys_val, indent=2), encoding="utf-8")

    # Copy/link Phase 1 & 2 validation artifacts into Phase 3 canonical names
    risk_metrics_src = reports_dir / "risk_model_metrics.json"
    if risk_metrics_src.exists():
        (reports_dir / "risk_model_validation.json").write_text(
            risk_metrics_src.read_text(encoding="utf-8"), encoding="utf-8"
        )
    opt_metrics_src = reports_dir / "optimization_metrics.json"
    if opt_metrics_src.exists():
        (reports_dir / "optimization_benchmark.json").write_text(
            opt_metrics_src.read_text(encoding="utf-8"), encoding="utf-8"
        )

    # Generate research-quality Matplotlib figures
    _generate_phase3_figures(results_dir, e_only, figures_dir)
    return {"runs": len(run_metrics), "system_validation": sys_val, "performance": perf_summary}


def _generate_phase3_figures(
    results_dir: Path,
    e_only_df: pd.DataFrame,
    figures_dir: Path,
) -> None:
    # A. Flood propagation across zones for E3 (Compound Urban Flood)
    e3_sim = pd.read_csv(results_dir / "canonical_E3" / "simulation_log.csv")
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    for zid, grp in e3_sim.groupby("zone_id"):
        ax.plot(grp["simulation_time_min"], grp["flood_depth_cm"], marker="o", markersize=3, label=zid)
    ax.axhline(110.0, color="red", linestyle="--", linewidth=1.1, label="NH-27 Closure Threshold (110 cm)")
    ax.set_xlabel("Simulated Time (minutes)")
    ax.set_ylabel("Flood Depth (cm)")
    ax.set_title("E3 Compound Urban Flood — Zone Flood Depth Propagation")
    ax.legend(ncol=3, fontsize=8)
    ax.grid(True, alpha=0.25)
    fig.tight_layout()
    fig.savefig(figures_dir / "phase3_flood_propagation_E3.png", dpi=150)
    plt.close(fig)

    # B. Risk score trajectory for E3
    e3_risk = pd.read_csv(results_dir / "canonical_E3" / "risk_predictions.csv")
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    for zid, grp in e3_risk.groupby("zone_id"):
        ax.plot(grp["simulation_step"] * 5, grp["current_risk_score"], linewidth=1.8, label=zid)
    ax.set_xlabel("Simulated Time (minutes)")
    ax.set_ylabel("Hybrid Risk Score (0–100)")
    ax.set_title("E3 Compound Urban Flood — Zone Risk Priority Trajectory")
    ax.legend(ncol=3, fontsize=8)
    ax.grid(True, alpha=0.25)
    fig.tight_layout()
    fig.savefig(figures_dir / "phase3_risk_trajectory_E3.png", dpi=150)
    plt.close(fig)

    # C. Scenario comparison (Peak Flood Depth & Mean Risk Score across E1..E8)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.0, 4.5))
    ax1.bar(e_only_df["scenario_id"], e_only_df["peak_flood_depth_cm"], color="#0284c7")
    ax1.set_ylabel("Peak Flood Depth (cm)")
    ax1.set_title("Peak Flood Depth Across Scenarios E1–E8")
    ax1.grid(True, axis="y", alpha=0.25)

    ax2.bar(e_only_df["scenario_id"], e_only_df["mean_risk_score"], color="#dc2626")
    ax2.set_ylabel("Mean Risk Score (0–100)")
    ax2.set_title("Mean Zone Risk Score Across Scenarios E1–E8")
    ax2.grid(True, axis="y", alpha=0.25)

    fig.tight_layout()
    fig.savefig(figures_dir / "phase3_scenario_matrix_E1_E8.png", dpi=150)
    plt.close(fig)

    # D. System performance breakdown (ms)
    fig, ax = plt.subplots(figsize=(7.0, 4.2))
    means = [
        float(e_only_df["mean_sim_step_ms"].mean()),
        float(e_only_df["mean_risk_pred_ms"].mean()),
        float(e_only_df["mean_opt_solve_ms"].mean()),
    ]
    labels = ["Simulation Step", "ML Risk Prediction", "MILP Optimization"]
    ax.bar(labels, means, color=["#6366f1", "#10b981", "#f59e0b"])
    ax.set_ylabel("Mean Execution Time (ms)")
    ax.set_title("Computational Performance per Decision Step (E1–E8)")
    ax.grid(True, axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(figures_dir / "phase3_system_performance_ms.png", dpi=150)
    plt.close(fig)


if __name__ == "__main__":
    res = run_phase3_suite()
    print(json.dumps(res, indent=2))
