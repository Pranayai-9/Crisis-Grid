"""Urgency-weighted MILP resource allocation optimizer using scipy.optimize.milp."""

from __future__ import annotations

from typing import Dict, List, Tuple
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp


def compute_zone_urgency_score(
    adversity_index: float,
    incident_growth_rate: float,
    predicted_30m_risk: float,
    vulnerable_pop_density: float,
) -> float:
    return round(
        0.35 * adversity_index
        + 0.30 * incident_growth_rate
        + 0.20 * predicted_30m_risk
        + 0.15 * vulnerable_pop_density,
        3,
    )


def optimize_sku_allocation(
    skus: List[Dict[str, object]],
    zone_demands: Dict[str, Dict[str, float]],
    zone_urgency: Dict[str, float],
    travel_times_min: Dict[Tuple[str, str], float],
    allow_safety_buffer: bool = False,
) -> Dict[str, object]:
    """Solve multi-warehouse allocation maximizing urgency-weighted fulfillment."""
    allocations: List[Dict[str, object]] = []
    unmet: Dict[str, float] = {}

    zones = list(zone_demands.keys())
    for category in ("medical", "rescue_fleet", "water_food", "power_comms", "hazmat_engineering"):
        cat_skus = [s for s in skus if s.get("category") == category]
        if not cat_skus:
            continue

        pairs: List[Tuple[int, str]] = []
        for s_idx in range(len(cat_skus)):
            for z in zones:
                if zone_demands[z].get(category, 0.0) > 0:
                    pairs.append((s_idx, z))

        if not pairs:
            continue

        n_vars = len(pairs)
        c = np.zeros(n_vars, dtype=float)
        ub = np.zeros(n_vars, dtype=float)

        for k, (s_idx, z) in enumerate(pairs):
            sku = cat_skus[s_idx]
            wh = str(sku["warehouse_id"])
            tt = travel_times_min.get((wh, z), 25.0)
            urg = zone_urgency.get(z, 0.5)
            # Maximize urgency fulfillment, penalize travel time
            c[k] = -(urg * 100.0 - tt * 0.65)
            avail = float(sku["available_stock"])
            if allow_safety_buffer:
                avail += float(sku["reserved_safety_buffer"])
            ub[k] = min(avail, float(zone_demands[z].get(category, 0.0)))

        rows: List[np.ndarray] = []
        row_ubs: List[float] = []

        # Warehouse stock constraints
        for s_idx, sku in enumerate(cat_skus):
            row = np.zeros(n_vars, dtype=float)
            for k, (si, _) in enumerate(pairs):
                if si == s_idx:
                    row[k] = 1.0
            avail = float(sku["available_stock"]) + (
                float(sku["reserved_safety_buffer"]) if allow_safety_buffer else 0.0
            )
            rows.append(row)
            row_ubs.append(avail)

        # Zone demand constraints
        for z in zones:
            dem = float(zone_demands[z].get(category, 0.0))
            if dem <= 0:
                continue
            row = np.zeros(n_vars, dtype=float)
            for k, (_, pz) in enumerate(pairs):
                if pz == z:
                    row[k] = 1.0
            rows.append(row)
            row_ubs.append(dem)

        A = np.vstack(rows)
        res = milp(
            c=c,
            integrality=np.ones(n_vars),
            bounds=Bounds(np.zeros(n_vars), ub),
            constraints=LinearConstraint(A, -np.inf, np.array(row_ubs, dtype=float)),
        )

        fulfilled_by_zone: Dict[str, float] = {z: 0.0 for z in zones}
        if res.success and res.x is not None:
            for k, qty in enumerate(res.x):
                if qty > 0.5:
                    s_idx, z = pairs[k]
                    sku = cat_skus[s_idx]
                    q_int = int(round(qty))
                    fulfilled_by_zone[z] += q_int
                    allocations.append(
                        {
                            "sku_id": sku["sku_id"],
                            "name": sku["name"],
                            "category": category,
                            "from_warehouse": sku["warehouse_id"],
                            "to_zone": z,
                            "quantity": q_int,
                            "eta_min": travel_times_min.get((str(sku["warehouse_id"]), z), 25.0),
                        }
                    )

        for z in zones:
            dem = float(zone_demands[z].get(category, 0.0))
            gap = max(0.0, dem - fulfilled_by_zone[z])
            if gap > 0:
                unmet[f"{z}:{category}"] = gap

    return {
        "solver": "scipy.optimize.milp (HiGHS)",
        "allocations": allocations,
        "unmet_demand": unmet,
    }
