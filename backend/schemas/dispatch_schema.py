"""Pydantic schemas for Resource Dispatch & Optimization API routes."""

from __future__ import annotations

from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class DispatchOptimizeRequest(BaseModel):
    simulation_id: Optional[str] = None
    demand_multiplier: float = Field(default=1.0, ge=0.1, le=5.0)
    road_depth_overrides_cm: Optional[Dict[str, float]] = None
    reserve_stock: bool = False


class DispatchConfirmItem(BaseModel):
    dispatch_id: str
    warehouse_id: str
    resource_id: str
    quantity: float = Field(gt=0.0)
    from_reserved: bool = False


class DispatchConfirmRequest(BaseModel):
    simulation_id: Optional[str] = None
    dispatches: List[DispatchConfirmItem]


class DispatchResetRequest(BaseModel):
    simulation_id: Optional[str] = None
