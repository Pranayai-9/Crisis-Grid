"""Canonical feature schema and validation rules for CrisisGrid Phase 1."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Literal, Tuple

from pydantic import BaseModel, Field, field_validator


@dataclass(frozen=True)
class FeatureSpec:
    """Metadata and physical bounds for a single model input feature."""

    name: str
    group: Literal[
        "hydrological",
        "environmental",
        "population",
        "infrastructure",
        "temporal",
        "operational",
    ]
    unit: str
    min_val: float
    max_val: float
    description: str


CANONICAL_FEATURE_SPECS: Tuple[FeatureSpec, ...] = (
    # A. Hydrological
    FeatureSpec("rainfall_intensity_mm_hr", "hydrological", "mm/hr", 0.0, 400.0, "Current rainfall intensity"),
    FeatureSpec("accumulated_rainfall_mm", "hydrological", "mm", 0.0, 2000.0, "Cumulative rainfall since scenario start"),
    FeatureSpec("flood_depth_cm", "hydrological", "cm", 0.0, 500.0, "Current zone inundation depth"),
    FeatureSpec("flood_depth_change_cm", "hydrological", "cm/step", -100.0, 150.0, "Change in flood depth over last step"),
    FeatureSpec("river_water_level_m", "hydrological", "m", 0.0, 15.0, "Local river gauge stage"),
    FeatureSpec("reservoir_level_pct", "hydrological", "%", 0.0, 130.0, "Upstream Varuna reservoir fill percentage"),
    FeatureSpec("reservoir_release_cusecs", "hydrological", "cusecs", 0.0, 150000.0, "Active spillway discharge"),
    FeatureSpec("soil_saturation_pct", "hydrological", "%", 0.0, 100.0, "Current soil moisture saturation"),
    FeatureSpec("drainage_blockage_pct", "hydrological", "%", 0.0, 100.0, "Urban storm drain blockage / backflow"),
    # B. Environmental
    FeatureSpec("elevation_m", "environmental", "m", 0.0, 2000.0, "Zone mean elevation above MSL"),
    FeatureSpec("impervious_surface_pct", "environmental", "%", 0.0, 100.0, "Impervious urban surface coverage"),
    FeatureSpec("drainage_capacity_mm_hr", "environmental", "mm/hr", 1.0, 200.0, "Design drainage throughput"),
    FeatureSpec("surface_runoff_rate_mm_hr", "environmental", "mm/hr", 0.0, 400.0, "Effective surface runoff rate"),
    # C. Population
    FeatureSpec("total_population", "population", "people", 1.0, 5000000.0, "Total zone population"),
    FeatureSpec("population_density_km2", "population", "people/km2", 0.0, 50000.0, "Zone population density"),
    FeatureSpec("population_exposure_pct", "population", "%", 0.0, 100.0, "Percentage of zone population exposed"),
    FeatureSpec("vulnerable_population_pct", "population", "%", 0.0, 100.0, "Static demographic vulnerability index * 100"),
    FeatureSpec("estimated_evacuation_demand", "population", "people", 0.0, 5000000.0, "People requiring evacuation"),
    # D. Infrastructure
    FeatureSpec("hospital_capacity_remaining_pct", "infrastructure", "%", 0.0, 100.0, "Remaining hospital bed/trauma capacity"),
    FeatureSpec("shelter_capacity_remaining_pct", "infrastructure", "%", 0.0, 100.0, "Remaining shelter capacity"),
    FeatureSpec("road_accessibility_pct", "infrastructure", "%", 0.0, 100.0, "Percentage of zone roads passable"),
    FeatureSpec("blocked_road_count", "infrastructure", "count", 0.0, 50.0, "Number of blocked road segments in zone"),
    FeatureSpec("affected_critical_facilities", "infrastructure", "count", 0.0, 50.0, "Disrupted hospitals/shelters/depots"),
    # E. Temporal
    FeatureSpec("simulation_step", "temporal", "step", 0.0, 500.0, "Discrete simulation step index"),
    FeatureSpec("rainfall_growth_rate_pct", "temporal", "%/step", -100.0, 300.0, "Recent rainfall rate of change"),
    FeatureSpec("incident_growth_rate_pct", "temporal", "%", -100.0, 300.0, "Emergency incident growth rate"),
    # F. Operational
    FeatureSpec("emergency_response_capacity_stress_pct", "operational", "%", 0.0, 100.0, "Operational stress on rescue/medical capacity"),
)

FEATURE_NAMES: List[str] = [spec.name for spec in CANONICAL_FEATURE_SPECS]
FEATURE_SPEC_MAP: Dict[str, FeatureSpec] = {spec.name: spec for spec in CANONICAL_FEATURE_SPECS}


class ZoneStateInput(BaseModel):
    """Validated current-state snapshot for one Varuna zone at time t (zero t+30 fields)."""

    zone_id: str
    simulation_step: int = Field(ge=0)
    rainfall_intensity_mm_hr: float
    accumulated_rainfall_mm: float
    flood_depth_cm: float
    flood_depth_change_cm: float
    river_water_level_m: float
    reservoir_level_pct: float
    reservoir_release_cusecs: float
    soil_saturation_pct: float
    drainage_blockage_pct: float
    elevation_m: float
    impervious_surface_pct: float
    drainage_capacity_mm_hr: float
    surface_runoff_rate_mm_hr: float
    total_population: float
    population_density_km2: float
    population_exposure_pct: float
    vulnerable_population_pct: float
    estimated_evacuation_demand: float
    hospital_capacity_remaining_pct: float
    shelter_capacity_remaining_pct: float
    road_accessibility_pct: float
    blocked_road_count: float
    affected_critical_facilities: float
    rainfall_growth_rate_pct: float
    incident_growth_rate_pct: float
    emergency_response_capacity_stress_pct: float

    @field_validator("*", mode="before")
    @classmethod
    def _reject_nan_inf(cls, v: object) -> object:
        if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
            raise ValueError("NaN or Inf is not permitted in simulation state input")
        return v


def validate_feature_dict(record: Dict[str, float]) -> Tuple[bool, List[str]]:
    """Validate a flat feature dictionary against physical bounds and finiteness."""
    errors: List[str] = []
    for spec in CANONICAL_FEATURE_SPECS:
        if spec.name not in record:
            errors.append(f"Missing required feature: {spec.name}")
            continue
        val = record[spec.name]
        if val is None or isinstance(val, bool) or not isinstance(val, (int, float)):
            errors.append(f"Invalid type for {spec.name}: {type(val).__name__}")
            continue
        if math.isnan(val) or math.isinf(val):
            errors.append(f"Non-finite value for {spec.name}: {val}")
            continue
        if val < spec.min_val or val > spec.max_val:
            errors.append(
                f"Out-of-bounds value for {spec.name}: {val} {spec.unit} "
                f"(expected [{spec.min_val}, {spec.max_val}])"
            )
    return len(errors) == 0, errors


def export_feature_schema_dict() -> Dict[str, object]:
    """Serialize canonical feature schema for model artifact documentation."""
    return {
        "schema_version": "1.0.0",
        "feature_count": len(CANONICAL_FEATURE_SPECS),
        "features": [
            {
                "name": s.name,
                "group": s.group,
                "unit": s.unit,
                "min_val": s.min_val,
                "max_val": s.max_val,
                "description": s.description,
            }
            for s in CANONICAL_FEATURE_SPECS
        ],
    }
