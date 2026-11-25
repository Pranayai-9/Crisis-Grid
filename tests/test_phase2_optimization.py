"""Automated tests for Phase 2: Resource Dispatch and Optimization Engine."""

from __future__ import annotations

import pytest

from backend.ml.config import CANONICAL_ZONES, REPORTS_DIR
from backend.ml.inference import predict_zone_risk
from backend.ml.simulator import ScenarioConfig, VarunaDistrictSimulator
from backend.optimization.dispatch import run_dispatch_optimization
from backend.optimization.inventory import InventoryError, WarehouseInventoryManager
from backend.optimization.resources import ALL_RESOURCE_IDS, RESOURCE_MAP
from backend.optimization.routing import (
    build_active_road_graph,
    calculate_route,
    identify_unreachable_destinations,
    update_road_accessibility,
)
from backend.optimization.solver import solve_resource_allocation


def _sample_sim_and_risk(step: int = 10):
    cfg = ScenarioConfig(
        scenario_id="phase2_test",
        scenario_category="compound_flooding",
        rainfall_peak_mm_hr=165.0,
        rainfall_duration_steps=16,
        initial_reservoir_pct=94.0,
        dam_release_cusecs=62000.0,
        initial_soil_saturation_pct=80.0,
        drainage_blockage_pct=60.0,
        seed=303,
    )
    sim = VarunaDistrictSimulator(cfg)
    for _ in range(step):
        sim.step_forward()
    state = sim.get_state()
    risk = predict_zone_risk(state)
    return state, risk


def test_nh27_closure_at_110cm_triggers_ring_road_east() -> None:
    depths = {z: 30.0 for z in CANONICAL_ZONES}
    edges_open = update_road_accessibility(depths, road_depth_overrides_cm={"NH-27": 80.0})
    g_open = build_active_road_graph(edges_open)
    route_open = calculate_route(g_open, "N_W1", "Z4")
    assert route_open is not None
    assert "NH-27" in route_open["road_segments_used"]

    # NH-27 reaches 110 cm -> closed, Ring Road East evaluated dynamically
    edges_closed = update_road_accessibility(depths, road_depth_overrides_cm={"NH-27": 110.0})
    nh27 = next(e for e in edges_closed if e.road_id == "NH-27")
    assert nh27.accessibility_status == "INACCESSIBLE"
    g_closed = build_active_road_graph(edges_closed)
    route_alt = calculate_route(g_closed, "N_W1", "Z4")
    assert route_alt is not None
    assert "NH-27" not in route_alt["road_segments_used"]
    assert "RING_ROAD_EAST" in route_alt["road_segments_used"]


def test_unreachable_destination_handling() -> None:
    depths = {z: 20.0 for z in CANONICAL_ZONES}
    # Close both corridors into Z1
    edges = update_road_accessibility(
        depths, road_depth_overrides_cm={"RD_Z2_Z1": 150.0, "RD_Z3_Z1": 150.0}
    )
    graph = build_active_road_graph(edges)
    wh_nodes = {"W1": "N_W1", "W2": "N_W2", "W3": "N_W3"}
    unreachable = identify_unreachable_destinations(graph, wh_nodes)
    assert "Z1" in unreachable


def test_milp_constraints_inventory_demand_integrality_and_capacity() -> None:
    state, risk = _sample_sim_and_risk(10)
    inv = WarehouseInventoryManager()
    out = run_dispatch_optimization(state, risk, inv)
    assert out["solver_status"] in ("OPTIMAL", "FEASIBLE")

    # Verify inventory, demand, non-negativity, integer discrete quantities, and dispatch slots
    used_by_wh_res = {(w, r): 0.0 for w in inv.warehouses for r in ALL_RESOURCE_IDS}
    slots_by_wh = {w: 0.0 for w in inv.warehouses}
    for rec in out["recommendations"]:
        w = rec["warehouse_id"]
        r = rec["resource_id"]
        q = rec["allocated_quantity"]
        assert q > 0
        if RESOURCE_MAP[r].is_discrete:
            assert float(q).is_integer()
        used_by_wh_res[(w, r)] += q
        slots_by_wh[w] += q * RESOURCE_MAP[r].transport_requirements_slots

    for w, wh in inv.warehouses.items():
        assert slots_by_wh[w] <= wh.dispatch_capacity_slots + 1e-6
        for r in ALL_RESOURCE_IDS:
            assert used_by_wh_res[(w, r)] <= wh.undispatched_inventory[r] + 1e-6


def test_inventory_reservation_duplicate_prevention_and_reset() -> None:
    inv = WarehouseInventoryManager()
    orig_teams = inv.get_available_stock("W1", "rescue_teams")
    inv.reserve_allocation("W1", "rescue_teams", 2)
    assert inv.get_available_stock("W1", "rescue_teams") == orig_teams - 2

    inv.confirm_dispatch("DSP-TEST-1", "W1", "rescue_teams", 2, from_reserved=True)
    with pytest.raises(InventoryError):
        inv.confirm_dispatch("DSP-TEST-1", "W1", "rescue_teams", 1)

    with pytest.raises(InventoryError):
        inv.reserve_allocation("W1", "rescue_teams", 9999)

    inv.reset()
    assert inv.get_available_stock("W1", "rescue_teams") == orig_teams


def test_solver_infeasibility_handled_explicitly() -> None:
    # Negative demand makes equality infeasible -> solver must report INFEASIBLE, never OPTIMAL
    out = solve_resource_allocation(
        warehouses=["W1"],
        zones=["Z1"],
        stock={("W1", r): 10.0 for r in ALL_RESOURCE_IDS},
        demand={("Z1", r): 5.0 for r in ALL_RESOURCE_IDS},
        zone_priority={"Z1": 0.8},
        travel_times={("W1", "Z1"): 15.0},
        accessible={("W1", "Z1"): True},
        warehouse_dispatch_cap={"W1": -1.0},  # impossible negative dispatch capacity
    )
    assert out.status == "INFEASIBLE"
    assert out.allocations == {}


def test_benchmark_reports_generated() -> None:
    assert (REPORTS_DIR / "resource_allocation_results.csv").exists()
    assert (REPORTS_DIR / "dispatch_summary.json").exists()
    assert (REPORTS_DIR / "optimization_metrics.json").exists()
    assert (REPORTS_DIR / "baseline_comparison.json").exists()
