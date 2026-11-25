"""Resource Dispatch & Optimization API routes (/dispatch/*)."""

from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException, Query

from backend.optimization.inventory import InventoryError
from backend.schemas.dispatch_schema import (
    DispatchConfirmRequest,
    DispatchOptimizeRequest,
    DispatchResetRequest,
)
from backend.services import dispatch_service

router = APIRouter(prefix="/dispatch", tags=["Resource Dispatch"])


@router.post("/optimize")
def optimize_dispatch(req: DispatchOptimizeRequest) -> Dict[str, Any]:
    try:
        return dispatch_service.optimize_for_session(
            simulation_id=req.simulation_id,
            demand_multiplier=req.demand_multiplier,
            road_depth_overrides_cm=req.road_depth_overrides_cm,
            reserve_stock=req.reserve_stock,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InventoryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/results")
def get_dispatch_results(simulation_id: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    try:
        return dispatch_service.get_dispatch_results(simulation_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/inventory")
def get_inventory(simulation_id: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    try:
        return dispatch_service.get_inventory(simulation_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/routes")
def get_routes(simulation_id: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    try:
        return dispatch_service.get_routes(simulation_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/confirm")
def confirm_dispatches(req: DispatchConfirmRequest) -> Dict[str, Any]:
    try:
        return dispatch_service.confirm_dispatches(
            items=req.dispatches,
            simulation_id=req.simulation_id,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InventoryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/reset")
def reset_inventory(req: DispatchResetRequest) -> Dict[str, Any]:
    try:
        return dispatch_service.reset_dispatch_inventory(req.simulation_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
