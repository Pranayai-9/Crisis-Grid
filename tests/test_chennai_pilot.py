"""Tests for CrisisGrid Real-World Pilot: Chennai (Backend, Routing, ML, MILP, API)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.chennai.config import CHENNAI_DEPOTS, CHENNAI_ZONE_IDS
from backend.chennai.engine import (
    evaluate_chennai_risk,
    optimize_chennai_dispatch,
    run_chennai_benchmark,
)
from backend.chennai.road_network import compute_chennai_depot_routes
from backend.main import app
from backend.ml.config import CANONICAL_ZONES

client = TestClient(app)


def test_varuna_architectural_independence() -> None:
    """Varuna synthetic zones remain strictly separated from Chennai pilot zones."""
    assert CANONICAL_ZONES == ("Z1", "Z2", "Z3", "Z4", "Z5")
    assert set(CHENNAI_ZONE_IDS).isdisjoint(set(CANONICAL_ZONES))
    assert len(CHENNAI_ZONE_IDS) == 6


def test_chennai_risk_engine_determinism() -> None:
    """Priority Risk Engine evaluates all 6 Chennai zones with valid ranks and scores."""
    res1 = evaluate_chennai_risk(scenario_id="CHN_2015_FLOODS", rainfall_scale=1.0)
    res2 = evaluate_chennai_risk(scenario_id="CHN_2015_FLOODS", rainfall_scale=1.0)

    assert len(res1["zones"]) == 6
    ranks = [z["priority_rank"] for z in res1["zones"]]
    assert ranks == [1, 2, 3, 4, 5, 6]

    for z in res1["zones"]:
        assert 0.0 <= z["current_risk_score"] <= 100.0
        assert 0.0 <= z["predicted_future_impact"] <= 100.0
        assert z["risk_classification"] in {"Low", "Moderate", "High", "Very High", "Critical"}
        assert len(z["main_contributing_factors"]) > 0

    assert [z["zone_id"] for z in res1["zones"]] == [z["zone_id"] for z in res2["zones"]]


def test_chennai_bridge_closure_rerouting() -> None:
    """Closing Saidapet and Kotturpuram bridges forces Dijkstra to reroute corridors."""
    dry_depths = {z: 5.0 for z in CHENNAI_ZONE_IDS}
    open_routes = compute_chennai_depot_routes(zone_depths_cm=dry_depths, closed_roads=[])
    closed_routes = compute_chennai_depot_routes(
        zone_depths_cm=dry_depths,
        closed_roads=["CHN_BRG_SAIDAPET", "CHN_BRG_KOTTURPURAM"],
    )

    assert all(r["accessible"] for r in open_routes["routes"])
    assert any(r["rerouted"] for r in closed_routes["routes"])

    # Verify no active route uses a closed bridge
    for r in closed_routes["routes"]:
        if r["accessible"]:
            assert "CHN_BRG_SAIDAPET" not in r["road_ids"]
            assert "CHN_BRG_KOTTURPURAM" not in r["road_ids"]


def test_chennai_milp_dispatch_invariants() -> None:
    """MILP optimizer respects depot stock, dispatch caps, and blocked-road exclusions."""
    out = optimize_chennai_dispatch(
        scenario_id="CHN_2023_MICHAUNG",
        rainfall_scale=1.0,
        demand_multiplier=1.0,
    )
    assert out["solver_status"] in {"OPTIMAL", "FEASIBLE"}
    assert 0.0 <= out["demand_fulfillment_pct"] <= 100.0
    assert len(out["allocations"]) > 0

    # Verify zero allocation exceeds depot stock
    allocated_by_depot_res: dict[tuple[str, str], float] = {}
    for a in out["allocations"]:
        key = (a["depot_id"], a["resource_id"])
        allocated_by_depot_res[key] = allocated_by_depot_res.get(key, 0.0) + float(a["quantity"])
        # Route must be accessible and avoid closed roads
        assert a["travel_time_min"] is not None
        for closed_rid in out["closed_roads"]:
            assert closed_rid not in a["road_ids"]

    for (depot_id, res_id), total_qty in allocated_by_depot_res.items():
        assert total_qty <= CHENNAI_DEPOTS[depot_id]["stock"][res_id] + 1e-6


def test_chennai_benchmark_and_api_e2e() -> None:
    """All /chennai/* FastAPI endpoints and Baseline-vs-CrisisGrid benchmark succeed."""
    r_ov = client.get("/chennai/overview")
    assert r_ov.status_code == 200
    ov = r_ov.json()
    assert len(ov["zones"]) == 6
    assert len(ov["database_schema"]) == 9
    assert len(ov["priority_datasets"]) == 15

    r_sc = client.get("/chennai/scenarios")
    assert r_sc.status_code == 200
    assert len(r_sc.json()["scenarios"]) == 4

    r_risk = client.post("/chennai/risk/evaluate", json={"scenario_id": "CHN_2020_NIVAR", "rainfall_scale": 1.0})
    assert r_risk.status_code == 200
    assert len(r_risk.json()["zones"]) == 6

    r_disp = client.post(
        "/chennai/dispatch/optimize",
        json={"scenario_id": "CHN_2015_FLOODS", "rainfall_scale": 1.0, "demand_multiplier": 1.0},
    )
    assert r_disp.status_code == 200
    assert r_disp.json()["solver_status"] in {"OPTIMAL", "FEASIBLE"}

    r_bench = client.post("/chennai/evaluate/benchmark", json={"scenario_id": "CHN_2015_FLOODS"})
    assert r_bench.status_code == 200
    bench = r_bench.json()
    assert bench["crisisgrid"]["demand_fulfillment_pct"] >= bench["baseline"]["demand_fulfillment_pct"]

    # Direct call check
    direct_bench = run_chennai_benchmark("CHN_2023_MICHAUNG")
    assert direct_bench["crisisgrid"]["top2_critical_unmet_units"] <= direct_bench["baseline"]["top2_critical_unmet_units"]


def test_chennai_database_and_source_registry() -> None:
    """Persistent chennai_crisisgrid.db seeds 9-category tables and all 10-section official sources."""
    r_sum = client.get("/chennai/database/summary")
    assert r_sum.status_code == 200
    summary = r_sum.json()
    assert summary["table_counts"]["ward_zones"] == 6
    assert summary["table_counts"]["road_nodes"] == 13
    assert summary["table_counts"]["road_edges"] == 19
    assert summary["table_counts"]["critical_facilities"] == 8
    assert summary["table_counts"]["staging_depots"] == 3
    assert summary["table_counts"]["flood_scenarios"] == 4
    assert summary["total_catalogued_sources"] >= 40

    r_src = client.get("/chennai/database/sources")
    assert r_src.status_code == 200
    assert r_src.json()["total_sources"] >= 40

    r_rec = client.get("/chennai/database/records/ward_zones?limit=10")
    assert r_rec.status_code == 200
    assert r_rec.json()["count"] == 6

    r_bad = client.get("/chennai/database/records/nonexistent_table")
    assert r_bad.status_code == 400

    r_map = client.get("/chennai/map/layers")
    assert r_map.status_code == 200
    map_data = r_map.json()
    assert len(map_data["waterways"]) == 4
    assert len(map_data["reservoirs"]) == 4
    assert len(map_data["telemetry_sensors"]) >= 6
