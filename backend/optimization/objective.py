"""Normalized objective function coefficients for the CrisisGrid MILP optimizer."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Tuple

import numpy as np

from backend.optimization.resources import RESOURCE_MAP


@dataclass(frozen=True)
class ObjectiveWeights:
    """Documented objective weights and normalization constants."""

    base_unmet_penalty: float = 0.25
    priority_unmet_multiplier: float = 1.00
    travel_time_lambda: float = 0.08
    max_reference_travel_min: float = 60.0


DEFAULT_OBJECTIVE_WEIGHTS = ObjectiveWeights()


def build_objective_vector(
    warehouses: List[str],
    zones: List[str],
    resources: List[str],
    demand: Dict[Tuple[str, str], float],
    zone_priority: Dict[str, float],
    travel_times: Dict[Tuple[str, str], float],
    weights: ObjectiveWeights = DEFAULT_OBJECTIVE_WEIGHTS,
) -> Tuple[np.ndarray, Dict[str, int]]:
    """
    Construct the linear objective vector `c` for decision variables:
    - X[w, z, r] for (w, z, r)
    - U[z, r] for (z, r)
    """
    n_x = len(warehouses) * len(zones) * len(resources)
    n_u = len(zones) * len(resources)
    c = np.zeros(n_x + n_u, dtype=float)

    # Per-resource normalization scale so teams (1..10) and water (1000..50000) are comparable
    res_scale: Dict[str, float] = {}
    for r in resources:
        max_d = max((demand.get((z, r), 0.0) for z in zones), default=1.0)
        res_scale[r] = max(1.0, max_d)

    x_index: Dict[Tuple[str, str, str], int] = {}
    idx = 0
    for w in warehouses:
        for z in zones:
            t_wz = travel_times.get((w, z), 9999.0)
            norm_t = min(2.0, t_wz / weights.max_reference_travel_min)
            for r in resources:
                x_index[(w, z, r)] = idx
                c[idx] = weights.travel_time_lambda * norm_t / res_scale[r]
                idx += 1

    u_index: Dict[Tuple[str, str], int] = {}
    for z in zones:
        p_z = max(0.0, min(1.0, zone_priority.get(z, 0.5)))
        for r in resources:
            u_index[(z, r)] = idx
            cat_boost = 1.15 if RESOURCE_MAP[r].resource_category in ("RESCUE", "MEDICAL") else 1.0
            c[idx] = (
                (weights.base_unmet_penalty + weights.priority_unmet_multiplier * p_z)
                * cat_boost
                / res_scale[r]
            )
            idx += 1

    return c, {"n_x": n_x, "n_u": n_u}
