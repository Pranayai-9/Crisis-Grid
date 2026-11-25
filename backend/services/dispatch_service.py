"""Resource dispatch & optimization service connecting Phase 2 to live simulation sessions."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from backend.core.state_manager import STATE_MANAGER
from backend.optimization.demand import DemandConfig
from backend.optimization.dispatch import run_dispatch_optimization
from backend.optimization.routing import (
    build_active_road_graph,
    serialize_road_edges,
    update_road_accessibility,
)
from backend.schemas.dispatch_schema import DispatchConfirmItem
from backend.services.risk_service import predict_for_session


def optimize_for_session(
    simulation_id: Optional[str] = None,
    demand_multiplier: float = 1.0,
    road_depth_overrides_cm: Optional[Dict[str, float]] = None,
    reserve_stock: bool = False,
) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    if road_depth_overrides_cm is not None:
        session.road_depth_overrides_cm.update(road_depth_overrides_cm)

    sim_state = session.simulator.get_state()
    risk_out = predict_for_session(simulation_id=session.simulation_id)

    result = run_dispatch_optimization(
        simulation_state=sim_state,
        risk_output=risk_out,
        inventory_manager=session.inventory_manager,
        road_depth_overrides_cm=session.road_depth_overrides_cm,
        demand_config=DemandConfig(demand_multiplier=demand_multiplier),
        reserve_stock=reserve_stock,
    )
    result["simulation_id"] = session.simulation_id
    result["state_version"] = session.state_version
    session.latest_dispatch_output = result
    return result


def get_dispatch_results(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    if (
        session.latest_dispatch_output is not None
        and session.latest_dispatch_output.get("state_version") == session.state_version
    ):
        return session.latest_dispatch_output
    return optimize_for_session(simulation_id=session.simulation_id)


def get_inventory(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    return {
        "simulation_id": session.simulation_id,
        "warehouses": session.inventory_manager.get_inventory_snapshot(),
    }


def get_routes(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    sim_state = session.simulator.get_state()
    zone_depths = {
        z["zone_id"]: float(z["hydrological_state"]["flood_depth_cm"])
        for z in sim_state["zones"]
    }
    edges = update_road_accessibility(zone_depths, session.road_depth_overrides_cm)
    build_active_road_graph(edges)
    return {
        "simulation_id": session.simulation_id,
        "simulation_step": sim_state["simulation_step"],
        "nh27_closed": any(e.road_id == "NH-27" and e.accessibility_status == "INACCESSIBLE" for e in edges),
        "roads": serialize_road_edges(edges),
    }


def confirm_dispatches(
    items: List[DispatchConfirmItem],
    simulation_id: Optional[str] = None,
) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    confirmed: List[str] = []
    for item in items:
        session.inventory_manager.confirm_dispatch(
            dispatch_id=item.dispatch_id,
            warehouse_id=item.warehouse_id,
            resource_id=item.resource_id,
            quantity=item.quantity,
            from_reserved=item.from_reserved,
        )
        confirmed.append(item.dispatch_id)
    session.latest_dispatch_output = None
    return {
        "simulation_id": session.simulation_id,
        "confirmed_dispatch_ids": confirmed,
        "inventory_snapshot": session.inventory_manager.get_inventory_snapshot(),
    }


def reset_dispatch_inventory(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    session.inventory_manager.reset()
    session.latest_dispatch_output = None
    return {
        "simulation_id": session.simulation_id,
        "inventory_snapshot": session.inventory_manager.get_inventory_snapshot(),
    }
