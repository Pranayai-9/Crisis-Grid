"""Physical, operational, and prediction invariants validator for CrisisGrid Phase 3."""

from __future__ import annotations

import math
from typing import Any, Dict, List

from backend.ml.config import CANONICAL_ZONES
from backend.optimization.resources import ALL_RESOURCE_IDS


def check_simulation_invariants(simulation_state: Dict[str, Any]) -> List[str]:
    """Verify hydrological and infrastructure bounds across all 5 zones."""
    violations: List[str] = []
    zones = simulation_state.get("zones", [])
    z_ids = [z.get("zone_id") for z in zones]
    if set(z_ids) != set(CANONICAL_ZONES):
        violations.append(f"Expected zones {CANONICAL_ZONES}, got {z_ids}")

    for z in zones:
        zid = z.get("zone_id")
        h = z["hydrological_state"]
        i = z["infrastructure_state"]
        if h["flood_depth_cm"] < 0 or not math.isfinite(h["flood_depth_cm"]):
            violations.append(f"{zid}: invalid flood_depth_cm={h['flood_depth_cm']}")
        if not (0.0 <= h["soil_saturation_pct"] <= 100.0):
            violations.append(f"{zid}: soil_saturation_pct out of [0,100]")
        if not (0.0 <= i["shelter_capacity_remaining_pct"] <= 100.0):
            violations.append(f"{zid}: shelter_capacity_remaining_pct out of [0,100]")
    return violations


def check_prediction_invariants(risk_output: Dict[str, Any]) -> List[str]:
    """Verify 5-zone finite risk scores within [0, 100] and valid ranks."""
    violations: List[str] = []
    zones = risk_output.get("zones", [])
    if len(zones) != 5:
        violations.append(f"Expected 5 zone predictions, got {len(zones)}")
    ranks = sorted(z["priority_rank"] for z in zones)
    if ranks != [1, 2, 3, 4, 5]:
        violations.append(f"Invalid priority ranks: {ranks}")
    for z in zones:
        score = z["current_risk_score"]
        pred = z["predicted_future_impact"]
        if not math.isfinite(score) or not (0.0 <= score <= 100.0):
            violations.append(f"{z['zone_id']}: risk score {score} out of [0,100]")
        if not math.isfinite(pred) or not (0.0 <= pred <= 100.0):
            violations.append(f"{z['zone_id']}: predicted impact {pred} out of [0,100]")
    return violations


def check_optimization_invariants(
    dispatch_result: Dict[str, Any],
    pre_dispatch_stock: Dict[str, Dict[str, float]],
) -> List[str]:
    """Verify closed roads are never used and allocations never exceed stock."""
    violations: List[str] = []
    closed_roads = {
        r["road_id"] for r in dispatch_result.get("roads", []) if r["accessibility_status"] == "INACCESSIBLE"
    }
    used_by_wh: Dict[str, Dict[str, float]] = {
        w: {r: 0.0 for r in ALL_RESOURCE_IDS} for w in pre_dispatch_stock
    }

    for rec in dispatch_result.get("recommendations", []):
        qty = rec["allocated_quantity"]
        if qty < 0:
            violations.append(f"Negative allocation {qty} in {rec['dispatch_id']}")
        for seg in rec["road_segments_used"]:
            if seg in closed_roads:
                violations.append(f"Closed road {seg} used in {rec['dispatch_id']}")
        used_by_wh[rec["warehouse_id"]][rec["resource_id"]] += qty

    for w, res_map in used_by_wh.items():
        for r, used_qty in res_map.items():
            avail = pre_dispatch_stock[w].get(r, 0.0)
            if used_qty > avail + 1e-6:
                violations.append(f"Over-allocation at {w} for {r}: {used_qty} > {avail}")
    return violations
