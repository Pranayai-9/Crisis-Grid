"""Pydantic schemas for Experimentation Lab API routes."""

from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class ExperimentRunRequest(BaseModel):
    scenario_id: str = Field(default="E1")
    random_seed: Optional[int] = None
    rainfall_peak_mm_hr: Optional[float] = Field(default=None, ge=0.0, le=350.0)
    dam_release_cusecs: Optional[float] = Field(default=None, ge=0.0, le=120000.0)
    initial_reservoir_pct: Optional[float] = Field(default=None, ge=20.0, le=120.0)
    drainage_blockage_pct: Optional[float] = Field(default=None, ge=0.0, le=98.0)
    initial_soil_saturation_pct: Optional[float] = Field(default=None, ge=10.0, le=98.0)
    inventory_scale_factor: Optional[float] = Field(default=None, ge=0.1, le=5.0)
    run_async: bool = False


class ExperimentCompareRequest(BaseModel):
    run_ids: List[str]
