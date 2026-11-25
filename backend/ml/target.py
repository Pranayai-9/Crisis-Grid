"""Future-impact target calculation for CrisisGrid Phase 1 (t + 30 minutes).

Kept strictly separate from feature extraction (features.py) to prevent data leakage.
"""

from __future__ import annotations

from typing import Any, Dict

from backend.ml.config import DEFAULT_TARGET_CONFIG, TargetIndexConfig


def _clamp(val: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, val))


def compute_impact_index(
    zone_state: Dict[str, Any],
    cfg: TargetIndexConfig = DEFAULT_TARGET_CONFIG,
) -> float:
    """
    Compute the composite 0..100 disaster impact index from a zone state snapshot.

    Used at t+30 to produce the supervised regression target Y_i(t+30), and at t
    to compute the persistence baseline.
    """
    hydro = zone_state.get("hydrological_state", zone_state)
    pop = zone_state.get("population_state", zone_state)
    infra = zone_state.get("infrastructure_state", zone_state)

    flood_depth_cm = float(hydro["flood_depth_cm"])
    exposure_pct = float(pop["population_exposure_pct"])
    road_access_pct = float(infra["road_accessibility_pct"])
    hosp_rem_pct = float(infra["hospital_capacity_remaining_pct"])
    shelter_rem_pct = float(infra["shelter_capacity_remaining_pct"])
    evac_demand = float(pop["estimated_evacuation_demand"])
    total_pop = max(1.0, float(pop.get("total_population", zone_state.get("total_population", 1.0))))
    capacity_stress_pct = float(infra["emergency_response_capacity_stress_pct"])

    norm_flood = _clamp((flood_depth_cm / cfg.max_flood_depth_cm) * 100.0)
    norm_exposure = _clamp((exposure_pct / cfg.max_exposure_pct) * 100.0)
    infra_disruption = _clamp(
        0.50 * (100.0 - road_access_pct)
        + 0.30 * (100.0 - hosp_rem_pct)
        + 0.20 * (100.0 - shelter_rem_pct)
    )
    evac_pct = _clamp((evac_demand / (total_pop * 0.35)) * 100.0)
    norm_deficit = _clamp((capacity_stress_pct / cfg.max_capacity_deficit_pct) * 100.0)

    total_w = (
        cfg.weight_flood_depth
        + cfg.weight_population_exposure
        + cfg.weight_infrastructure_disruption
        + cfg.weight_evacuation_demand
        + cfg.weight_capacity_deficit
    )
    score = (
        cfg.weight_flood_depth * norm_flood
        + cfg.weight_population_exposure * norm_exposure
        + cfg.weight_infrastructure_disruption * infra_disruption
        + cfg.weight_evacuation_demand * evac_pct
        + cfg.weight_capacity_deficit * norm_deficit
    ) / total_w

    return round(_clamp(score, 0.0, 100.0), 4)
