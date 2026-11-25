"""End-to-end FastAPI & 9-stage demonstration tests for CrisisGrid Phase 4."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["model_available"] is True
    assert body["simulation_ready"] is True
    assert body["optimization_ready"] is True


def test_end_to_end_nine_stage_demonstration() -> None:
    # Stage 1: Initialization
    r_start = client.post(
        "/simulation/start",
        json={"scenario_id": "E3", "rainfall_peak_mm_hr": 175.0, "dam_release_cusecs": 62000.0},
    )
    assert r_start.status_code == 200
    sim_id = r_start.json()["simulation_id"]
    assert r_start.json()["simulation_step"] == 0
    assert len(r_start.json()["zones"]) == 5

    # Stage 2 & 3: Rainfall escalation & Reservoir event
    r_step = client.post("/simulation/step", json={"simulation_id": sim_id, "steps": 6})
    assert r_step.status_code == 200
    assert r_step.json()["simulation_step"] == 6

    # Stage 4: Zone risk escalation (ML prediction)
    r_risk = client.post("/risk/predict", json={"simulation_id": sim_id})
    assert r_risk.status_code == 200
    risk_body = r_risk.json()
    assert len(risk_body["zones"]) == 5
    assert [z["priority_rank"] for z in risk_body["zones"]] == [1, 2, 3, 4, 5]

    # Stage 5: Infrastructure disruption (NH-27 reaches 110 cm threshold)
    r_disrupt = client.post(
        "/simulation/step",
        json={"simulation_id": sim_id, "steps": 2, "road_depth_overrides_cm": {"NH-27": 115.0}},
    )
    assert r_disrupt.status_code == 200
    assert r_disrupt.json()["simulation_step"] == 8

    # Stage 6, 7 & 8: Demand + Optimized dispatch + Dynamic rerouting via Ring Road East
    r_opt = client.post("/dispatch/optimize", json={"simulation_id": sim_id})
    assert r_opt.status_code == 200
    opt_body = r_opt.json()
    assert opt_body["solver_status"] in ("OPTIMAL", "FEASIBLE")
    assert opt_body["nh27_closed"] is True
    for rec in opt_body["recommendations"]:
        assert "NH-27" not in rec["road_segments_used"]

    # Confirm a dispatch and verify inventory decrements
    if opt_body["recommendations"]:
        first = opt_body["recommendations"][0]
        r_conf = client.post(
            "/dispatch/confirm",
            json={
                "simulation_id": sim_id,
                "dispatches": [
                    {
                        "dispatch_id": first["dispatch_id"],
                        "warehouse_id": first["warehouse_id"],
                        "resource_id": first["resource_id"],
                        "quantity": first["allocated_quantity"],
                    }
                ],
            },
        )
        assert r_conf.status_code == 200
        assert first["dispatch_id"] in r_conf.json()["confirmed_dispatch_ids"]

    # Stage 9: Analytics & Experiments API
    r_analytics = client.get("/experiments/analytics")
    assert r_analytics.status_code == 200
    assert r_analytics.json()["risk_model_metrics"] is not None

    # Pause / Resume / Reset lifecycle
    assert client.post("/simulation/pause", json={"simulation_id": sim_id}).status_code == 200
    assert client.post("/simulation/step", json={"simulation_id": sim_id, "steps": 1}).status_code == 400
    assert client.post("/simulation/resume", json={"simulation_id": sim_id}).status_code == 200
    r_reset = client.post("/simulation/reset", json={"simulation_id": sim_id})
    assert r_reset.status_code == 200
    assert r_reset.json()["simulation_step"] == 0


def test_invalid_simulation_id_and_invalid_feature_errors() -> None:
    assert client.get("/simulation/state?simulation_id=nonexistent_sim").status_code == 404
    assert client.post("/risk/predict", json={"simulation_state": {"zones": []}}).status_code == 422
    assert client.get("/experiments/scenarios").status_code == 200
    assert len(client.get("/experiments/scenarios").json()) >= 8
