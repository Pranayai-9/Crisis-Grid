"""Reproducible experiment execution engine for CrisisGrid Phase 3."""

from __future__ import annotations

import json
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd

from backend.experiments.registry import ExperimentScenarioDefinition
from backend.ml.config import PROJECT_ROOT
from backend.ml.inference import predict_zone_risk
from backend.ml.simulator import VarunaDistrictSimulator
from backend.optimization.demand import DemandConfig
from backend.optimization.dispatch import run_dispatch_optimization
from backend.optimization.inventory import WarehouseInventoryManager

EXPERIMENTS_RESULTS_DIR = PROJECT_ROOT / "experiments" / "results"


def run_experiment(
    scenario_def: ExperimentScenarioDefinition,
    output_root: Path = EXPERIMENTS_RESULTS_DIR,
    run_id: Optional[str] = None,
    optimize_every_n_steps: int = 2,
) -> Dict[str, Any]:
    """
    Execute a complete, isolated, reproducible CrisisGrid experiment run.

    Records step-by-step environmental, zone risk, infrastructure, resource,
    routing, and computational performance metrics.
    """
    output_root.mkdir(parents=True, exist_ok=True)
    exp_run_id = run_id or f"exp_{scenario_def.scenario_id}_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    run_dir = output_root / exp_run_id
    run_dir.mkdir(parents=True, exist_ok=True)

    np.random.seed(scenario_def.random_seed)
    sim_cfg = scenario_def.to_simulator_config()
    sim = VarunaDistrictSimulator(sim_cfg)

    inv_scale = float(scenario_def.resource_conditions.get("inventory_scale_factor", 1.0))
    demand_mult = float(scenario_def.resource_conditions.get("demand_multiplier", 1.0))
    inv_mgr = WarehouseInventoryManager(scale_factor=inv_scale)
    demand_cfg = DemandConfig(demand_multiplier=demand_mult)

    nh27_force = scenario_def.infrastructure_conditions.get("nh27_force_depth_cm")

    sim_rows: List[Dict[str, Any]] = []
    risk_rows: List[Dict[str, Any]] = []
    alloc_rows: List[Dict[str, Any]] = []
    route_rows: List[Dict[str, Any]] = []

    sim_times_ms: List[float] = []
    risk_times_ms: List[float] = []
    opt_times_ms: List[float] = []

    prev_scores: Dict[str, float] = {}
    last_opt_res: Dict[str, Any] = {}

    for step_idx in range(sim_cfg.total_steps + 1):
        t0 = time.perf_counter()
        state = sim.get_state() if step_idx == 0 else sim.step_forward()
        t_sim = (time.perf_counter() - t0) * 1000.0
        sim_times_ms.append(t_sim)

        # Risk Prediction
        t1 = time.perf_counter()
        risk_out = predict_zone_risk(state, previous_scores=prev_scores)
        t_risk = (time.perf_counter() - t1) * 1000.0
        risk_times_ms.append(t_risk)
        prev_scores = {z["zone_id"]: float(z["current_risk_score"]) for z in risk_out["zones"]}

        for z_raw in state["zones"]:
            h = z_raw["hydrological_state"]
            p = z_raw["population_state"]
            i = z_raw["infrastructure_state"]
            sim_rows.append(
                {
                    "experiment_run_id": exp_run_id,
                    "scenario_id": scenario_def.scenario_id,
                    "simulation_step": step_idx,
                    "simulation_time_min": state["simulation_time_min"],
                    "zone_id": z_raw["zone_id"],
                    "rainfall_intensity_mm_hr": h["rainfall_intensity_mm_hr"],
                    "flood_depth_cm": h["flood_depth_cm"],
                    "reservoir_level_pct": h["reservoir_level_pct"],
                    "soil_saturation_pct": h["soil_saturation_pct"],
                    "drainage_blockage_pct": h["drainage_blockage_pct"],
                    "population_exposure_pct": p["population_exposure_pct"],
                    "estimated_evacuation_demand": p["estimated_evacuation_demand"],
                    "hospital_capacity_remaining_pct": i["hospital_capacity_remaining_pct"],
                    "shelter_capacity_remaining_pct": i["shelter_capacity_remaining_pct"],
                    "road_accessibility_pct": i["road_accessibility_pct"],
                    "blocked_road_count": i["blocked_road_count"],
                }
            )

        for zr in risk_out["zones"]:
            risk_rows.append(
                {
                    "experiment_run_id": exp_run_id,
                    "simulation_step": step_idx,
                    "zone_id": zr["zone_id"],
                    "current_risk_score": zr["current_risk_score"],
                    "predicted_future_impact": zr["predicted_future_impact"],
                    "risk_classification": zr["risk_classification"],
                    "priority_rank": zr["priority_rank"],
                }
            )

        # Resource Optimization (periodic or final step)
        if step_idx % optimize_every_n_steps == 0 or step_idx == sim_cfg.total_steps:
            road_ovr = None
            if nh27_force is not None and step_idx >= sim_cfg.total_steps // 2:
                road_ovr = {"NH-27": float(nh27_force)}
            t2 = time.perf_counter()
            opt_res = run_dispatch_optimization(
                simulation_state=state,
                risk_output=risk_out,
                inventory_manager=inv_mgr,
                road_depth_overrides_cm=road_ovr,
                demand_config=demand_cfg,
                reserve_stock=False,
            )
            t_opt = (time.perf_counter() - t2) * 1000.0
            opt_times_ms.append(t_opt)
            last_opt_res = opt_res

            for rec in opt_res["recommendations"]:
                alloc_rows.append(
                    {
                        "experiment_run_id": exp_run_id,
                        "simulation_step": step_idx,
                        **{k: v for k, v in rec.items() if k not in ("route_node_sequence", "road_segments_used")},
                        "route_segments": " -> ".join(rec["road_segments_used"]),
                    }
                )

            closed_roads = [r["road_id"] for r in opt_res["roads"] if r["accessibility_status"] == "INACCESSIBLE"]
            route_rows.append(
                {
                    "experiment_run_id": exp_run_id,
                    "simulation_step": step_idx,
                    "nh27_closed": opt_res["nh27_closed"],
                    "closed_roads": ",".join(closed_roads),
                    "unreachable_zones": ",".join(opt_res["unreachable_zones"]),
                    "solver_status": opt_res["solver_status"],
                    "fulfillment_pct": opt_res["metrics"]["normalized_fulfillment_percent"],
                    "avg_delivery_min": opt_res["metrics"]["average_delivery_time_min"],
                }
            )

    # Save artifacts
    (run_dir / "configuration.json").write_text(
        scenario_def.model_dump_json(indent=2), encoding="utf-8"
    )
    sim_df = pd.DataFrame(sim_rows)
    risk_df = pd.DataFrame(risk_rows)
    alloc_df = pd.DataFrame(alloc_rows)
    route_df = pd.DataFrame(route_rows)

    sim_df.to_csv(run_dir / "simulation_log.csv", index=False)
    risk_df.to_csv(run_dir / "risk_predictions.csv", index=False)
    alloc_df.to_csv(run_dir / "resource_allocations.csv", index=False)
    route_df.to_csv(run_dir / "route_updates.csv", index=False)

    metrics: Dict[str, Any] = {
        "experiment_run_id": exp_run_id,
        "scenario_id": scenario_def.scenario_id,
        "scenario_name": scenario_def.scenario_name,
        "scenario_category": scenario_def.scenario_category,
        "random_seed": scenario_def.random_seed,
        "total_steps": sim_cfg.total_steps,
        "peak_flood_depth_cm": round(float(sim_df["flood_depth_cm"].max()), 2),
        "mean_risk_score": round(float(risk_df["current_risk_score"].mean()), 2),
        "max_risk_score": round(float(risk_df["current_risk_score"].max()), 2),
        "final_fulfillment_pct": float(last_opt_res.get("metrics", {}).get("normalized_fulfillment_percent", 0.0)),
        "final_unmet_index": float(last_opt_res.get("metrics", {}).get("priority_weighted_unmet_index", 0.0)),
        "final_avg_delivery_min": float(last_opt_res.get("metrics", {}).get("average_delivery_time_min", 0.0)),
        "nh27_closed_steps": int(route_df["nh27_closed"].sum()) if not route_df.empty else 0,
        "performance_ms": {
            "mean_sim_step_ms": round(float(np.mean(sim_times_ms)), 3),
            "mean_risk_pred_ms": round(float(np.mean(risk_times_ms)), 3),
            "mean_opt_solve_ms": round(float(np.mean(opt_times_ms)), 3) if opt_times_ms else 0.0,
        },
    }
    (run_dir / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


def list_experiments(output_root: Path = EXPERIMENTS_RESULTS_DIR) -> List[Dict[str, Any]]:
    """List all stored experiment runs with their summary metrics."""
    if not output_root.exists():
        return []
    runs: List[Dict[str, Any]] = []
    for d in sorted(output_root.iterdir()):
        m_path = d / "metrics.json"
        if d.is_dir() and m_path.exists():
            runs.append(json.loads(m_path.read_text(encoding="utf-8")))
    return runs


def load_experiment(experiment_run_id: str, output_root: Path = EXPERIMENTS_RESULTS_DIR) -> Dict[str, Any]:
    """Retrieve configuration and metrics for a specific experiment run."""
    run_dir = output_root / experiment_run_id
    if not run_dir.exists():
        raise FileNotFoundError(f"Experiment run '{experiment_run_id}' not found")
    return {
        "experiment_run_id": experiment_run_id,
        "configuration": json.loads((run_dir / "configuration.json").read_text(encoding="utf-8")),
        "metrics": json.loads((run_dir / "metrics.json").read_text(encoding="utf-8")),
    }


def compare_experiments(
    run_ids: List[str],
    output_root: Path = EXPERIMENTS_RESULTS_DIR,
) -> List[Dict[str, Any]]:
    """Return side-by-side metrics for selected experiment runs."""
    return [load_experiment(rid, output_root=output_root)["metrics"] for rid in run_ids]
