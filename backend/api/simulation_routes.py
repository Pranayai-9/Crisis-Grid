"""Simulation lifecycle API routes (/simulation/*)."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from backend.schemas.simulation_schema import (
    SimulationControlRequest,
    SimulationStartRequest,
    SimulationStateResponse,
    SimulationStepRequest,
)
from backend.services import simulation_service

router = APIRouter(prefix="/simulation", tags=["Simulation"])


@router.post("/start", response_model=SimulationStateResponse)
def start_simulation(req: SimulationStartRequest) -> SimulationStateResponse:
    return SimulationStateResponse(**simulation_service.start_simulation(req))


@router.post("/step", response_model=SimulationStateResponse)
def step_simulation(req: SimulationStepRequest) -> SimulationStateResponse:
    try:
        data = simulation_service.step_simulation(
            simulation_id=req.simulation_id,
            steps=req.steps,
            road_depth_overrides_cm=req.road_depth_overrides_cm,
        )
        return SimulationStateResponse(**data)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/pause", response_model=SimulationStateResponse)
def pause_simulation(req: SimulationControlRequest) -> SimulationStateResponse:
    try:
        return SimulationStateResponse(**simulation_service.pause_simulation(req.simulation_id))
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/resume", response_model=SimulationStateResponse)
def resume_simulation(req: SimulationControlRequest) -> SimulationStateResponse:
    try:
        return SimulationStateResponse(**simulation_service.resume_simulation(req.simulation_id))
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/reset", response_model=SimulationStateResponse)
def reset_simulation(req: SimulationControlRequest) -> SimulationStateResponse:
    try:
        return SimulationStateResponse(**simulation_service.reset_session(req.simulation_id)) if hasattr(simulation_service, "reset_session") else SimulationStateResponse(**simulation_service.reset_simulation(req.simulation_id))
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/state", response_model=SimulationStateResponse)
def get_simulation_state(simulation_id: Optional[str] = Query(default=None)) -> SimulationStateResponse:
    try:
        return SimulationStateResponse(**simulation_service.get_simulation_state(simulation_id))
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
