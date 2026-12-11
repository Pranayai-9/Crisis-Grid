"""Regression and cross-language acceptance tests for both city adapters."""

import pytest
from fastapi.testclient import TestClient

from backend.experiments.registry import load_scenario_registry
from backend.main import app
from backend.ml.risk_engine import compute_hybrid_risk_score
from backend.ml.simulator import VarunaDistrictSimulator
from backend.models.inventory import load_varuna_inventory

client = TestClient(app)


def test_seeded_varuna_e1_hydrograph():
    sim = VarunaDistrictSimulator(load_scenario_registry()["E1"].to_simulator_config())
    for _ in range(6):
        sim.step_forward()
    depths = {
        z["zone_id"]: z["hydrological_state"]["flood_depth_cm"]
        for z in sim.get_state()["zones"]
    }
    assert depths == {
        "Z1": 48.814,
        "Z2": 61.096,
        "Z3": 50.709,
        "Z4": 86.704,
        "Z5": 89.931,
    }


def test_risk_does_not_reapply_current_exposure_or_stress():
    for exposure in [0, 100]:
        assert (
            compute_hybrid_risk_score(63.25, {"population_exposure_pct": exposure})
            == 63.25
        )
    with pytest.raises(ValueError):
        compute_hybrid_risk_score(float("nan"), {})


@pytest.mark.parametrize(
    "city,zone_count,road_count", [("varuna", 5, 12), ("chennai", 6, 19)]
)
def test_pack_and_plan_references(city, zone_count, road_count):
    pack = client.get(f"/cities/{city}").json()
    zones = {z["zone_id"] for z in pack["geography"]}
    roads = {e["road_id"] for e in pack["road_network"]}
    assert len(zones) == zone_count and len(roads) == road_count
    payload = {"scenario_id": "CHN_2015_FLOODS"}
    if city == "varuna":
        started = client.post("/simulation/start", json={"scenario_id": "E1"}).json()
        payload = {"simulation_id": started["simulation_id"]}
    result = client.post(f"/cities/{city}/plan", json=payload)
    assert result.status_code == 200, result.text
    plan = result.json()
    assert plan["city_id"] == city and plan["recommendations"]
    for rec in plan["recommendations"]:
        a = rec["assignment"]
        assert a["zone_id"] in zones and set(a["road_ids"]) <= roads
        assert a["depot_id"] in {d["depot_id"] for d in pack["resource_inventory"]}
        assert a["resource_id"] in {r["resource_id"] for r in pack["resources"]}


def test_twin_worker_preserves_b2_detour():
    def route(failed):
        response = client.post(
            "/cities/varuna/routes", json={"edges": [], "failedBridges": failed}
        )
        assert response.status_code == 200, response.text
        return next(r for r in response.json()["routes"] if r["id"] == "RT_W3_H1")

    dry, flooded = route([]), route(["B2"])
    assert dry["estimatedMinutes"] == 20.7 and flooded["estimatedMinutes"] == 46.3
    assert (
        "E_SH27_B2" in dry["pathEdgeIds"] and "E_SH27_B2" not in flooded["pathEdgeIds"]
    )


def test_executed_baselines_and_replan():
    state = dict(
        zones=[
            dict(
                id="zone-c",
                code="Z4",
                name="Varunapur",
                severity="CRITICAL",
                waterLevelMeters=4.6,
                hospitalCapacityStress=80,
                populationExposed=10000,
                incidentGrowthRate=30,
            )
        ],
        incidents=[],
        simulationTime=20,
        rainfall=90,
        version=1,
        failedBridges=[],
        unavailable=[],
        highwayClosed=False,
        southAtRisk=False,
    )
    blocked = {
        **state,
        "version": 2,
        "failedBridges": ["B2"],
        "unavailable": ["W1", "W2", "W3"],
    }
    response = client.post(
        "/cities/varuna/dradi",
        json={"state": blocked, "previous": state, "event": "outage"},
    )
    assert response.status_code == 200, response.text
    result = response.json()
    plan = result["plan"]
    assert plan["replanDiff"]["triggerEvent"] == "outage"
    assert plan["validationPassed"] and plan["assignments"]
    assert all(
        a["kind"] != "COMMODITY_FLOW" and "E_SH27_B2" not in a["pathEdgeIds"]
        for a in plan["assignments"]
    )
    dynamic = result["baselines"][-1]
    assert len(result["baselines"]) == 4 and dynamic["routeFeasibilityPct"] == 100
    expected_unmet = sum(
        4 * d["outstandingQuantity"] / d["requestedQuantity"] for d in result["demands"]
    )
    assert dynamic["weightedUnmetDemand"] == pytest.approx(expected_unmet, abs=0.001)


def test_tactical_worker_uses_existing_inventory():
    skus = [s.model_dump() for s in load_varuna_inventory().skus]
    conditions = dict(
        rainfallMmHr=85,
        damReleasePct=55,
        coastalTideSurgeM=0.8,
        blockedBridges=["B2"],
        landslideNh48North=False,
        evacuationCongestionMult=1.6,
        z4SignalOutage=False,
    )
    result = client.post(
        "/cities/varuna/tactical", json={"skus": skus, "adversity": conditions}
    )
    assert result.status_code == 200, result.text
    data = result.json()
    assert len(data["edgeTelemetry"]) == 97 and len(data["urgencyReports"]) == 6
    assert all("E_SH27_B2" not in r["pathEdgeIds"] for r in data["routes"])


def test_chennai_benchmark_uses_active_rainfall_and_depots():
    options = {
        "scenario_id": "CHN_2023_MICHAUNG",
        "rainfall_scale": 1.4,
        "unavailable_depots": [d["depot_id"] for d in client.get("/cities/chennai").json()["resource_inventory"]],
    }
    first = client.post("/cities/chennai/plan", json={"scenario_id": options["scenario_id"]}).json()
    previous = {k: first[k] for k in ("city_id", "context_id", "recommendations")}
    options["previous"] = previous
    response = client.post("/cities/chennai/plan?benchmark=true", json=options)
    assert response.status_code == 200, response.text
    plan = response.json()
    assert len(plan["replan_event"]["invalidated_assignment_ids"]) == len(first["recommendations"]) > 0
    assert plan["recommendations"] == []
    total = plan["dispatch"]["total_demand_units"]
    assert total > 0
    for strategy in ("crisisgrid", "baseline"):
        assert plan["benchmark"][strategy]["total_unmet_units"] == total
    assert plan["dispatch"]["zone_risk_rankings"] == plan["risk"]["zones"]
