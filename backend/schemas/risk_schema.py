"""Pydantic schemas for Risk Intelligence API routes."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel


class RiskPredictRequest(BaseModel):
    simulation_id: Optional[str] = None
    simulation_state: Optional[Dict[str, Any]] = None


class RiskRankingResponse(BaseModel):
    simulation_id: Optional[str] = None
    simulation_step: int
    simulation_time_min: int
    scenario_id: str
    model_version: str
    forecast_horizon_minutes: int
    state_version: Optional[int] = None
    zones: List[Dict[str, Any]]
