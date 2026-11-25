"""Resource demand estimation engine for CrisisGrid Phase 2.

All synthetic demand coefficients are centralized in DemandConfig and documented
as simulation assumptions (not universal real-world response constants).
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Dict, Optional

from backend.ml.config import CANONICAL_ZONES, VARUNA_ZONE_METADATA
from backend.optimization.resources import ALL_RESOURCE_IDS


@dataclass(frozen=True)
class DemandConfig:
    """Configurable synthetic demand parameters (Varuna simulation assumptions)."""

    # Rescue teams per 10,000 exposed residents + flood severity multiplier
    rescue_teams_per_10k_exposed: float = 0.08
    # Boat demand activates above 45 cm flood depth
    boat_activation_depth_cm: float = 45.0
    boats_per_10k_exposed_above_thresh: float = 0.12
    # Ambulances driven by exposed population & hospital stress
    ambulances_per_10k_exposed: float = 0.06
    # Medical kits per 1,000 exposed residents
    medical_kits_per_1k_exposed: float = 0.35
    # Food (ration packs) & water (liters) per displaced/evacuated person (24h support)
    food_packs_per_evacuee: float = 0.12
    water_liters_per_evacuee: float = 0.35
    # Shelter kits per 200 evacuees exceeding local shelter remaining capacity
    shelter_kits_per_200_overflow: float = 1.0
    # Demand scale factor (for shortage experiments)
    demand_multiplier: float = 1.0


DEFAULT_DEMAND_CONFIG = DemandConfig()


def estimate_zone_resource_demand(
    simulation_state: Dict[str, Any],
    risk_output: Dict[str, Any],
    incoming_allocations: Optional[Dict[str, Dict[str, float]]] = None,
    cfg: DemandConfig = DEFAULT_DEMAND_CONFIG,
) -> Dict[str, Dict[str, Any]]:
    """
    Estimate demand, local availability, remaining demand, and priority-weighted
    demand for every Varuna zone and resource type.
    """
    zones_by_id = {z["zone_id"]: z for z in simulation_state["zones"]}
    risk_by_id = {z["zone_id"]: z for z in risk_output["zones"]}
    incoming = incoming_allocations or {}

    results: Dict[str, Dict[str, Any]] = {}
    for zid in CANONICAL_ZONES:
        z = zones_by_id[zid]
        r_info = risk_by_id[zid]
        hydro = z["hydrological_state"]
        pop = z["population_state"]
        infra = z["infrastructure_state"]

        total_pop = float(pop["total_population"])
        exp_pct = float(pop["population_exposure_pct"])
        exposed_pop = total_pop * (exp_pct / 100.0)
        evac_demand = float(pop["estimated_evacuation_demand"])
        depth_cm = float(hydro["flood_depth_cm"])
        depth_growth = max(0.0, float(hydro["flood_depth_change_cm"]))
        hosp_stress = 100.0 - float(infra["hospital_capacity_remaining_pct"])
        shelter_rem_pct = float(infra["shelter_capacity_remaining_pct"])
        risk_score = float(r_info["current_risk_score"])
        priority_norm = max(0.1, risk_score / 100.0)

        # Synthetic demand formulas
        mult = cfg.demand_multiplier * (1.0 + 0.25 * priority_norm)
        depth_factor = 1.0 + (depth_cm / 150.0) * 0.5 + (depth_growth / 25.0) * 0.25

        rescue_teams = max(
            1,
            int(math.ceil((exposed_pop / 10000.0) * cfg.rescue_teams_per_10k_exposed * depth_factor * mult)),
        )
        rescue_boats = (
            int(
                math.ceil(
                    (exposed_pop / 10000.0)
                    * cfg.boats_per_10k_exposed_above_thresh
                    * ((depth_cm - cfg.boat_activation_depth_cm) / 60.0 + 0.5)
                    * mult
                )
            )
            if depth_cm >= cfg.boat_activation_depth_cm
            else 0
        )
        ambulances = max(
            1,
            int(
                math.ceil(
                    (exposed_pop / 10000.0)
                    * cfg.ambulances_per_10k_exposed
                    * (1.0 + hosp_stress / 100.0)
                    * mult
                )
            ),
        )
        medical_kits = max(
            10,
            int(math.ceil((exposed_pop / 1000.0) * cfg.medical_kits_per_1k_exposed * (1.0 + hosp_stress / 150.0) * mult)),
        )
        food_supplies = round(max(100.0, evac_demand * cfg.food_packs_per_evacuee * mult), 1)
        water_supplies = round(max(500.0, evac_demand * cfg.water_liters_per_evacuee * mult), 1)

        shelter_cap = float(VARUNA_ZONE_METADATA[zid]["total_shelter_capacity"])
        shelter_free = shelter_cap * (shelter_rem_pct / 100.0)
        overflow = max(0.0, evac_demand - shelter_free)
        shelter_kits = int(math.ceil((overflow / 200.0) * cfg.shelter_kits_per_200_overflow * mult)) if overflow > 0 else 5

        estimated: Dict[str, float] = {
            "rescue_teams": float(min(rescue_teams, 12)),
            "rescue_boats": float(min(rescue_boats, 14)),
            "ambulances": float(min(ambulances, 10)),
            "medical_kits": float(min(medical_kits, 350)),
            "food_supplies": float(min(food_supplies, 28000.0)),
            "water_supplies": float(min(water_supplies, 85000.0)),
            "shelter_kits": float(min(shelter_kits, 400)),
        }

        # Local baseline capacity already stationed in zone (synthetic)
        local_available: Dict[str, float] = {
            "rescue_teams": 1.0 if zid in ("Z3", "Z4", "Z5") else 0.0,
            "rescue_boats": 1.0 if zid in ("Z2", "Z5") else 0.0,
            "ambulances": 1.0 if zid in ("Z3", "Z4") else 0.0,
            "medical_kits": 20.0,
            "food_supplies": 500.0,
            "water_supplies": 1500.0,
            "shelter_kits": 10.0,
        }

        inc_z = incoming.get(zid, {})
        remaining: Dict[str, float] = {}
        priority_weighted: Dict[str, float] = {}
        for r in ALL_RESOURCE_IDS:
            rem = max(0.0, estimated[r] - local_available[r] - float(inc_z.get(r, 0.0)))
            remaining[r] = round(rem, 2)
            priority_weighted[r] = round(rem * priority_norm, 2)

        results[zid] = {
            "zone_id": zid,
            "risk_score": risk_score,
            "priority_weight": round(priority_norm, 4),
            "estimated_demand": estimated,
            "local_available": local_available,
            "incoming_allocation": {r: float(inc_z.get(r, 0.0)) for r in ALL_RESOURCE_IDS},
            "remaining_demand": remaining,
            "resource_deficit": remaining,
            "priority_weighted_demand": priority_weighted,
        }
    return results
