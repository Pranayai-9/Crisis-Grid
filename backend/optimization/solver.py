"""Mixed-Integer Linear Programming (MILP) solver for CrisisGrid Phase 2.

Uses `scipy.optimize.milp` (HiGHS backend) to solve multi-warehouse,
multi-resource, priority-weighted dispatch with integer constraints and shared
warehouse dispatch capacity. (OR-Tools is not available for Python 3.15.)
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Literal, Tuple

from scipy.optimize import milp

from backend.optimization.constraints import build_milp_constraints
from backend.optimization.objective import (
    DEFAULT_OBJECTIVE_WEIGHTS,
    ObjectiveWeights,
    build_objective_vector,
)
from backend.optimization.resources import ALL_RESOURCE_IDS, RESOURCE_MAP

SolverStatus = Literal["OPTIMAL", "FEASIBLE", "INFEASIBLE", "UNKNOWN", "NOT_SOLVED"]


@dataclass
class SolverOutput:
    """Structured output from the mathematical optimization solver."""

    solver_name: str
    status: SolverStatus
    objective_value: float | None
    allocations: Dict[Tuple[str, str, str], float]  # (w, z, r) -> qty
    unmet_demand: Dict[Tuple[str, str], float]  # (z, r) -> unmet qty
    binding_constraints_explanation: List[str]
    message: str


def solve_resource_allocation(
    warehouses: List[str],
    zones: List[str],
    stock: Dict[Tuple[str, str], float],
    demand: Dict[Tuple[str, str], float],
    zone_priority: Dict[str, float],
    travel_times: Dict[Tuple[str, str], float],
    accessible: Dict[Tuple[str, str], bool],
    warehouse_dispatch_cap: Dict[str, float],
    resources: List[str] = ALL_RESOURCE_IDS,
    weights: ObjectiveWeights = DEFAULT_OBJECTIVE_WEIGHTS,
) -> SolverOutput:
    """Solve the constrained resource-dispatch MILP and validate all constraints."""
    if not warehouses or not zones:
        return SolverOutput(
            solver_name="scipy.optimize.milp (HiGHS)",
            status="NOT_SOLVED",
            objective_value=None,
            allocations={},
            unmet_demand={(z, r): demand.get((z, r), 0.0) for z in zones for r in resources},
            binding_constraints_explanation=["No warehouses or zones provided"],
            message="Empty problem input",
        )

    c, _ = build_objective_vector(
        warehouses=warehouses,
        zones=zones,
        resources=resources,
        demand=demand,
        zone_priority=zone_priority,
        travel_times=travel_times,
        weights=weights,
    )
    constraints, bounds, integrality = build_milp_constraints(
        warehouses=warehouses,
        zones=zones,
        resources=resources,
        stock=stock,
        demand=demand,
        accessible=accessible,
        warehouse_dispatch_cap=warehouse_dispatch_cap,
    )

    res = milp(c=c, integrality=integrality, bounds=bounds, constraints=constraints)

    if res.status == 0 and res.x is not None:
        status: SolverStatus = "OPTIMAL"
    elif res.status == 1 and res.x is not None:
        status = "FEASIBLE"
    elif res.status == 2:
        status = "INFEASIBLE"
    else:
        status = "UNKNOWN"

    if res.x is None or status in ("INFEASIBLE", "UNKNOWN", "NOT_SOLVED"):
        return SolverOutput(
            solver_name="scipy.optimize.milp (HiGHS)",
            status=status,
            objective_value=None,
            allocations={},
            unmet_demand={(z, r): round(demand.get((z, r), 0.0), 2) for z in zones for r in resources},
            binding_constraints_explanation=[
                f"Solver returned {status}: {res.message}. No fabricated allocations emitted."
            ],
            message=str(res.message),
        )

    n_z = len(zones)
    n_r = len(resources)
    n_x = len(warehouses) * n_z * n_r

    allocations: Dict[Tuple[str, str, str], float] = {}
    wh_slots_used: Dict[str, float] = {w: 0.0 for w in warehouses}
    for wi, w in enumerate(warehouses):
        for zi, z in enumerate(zones):
            for ri, r in enumerate(resources):
                ix = wi * (n_z * n_r) + zi * n_r + ri
                val = float(res.x[ix])
                if RESOURCE_MAP[r].is_discrete:
                    val = float(round(val))
                else:
                    val = round(val, 2)
                if val > 1e-6:
                    allocations[(w, z, r)] = val
                    wh_slots_used[w] += val * RESOURCE_MAP[r].transport_requirements_slots

    unmet: Dict[Tuple[str, str], float] = {}
    for zi, z in enumerate(zones):
        for ri, r in enumerate(resources):
            ix = n_x + zi * n_r + ri
            u_val = max(0.0, float(res.x[ix]))
            unmet[(z, r)] = float(round(u_val)) if RESOURCE_MAP[r].is_discrete else round(u_val, 2)

    explanations: List[str] = []
    for w in warehouses:
        cap = warehouse_dispatch_cap.get(w, 0.0)
        if cap > 0 and wh_slots_used[w] >= cap * 0.90:
            explanations.append(
                f"Warehouse {w} dispatch capacity near limit ({wh_slots_used[w]:.1f}/{cap:.1f} slots)"
            )
    blocked_pairs = [(w, z) for (w, z), ok in accessible.items() if not ok]
    if blocked_pairs:
        explanations.append(
            f"{len(blocked_pairs)} warehouse-to-zone corridors excluded due to road closures"
        )
    if not explanations:
        explanations.append("All allocations satisfied within warehouse stock and road accessibility bounds")

    return SolverOutput(
        solver_name="scipy.optimize.milp (HiGHS)",
        status=status,
        objective_value=round(float(res.fun), 5),
        allocations=allocations,
        unmet_demand=unmet,
        binding_constraints_explanation=explanations,
        message=str(res.message),
    )
