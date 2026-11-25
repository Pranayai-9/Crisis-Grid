"""Pure feature extraction at time t for CrisisGrid Phase 1 (zero future leakage)."""

from __future__ import annotations

from typing import Any, Dict, List

from backend.ml.config import (
    CANONICAL_ZONES,
    VARUNA_ZONE_METADATA,
    ZONE_ID_TO_CANONICAL,
)
from backend.ml.schema import FEATURE_NAMES, ZoneStateInput, validate_feature_dict


class FeatureExtractionError(ValueError):
    """Raised when simulation state is missing required zones or contains invalid values."""


def normalize_zone_id(raw_zone_id: str) -> str:
    """Map frontend zone IDs (e.g. 'zone-c') or canonical IDs ('Z4') to canonical 'Z1'..'Z5'."""
    if raw_zone_id not in ZONE_ID_TO_CANONICAL:
        raise FeatureExtractionError(f"Unknown Varuna zone identifier: '{raw_zone_id}'")
    return ZONE_ID_TO_CANONICAL[raw_zone_id]


def extract_zone_feature_vector(zone_state: Dict[str, Any]) -> Dict[str, float]:
    """
    Extract canonical feature dictionary at time t for a single zone.

    Accepts either backend canonical simulation zone state dicts or structured
    ZoneStateInput-compatible dicts. Never reads any t+30 or future fields.
    """
    if "zone_id" not in zone_state:
        raise FeatureExtractionError("Zone state dict must contain 'zone_id'")

    canonical_id = normalize_zone_id(str(zone_state["zone_id"]))
    meta = VARUNA_ZONE_METADATA[canonical_id]

    # Reject if any future-target keys accidentally appear inside input
    forbidden_keys = {"future_impact_index", "target_future_impact", "flood_depth_t30_cm"}
    leaked = forbidden_keys.intersection(zone_state.keys())
    if leaked:
        raise FeatureExtractionError(
            f"Data leakage detected: future keys {sorted(leaked)} present in input state"
        )

    # Support nested or flat representations
    hydro = zone_state.get("hydrological_state", {})
    env = zone_state.get("environmental_state", {})
    pop = zone_state.get("population_state", {})
    infra = zone_state.get("infrastructure_state", {})

    def _pick(key: str, *subdicts: Dict[str, Any], default_meta_key: str | None = None) -> float:
        for d in (zone_state, *subdicts):
            if key in d and d[key] is not None:
                return float(d[key])
        if default_meta_key is not None:
            return float(meta[default_meta_key])
        raise FeatureExtractionError(
            f"Missing required field '{key}' for zone '{canonical_id}' (no silent default allowed)"
        )

    total_pop = _pick("total_population", pop, env, default_meta_key="total_population")
    area_km2 = float(meta["zone_area_km2"])
    pop_density = _pick(
        "population_density_km2",
        pop,
        env,
        default_meta_key="population_density",
    )
    if pop_density <= 0 and area_km2 > 0:
        pop_density = total_pop / area_km2

    record: Dict[str, float] = {
        "rainfall_intensity_mm_hr": _pick("rainfall_intensity_mm_hr", hydro),
        "accumulated_rainfall_mm": _pick("accumulated_rainfall_mm", hydro),
        "flood_depth_cm": _pick("flood_depth_cm", hydro),
        "flood_depth_change_cm": _pick("flood_depth_change_cm", hydro),
        "river_water_level_m": _pick("river_water_level_m", hydro),
        "reservoir_level_pct": _pick("reservoir_level_pct", hydro),
        "reservoir_release_cusecs": _pick("reservoir_release_cusecs", hydro),
        "soil_saturation_pct": _pick("soil_saturation_pct", hydro),
        "drainage_blockage_pct": _pick("drainage_blockage_pct", hydro),
        "elevation_m": _pick("elevation_m", env, default_meta_key="elevation_m"),
        "impervious_surface_pct": _pick(
            "impervious_surface_pct", env, default_meta_key="impervious_surface_pct"
        ),
        "drainage_capacity_mm_hr": _pick(
            "drainage_capacity_mm_hr", env, default_meta_key="drainage_capacity_mm_hr"
        ),
        "surface_runoff_rate_mm_hr": _pick("surface_runoff_rate_mm_hr", hydro, env),
        "total_population": total_pop,
        "population_density_km2": pop_density,
        "population_exposure_pct": _pick("population_exposure_pct", pop),
        "vulnerable_population_pct": _pick(
            "vulnerable_population_pct",
            pop,
            default_meta_key=None,
        )
        if ("vulnerable_population_pct" in zone_state or "vulnerable_population_pct" in pop)
        else float(meta["vulnerability_index"]) * 100.0,
        "estimated_evacuation_demand": _pick("estimated_evacuation_demand", pop),
        "hospital_capacity_remaining_pct": _pick("hospital_capacity_remaining_pct", infra),
        "shelter_capacity_remaining_pct": _pick("shelter_capacity_remaining_pct", infra),
        "road_accessibility_pct": _pick("road_accessibility_pct", infra),
        "blocked_road_count": _pick("blocked_road_count", infra),
        "affected_critical_facilities": _pick("affected_critical_facilities", infra),
        "simulation_step": _pick("simulation_step"),
        "rainfall_growth_rate_pct": _pick("rainfall_growth_rate_pct", hydro),
        "incident_growth_rate_pct": _pick("incident_growth_rate_pct", pop),
        "emergency_response_capacity_stress_pct": _pick(
            "emergency_response_capacity_stress_pct", infra
        ),
    }

    is_valid, errors = validate_feature_dict(record)
    if not is_valid:
        raise FeatureExtractionError(
            f"Validation failed for zone '{canonical_id}': {'; '.join(errors)}"
        )

    # Also validate via Pydantic ZoneStateInput for strict type enforcement
    ZoneStateInput(zone_id=canonical_id, **{k: record[k] for k in FEATURE_NAMES if k != "simulation_step"}, simulation_step=int(record["simulation_step"]))
    return record


def extract_all_zones_features(simulation_state: Dict[str, Any]) -> Dict[str, Dict[str, float]]:
    """
    Extract and validate feature vectors for all five Varuna zones from a simulation state.
    """
    zones_raw = simulation_state.get("zones")
    if not isinstance(zones_raw, list) or not zones_raw:
        raise FeatureExtractionError("Simulation state must include a non-empty 'zones' list")

    step_default = simulation_state.get("simulation_step")
    extracted: Dict[str, Dict[str, float]] = {}

    for z in zones_raw:
        if not isinstance(z, dict):
            raise FeatureExtractionError("Each zone entry must be a dictionary")
        z_copy = dict(z)
        if "simulation_step" not in z_copy and step_default is not None:
            z_copy["simulation_step"] = step_default
        raw_id = str(z_copy.get("zone_id") or z_copy.get("id") or "")
        if not raw_id:
            raise FeatureExtractionError("Zone entry missing 'zone_id' or 'id'")
        z_copy["zone_id"] = raw_id
        canonical_id = normalize_zone_id(raw_id)
        extracted[canonical_id] = extract_zone_feature_vector(z_copy)

    missing_zones: List[str] = [z for z in CANONICAL_ZONES if z not in extracted]
    if missing_zones:
        raise FeatureExtractionError(
            f"Simulation state missing required Varuna zones: {missing_zones}"
        )

    return extracted
