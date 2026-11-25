"""End-to-end dispatch recommendation orchestrator for CrisisGrid Phase 2."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend.ml.config import CANONICAL_ZONES
from backend.optimization.demand import (
    DEFAULT_DEMAND_CONFIG,
    DemandConfig,
    estimate_zone_resource_demand,
)
from backend.optimization.inventory import WarehouseInventoryManager
from backend.optimization.resources import ALL_RESOURCE_IDS, RESOURCE_MAP
from backend.optimization.routing import (
    build_active_road_graph,
    calculate_route,
    identify_unreachable_destinations,
    serialize_road_edges,
    update_road_accessibility,
)
from backend.optimization.solver import SolverOutput, solve_resource_allocation


def run_dispatch_optimization(
    simulation_state: Dict[str, Any],
    risk_output: Dict[str, Any],
    inventory_manager: WarehouseInventoryManager,
    road_depth_overrides_cm: Optional[Dict[str, float]] = None,
    demand_config: DemandConfig = DEFAULT_DEMAND_CONFIG,
    reserve_stock: bool = False,
) -> Dict[str, Any]:
    """
    Execute the complete Phase 2 pipeline:
    1. Update road accessibility & build NetworkX active graph
    2. Update warehouse flood/accessibility status
    3. Estimate zone-level resource demand
    4. Compute shortest accessible routes & travel times T[w, z]
    5. Solve MILP resource allocation
    6. Build explainable dispatch recommendations & zone summaries
    """
    sim_step = int(simulation_state.get("simulation_step", 0))
    zone_depths = {
        z["zone_id"]: float(z["hydrological_state"]["flood_depth_cm"])
        for z in simulation_state["zones"]
    }

    # 1. Road network update
    road_edges = update_road_accessibility(
        zone_flood_depths_cm=zone_depths,
        road_depth_overrides_cm=road_depth_overrides_cm,
    )
    active_graph = build_active_road_graph(road_edges)

    # 2. Warehouse accessibility check (has >= 1 incident open edge from warehouse node)
    wh_road_ok: Dict[str, bool] = {}
    for wid, wh in inventory_manager.warehouses.items():
        wh_road_ok[wid] = wh.graph_node in active_graph and active_graph.degree(wh.graph_node) > 0
    inventory_manager.update_environmental_status(zone_depths, warehouse_accessibility=wh_road_ok)

    # 3. Demand estimation
    demand_info = estimate_zone_resource_demand(
        simulation_state=simulation_state,
        risk_output=risk_output,
        cfg=demand_config,
    )

    warehouses = sorted(inventory_manager.warehouses.keys())
    zones = list(CANONICAL_ZONES)
    wh_nodes = {wid: inventory_manager.warehouses[wid].graph_node for wid in warehouses}
    unreachable_zones = identify_unreachable_destinations(active_graph, wh_nodes)

    # 4. Route calculation for all (w, z)
    routes_map: Dict[Tuple[str, str], Dict[str, Any]] = {}
    travel_times: Dict[Tuple[str, str], float] = {}
    accessible: Dict[Tuple[str, str], bool] = {}
    for w in warehouses:
        wh = inventory_manager.warehouses[w]
        for z in zones:
            if wh.operational_status == "INACCESSIBLE":
                accessible[(w, z)] = False
                travel_times[(w, z)] = 9999.0
                continue
            route = calculate_route(active_graph, wh.graph_node, z)
            if route is not None:
                routes_map[(w, z)] = route
                travel_times[(w, z)] = float(route["estimated_travel_time_min"])
                accessible[(w, z)] = True
            else:
                accessible[(w, z)] = False
                travel_times[(w, z)] = 9999.0

    # 5. Prepare MILP inputs
    stock: Dict[Tuple[str, str], float] = {
        (w, r): inventory_manager.get_available_stock(w, r)
        for w in warehouses
        for r in ALL_RESOURCE_IDS
    }
    demand: Dict[Tuple[str, str], float] = {
        (z, r): float(demand_info[z]["remaining_demand"][r])
        for z in zones
        for r in ALL_RESOURCE_IDS
    }
    zone_priority: Dict[str, float] = {
        z: float(demand_info[z]["priority_weight"]) for z in zones
    }
    wh_cap: Dict[str, float] = {
        w: (
            inventory_manager.warehouses[w].dispatch_capacity_slots
            if inventory_manager.warehouses[w].operational_status != "INACCESSIBLE"
            else 0.0
        )
        for w in warehouses
    }

    solver_out: SolverOutput = solve_resource_allocation(
        warehouses=warehouses,
        zones=zones,
        stock=stock,
        demand=demand,
        zone_priority=zone_priority,
        travel_times=travel_times,
        accessible=accessible,
        warehouse_dispatch_cap=wh_cap,
    )

    # 6. Build explainable dispatch recommendations
    now_utc = datetime.now(timezone.utc)
    recommendations: List[Dict[str, Any]] = []
    allocated_by_zone: Dict[str, Dict[str, float]] = {
        z: {r: 0.0 for r in ALL_RESOURCE_IDS} for z in zones
    }

    nh27_closed = any(
        e.road_id == "NH-27" and e.accessibility_status == "INACCESSIBLE" for e in road_edges
    )

    dispatch_counter = 0
    for (w, z, r), qty in sorted(
        solver_out.allocations.items(),
        key=lambda item: (-zone_priority[item[0][1]], item[0][0], item[0][2]),
    ):
        dispatch_counter += 1
        route = routes_map[(w, z)]
        eta_min = float(route["estimated_travel_time_min"])
        arrival_iso = (now_utc + timedelta(minutes=eta_min)).isoformat()
        spec = RESOURCE_MAP[r]
        used_ring_road = any("RING_ROAD_EAST" in seg for seg in route["road_segments_used"])

        if reserve_stock:
            inventory_manager.reserve_allocation(w, r, qty)

        allocated_by_zone[z][r] += qty
        explanation_parts = [
            f"Zone {z} priority={zone_priority[z]:.2f}",
            f"dispatched from {w} (ETA {eta_min:.1f} min via {' -> '.join(route['road_segments_used'])})",
        ]
        if nh27_closed and used_ring_road:
            explanation_parts.append("rerouted via Ring Road East due to NH-27 closure (>=110 cm)")

        recommendations.append(
            {
                "dispatch_id": f"DSP-S{sim_step:02d}-{dispatch_counter:03d}",
                "warehouse_id": w,
                "destination_zone": z,
                "resource_id": r,
                "resource_name": spec.resource_name,
                "resource_category": spec.resource_category,
                "measurement_unit": spec.measurement_unit,
                "allocated_quantity": qty,
                "route_node_sequence": route["route_node_sequence"],
                "road_segments_used": route["road_segments_used"],
                "estimated_travel_time_min": eta_min,
                "distance_km": route["distance_km"],
                "estimated_arrival_time": arrival_iso,
                "allocation_priority": round(zone_priority[z] * 100.0, 2),
                "solver_status": solver_out.status,
                "dispatch_explanation": "; ".join(explanation_parts),
            }
        )

    # 7. Zone-level summary
    zone_summaries: List[Dict[str, Any]] = []
    total_demand_units = 0.0
    total_alloc_units = 0.0
    weighted_unmet = 0.0

    for z in zones:
        init_d = demand_info[z]["remaining_demand"]
        alloc_d = allocated_by_zone[z]
        unmet_d = {r: solver_out.unmet_demand.get((z, r), init_d[r]) for r in ALL_RESOURCE_IDS}

        # Normalized fulfillment % across resource categories (equal category-weighted)
        pcts: List[float] = []
        for r in ALL_RESOURCE_IDS:
            d_val = init_d[r]
            if d_val > 0:
                pcts.append(min(100.0, (alloc_d[r] / d_val) * 100.0))
                total_demand_units += 1.0
                total_alloc_units += min(1.0, alloc_d[r] / d_val)
                weighted_unmet += zone_priority[z] * (unmet_d[r] / d_val)

        fulfillment_pct = round(sum(pcts) / len(pcts), 2) if pcts else 100.0
        zone_summaries.append(
            {
                "zone_id": z,
                "current_risk_priority": round(zone_priority[z] * 100.0, 2),
                "accessibility_status": "UNREACHABLE" if z in unreachable_zones else "ACCESSIBLE",
                "initial_demand": init_d,
                "allocated_resources": alloc_d,
                "remaining_unmet_demand": unmet_d,
                "demand_fulfillment_percent": fulfillment_pct,
            }
        )

    avg_eta = (
        round(sum(rec["estimated_travel_time_min"] for rec in recommendations) / len(recommendations), 2)
        if recommendations
        else 0.0
    )
    total_travel = round(sum(rec["estimated_travel_time_min"] for rec in recommendations), 2)

    return {
        "simulation_step": sim_step,
        "solver_name": solver_out.solver_name,
        "solver_status": solver_out.status,
        "objective_value": solver_out.objective_value,
        "binding_constraints_explanation": solver_out.binding_constraints_explanation,
        "nh27_closed": nh27_closed,
        "unreachable_zones": unreachable_zones,
        "recommendations": recommendations,
        "zone_summaries": zone_summaries,
        "roads": serialize_road_edges(road_edges),
        "inventory_snapshot": inventory_manager.get_inventory_snapshot(),
        "metrics": {
            "total_dispatch_count": len(recommendations),
            "normalized_fulfillment_percent": round(
                (total_alloc_units / max(1.0, total_demand_units)) * 100.0, 2
            ),
            "priority_weighted_unmet_index": round(weighted_unmet, 4),
            "average_delivery_time_min": avg_eta,
            "total_estimated_travel_time_min": total_travel,
            "unreachable_zones_count": len(unreachable_zones),
        },
    }
