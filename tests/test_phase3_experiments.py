"""Automated tests for Phase 3: Experimentation Lab & System Validation."""

from __future__ import annotations

import json

from backend.experiments.registry import load_scenario_registry
from backend.experiments.runner import (
    compare_experiments,
    list_experiments,
    run_experiment,
)
from backend.experiments.validation import (
    check_optimization_invariants,
    check_prediction_invariants,
    check_simulation_invariants,
)
from backend.ml.config import FIGURES_DIR, REPORTS_DIR
from backend.ml.inference import predict_zone_risk
from backend.ml.simulator import ScenarioConfig, VarunaDistrictSimulator
from backend.optimization.dispatch import run_dispatch_optimization
from backend.optimization.inventory import WarehouseInventoryManager


def test_eight_canonical_scenarios_registered() -> None:
    reg = load_scenario_registry()
    for i in range(1, 9):
        assert f"E{i}" in reg


def test_experiment_reproducibility_and_isolation(tmp_path) -> None:
    reg = load_scenario_registry()
    m1 = run_experiment(reg["E1"], output_root=tmp_path, run_id="repro_a", optimize_every_n_steps=6)
    m2 = run_experiment(reg["E1"], output_root=tmp_path, run_id="repro_b", optimize_every_n_steps=6)
    assert m1["peak_flood_depth_cm"] == m2["peak_flood_depth_cm"]
    assert m1["mean_risk_score"] == m2["mean_risk_score"]
    assert m1["final_fulfillment_pct"] == m2["final_fulfillment_pct"]

    runs = list_experiments(output_root=tmp_path)
    assert len(runs) == 2
    comp = compare_experiments(["repro_a", "repro_b"], output_root=tmp_path)
    assert len(comp) == 2


def test_physical_and_operational_invariants() -> None:
    cfg = ScenarioConfig("inv_test", "compound_flooding", 170.0, 16, 92.0, 60000.0, 80.0, 60.0, seed=555)
    sim = VarunaDistrictSimulator(cfg)
    for _ in range(10):
        sim.step_forward()
    st = sim.get_state()
    rk = predict_zone_risk(st)
    inv = WarehouseInventoryManager()
    pre = {w: dict(inv.warehouses[w].undispatched_inventory) for w in inv.warehouses}
    opt = run_dispatch_optimization(st, rk, inv, road_depth_overrides_cm={"NH-27": 120.0})

    assert check_simulation_invariants(st) == []
    assert check_prediction_invariants(rk) == []
    assert check_optimization_invariants(opt, pre) == []


def test_phase3_reports_and_figures_generated() -> None:
    assert (REPORTS_DIR / "experiment_summary.csv").exists()
    assert (REPORTS_DIR / "scenario_comparison.csv").exists()
    assert (REPORTS_DIR / "system_validation.json").exists()
    assert (REPORTS_DIR / "performance_metrics.json").exists()
    sys_val = json.loads((REPORTS_DIR / "system_validation.json").read_text(encoding="utf-8"))
    assert sys_val["simulation_invariants_passed"] is True
    assert sys_val["prediction_invariants_passed"] is True
    assert sys_val["optimization_invariants_passed"] is True
    assert (FIGURES_DIR / "phase3_flood_propagation_E3.png").exists()
    assert (FIGURES_DIR / "phase3_scenario_matrix_E1_E8.png").exists()
