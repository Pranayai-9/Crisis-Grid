"""Experimentation Lab service connecting Phase 3 runner & reports to FastAPI."""

from __future__ import annotations

from typing import Any, Dict, List

from backend.experiments.registry import load_scenario_registry
from backend.experiments.runner import (
    compare_experiments,
    list_experiments,
    load_experiment,
    run_experiment,
)
from backend.schemas.experiment_schema import ExperimentRunRequest


def list_scenarios() -> List[Dict[str, Any]]:
    reg = load_scenario_registry()
    return [reg[k].model_dump() for k in sorted(reg.keys())]


def execute_experiment(req: ExperimentRunRequest) -> Dict[str, Any]:
    reg = load_scenario_registry()
    if req.scenario_id not in reg:
        raise KeyError(f"Scenario '{req.scenario_id}' not found in registry")
    sc = reg[req.scenario_id].model_copy(deep=True)
    if req.random_seed is not None:
        sc.random_seed = req.random_seed
    if req.rainfall_peak_mm_hr is not None:
        sc.environmental_parameters["rainfall_peak_mm_hr"] = req.rainfall_peak_mm_hr
    if req.dam_release_cusecs is not None:
        sc.environmental_parameters["dam_release_cusecs"] = req.dam_release_cusecs
    if req.initial_reservoir_pct is not None:
        sc.initial_conditions["initial_reservoir_pct"] = req.initial_reservoir_pct
    if req.drainage_blockage_pct is not None:
        sc.infrastructure_conditions["drainage_blockage_pct"] = req.drainage_blockage_pct
    if req.initial_soil_saturation_pct is not None:
        sc.initial_conditions["initial_soil_saturation_pct"] = req.initial_soil_saturation_pct
    if req.inventory_scale_factor is not None:
        sc.resource_conditions["inventory_scale_factor"] = req.inventory_scale_factor

    return run_experiment(sc)


def get_runs() -> List[Dict[str, Any]]:
    return list_experiments()


def get_run_detail(run_id: str) -> Dict[str, Any]:
    return load_experiment(run_id)


def get_run_metrics(run_id: str) -> Dict[str, Any]:
    return load_experiment(run_id)["metrics"]


def compare_runs(run_ids: List[str]) -> List[Dict[str, Any]]:
    return compare_experiments(run_ids)
