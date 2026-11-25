"""Pydantic schemas for Simulation API routes."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class SimulationStartRequest(BaseModel):
    scenario_id: str = Field(default="E3")
    rainfall_peak_mm_hr: Optional[float] = Field(default=None, ge=0.0, le=350.0)
    dam_release_cusecs: Optional[float] = Field(default=None, ge=0.0, le=120000.0)
    initial_reservoir_pct: Optional[float] = Field(default=None, ge=20.0, le=120.0)
    drainage_blockage_pct: Optional[float] = Field(default=None, ge=0.0, le=98.0)
    initial_soil_saturation_pct: Optional[float] = Field(default=None, ge=10.0, le=98.0)
    inventory_scale_factor: float = Field(default=1.0, ge=0.1, le=5.0)
    random_seed: Optional[int] = None


class SimulationStepRequest(BaseModel):
    simulation_id: Optional[str] = None
    steps: int = Field(default=1, ge=1, le=30)
    road_depth_overrides_cm: Optional[Dict[str, float]] = None


class SimulationControlRequest(BaseModel):
    simulation_id: Optional[str] = None


class SimulationStateResponse(BaseModel):
    simulation_id: str
    scenario_id: str
    simulation_step: int
    simulation_time_min: int
    simulation_status: str
    state_version: int
    zones: List[Dict[str, Any]]
    road_depth_overrides_cm: Dict[str, float] = Field(default_factory=dict)
