"""Constraint matrix builder for the CrisisGrid MILP resource optimizer."""

from __future__ import annotations

from typing import Dict, List, Tuple

import numpy as np
from scipy.optimize import Bounds, LinearConstraint

from backend.optimization.resources import RESOURCE_MAP


def build_milp_constraints(
    warehouses: List[str],
    zones: List[str],
    resources: List[str],
    stock: Dict[Tuple[str, str], float],
    demand: Dict[Tuple[str, str], float],
    accessible: Dict[Tuple[str, str], bool],
    warehouse_dispatch_cap: Dict[str, float],
) -> Tuple[List[LinearConstraint], Bounds, np.ndarray]:
    """
    Build all linear constraints, variable bounds, and integrality flags:
    A. Inventory limit: sum_z X[w,z,r] <= S[w,r]
    B & C. Demand & unmet balance: sum_w X[w,z,r] + U[z,r] == D[z,r]
    D. Road accessibility: X[w,z,r] == 0 if route (w,z) is inaccessible
    E & F. Shared warehouse dispatch / transport slot capacity:
           sum_{z,r} slots[r] * X[w,z,r] <= DispatchCap[w]
    G. Integer quantities for discrete resources
    H. Non-negativity: X >= 0, U >= 0
    """
    n_w = len(warehouses)
    n_z = len(zones)
    n_r = len(resources)
    n_x = n_w * n_z * n_r
    n_u = n_z * n_r
    n_vars = n_x + n_u

    def x_idx(wi: int, zi: int, ri: int) -> int:
        return wi * (n_z * n_r) + zi * n_r + ri

    def u_idx(zi: int, ri: int) -> int:
        return n_x + zi * n_r + ri

    lb = np.zeros(n_vars, dtype=float)
    ub = np.full(n_vars, np.inf, dtype=float)
    integrality = np.zeros(n_vars, dtype=int)

    for wi, w in enumerate(warehouses):
        for zi, z in enumerate(zones):
            route_ok = accessible.get((w, z), False)
            for ri, r in enumerate(resources):
                ix = x_idx(wi, zi, ri)
                if not route_ok:
                    ub[ix] = 0.0
                if RESOURCE_MAP[r].is_discrete:
                    integrality[ix] = 1

    rows: List[np.ndarray] = []
    l_bounds: List[float] = []
    u_bounds: List[float] = []

    # A. Inventory constraints
    for wi, w in enumerate(warehouses):
        for ri, r in enumerate(resources):
            row = np.zeros(n_vars, dtype=float)
            for zi in range(n_z):
                row[x_idx(wi, zi, ri)] = 1.0
            rows.append(row)
            l_bounds.append(-np.inf)
            u_bounds.append(max(0.0, stock.get((w, r), 0.0)))

    # B & C. Demand balance: sum_w X[w,z,r] + U[z,r] == D[z,r]
    for zi, z in enumerate(zones):
        for ri, r in enumerate(resources):
            row = np.zeros(n_vars, dtype=float)
            for wi in range(n_w):
                row[x_idx(wi, zi, ri)] = 1.0
            row[u_idx(zi, ri)] = 1.0
            d_zr = max(0.0, demand.get((z, r), 0.0))
            rows.append(row)
            l_bounds.append(d_zr)
            u_bounds.append(d_zr)

    # E & F. Shared warehouse dispatch / transport capacity
    for wi, w in enumerate(warehouses):
        row = np.zeros(n_vars, dtype=float)
        for zi in range(n_z):
            for ri, r in enumerate(resources):
                row[x_idx(wi, zi, ri)] = RESOURCE_MAP[r].transport_requirements_slots
        rows.append(row)
        l_bounds.append(-np.inf)
        u_bounds.append(warehouse_dispatch_cap.get(w, 0.0))

    A_mat = np.vstack(rows)
    constraints = [LinearConstraint(A_mat, lb=np.array(l_bounds), ub=np.array(u_bounds))]
    bounds = Bounds(lb=lb, ub=ub)
    return constraints, bounds, integrality
