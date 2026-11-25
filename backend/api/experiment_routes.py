"""Experimentation Lab & Analytics API routes (/experiments/*)."""

from __future__ import annotations

import json
from typing import Any, Dict, List

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query

from backend.ml.config import REPORTS_DIR
from backend.schemas.experiment_schema import ExperimentRunRequest
from backend.services import experiment_service

router = APIRouter(prefix="/experiments", tags=["Experiments"])


@router.get("/scenarios")
def get_scenarios() -> List[Dict[str, Any]]:
    return experiment_service.list_scenarios()


@router.post("/run")
def run_experiment(req: ExperimentRunRequest, background_tasks: BackgroundTasks) -> Dict[str, Any]:
    try:
        if req.run_async:
            background_tasks.add_task(experiment_service.execute_experiment, req)
            return {"status": "QUEUED", "scenario_id": req.scenario_id}
        return experiment_service.execute_experiment(req)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/runs")
def list_runs() -> List[Dict[str, Any]]:
    return experiment_service.get_runs()


@router.get("/compare")
def compare_runs(run_ids: List[str] = Query(...)) -> List[Dict[str, Any]]:
    try:
        return experiment_service.compare_runs(run_ids)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/analytics")
def get_stored_analytics() -> Dict[str, Any]:
    """Return actual stored Phase 1-3 validation and benchmark reports."""
    def _read_json(name: str) -> Any:
        p = REPORTS_DIR / name
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None

    return {
        "risk_model_metrics": _read_json("risk_model_metrics.json"),
        "optimization_metrics": _read_json("optimization_metrics.json"),
        "baseline_comparison": _read_json("baseline_comparison.json"),
        "system_validation": _read_json("system_validation.json"),
        "performance_metrics": _read_json("performance_metrics.json"),
    }


@router.post("/reset")
def reset_experiments() -> Dict[str, str]:
    return {"status": "READY", "message": "Experiment runner is stateless; new runs are isolated by run_id."}


@router.get("/{experiment_run_id}")
def get_experiment(experiment_run_id: str) -> Dict[str, Any]:
    try:
        return experiment_service.get_run_detail(experiment_run_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{experiment_run_id}/metrics")
def get_experiment_metrics(experiment_run_id: str) -> Dict[str, Any]:
    try:
        return experiment_service.get_run_metrics(experiment_run_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
