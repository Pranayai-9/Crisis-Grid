"""Automated tests for Phase 1: Predictive Risk Priority Engine."""

from __future__ import annotations

import copy
import json

import pandas as pd
import pytest

from backend.ml.config import (
    CANONICAL_ZONES,
    DATA_ML_DIR,
    MODEL_ARTIFACT_PATH,
    MODEL_METADATA_PATH,
    REPORTS_DIR,
)
from backend.ml.features import FeatureExtractionError, extract_all_zones_features
from backend.ml.inference import predict_zone_risk
from backend.ml.preprocessing import validate_and_clean_dataframe
from backend.ml.risk_engine import (
    classify_risk_score,
    rank_zone_predictions,
)
from backend.ml.schema import FEATURE_NAMES
from backend.ml.simulator import ScenarioConfig, VarunaDistrictSimulator


def _make_sample_state(step: int = 8) -> dict:
    cfg = ScenarioConfig(
        scenario_id="test_sample",
        scenario_category="compound_flooding",
        rainfall_peak_mm_hr=150.0,
        rainfall_duration_steps=16,
        initial_reservoir_pct=92.0,
        dam_release_cusecs=48000.0,
        initial_soil_saturation_pct=78.0,
        drainage_blockage_pct=55.0,
        seed=77,
    )
    sim = VarunaDistrictSimulator(cfg)
    for _ in range(step):
        sim.step_forward()
    return sim.get_state()


def test_feature_extraction_and_validation() -> None:
    state = _make_sample_state(6)
    feats = extract_all_zones_features(state)
    assert set(feats.keys()) == set(CANONICAL_ZONES)
    for zid, vec in feats.items():
        assert set(vec.keys()) == set(FEATURE_NAMES)
        assert vec["simulation_step"] == 6.0


def test_missing_feature_and_invalid_values_rejected() -> None:
    state = _make_sample_state(4)
    bad_missing = copy.deepcopy(state)
    del bad_missing["zones"][0]["hydrological_state"]["flood_depth_cm"]
    with pytest.raises(FeatureExtractionError):
        extract_all_zones_features(bad_missing)

    bad_nan = copy.deepcopy(state)
    bad_nan["zones"][0]["hydrological_state"]["flood_depth_cm"] = float("nan")
    with pytest.raises(FeatureExtractionError):
        extract_all_zones_features(bad_nan)

    bad_bounds = copy.deepcopy(state)
    bad_bounds["zones"][0]["hydrological_state"]["flood_depth_cm"] = -15.0
    with pytest.raises(FeatureExtractionError):
        extract_all_zones_features(bad_bounds)


def test_data_leakage_keys_rejected() -> None:
    state = _make_sample_state(4)
    leaked = copy.deepcopy(state)
    leaked["zones"][0]["target_future_impact"] = 75.0
    with pytest.raises(FeatureExtractionError):
        extract_all_zones_features(leaked)


def test_preprocessing_duplicate_and_invalid_cleanup() -> None:
    df = pd.read_csv(DATA_ML_DIR / "risk_training_data.csv").head(20).copy()
    dup_df = pd.concat([df, df.iloc[[0]]], ignore_index=True)
    dup_df.loc[len(dup_df)] = dup_df.iloc[1]
    dup_df.loc[len(dup_df) - 1, "simulation_step"] = 99
    dup_df.loc[len(dup_df) - 1, "flood_depth_cm"] = -50.0  # physically impossible

    cleaned, report = validate_and_clean_dataframe(dup_df)
    assert report.duplicate_rows_removed == 1
    assert report.invalid_rows_removed == 1
    assert len(cleaned) == 20


def test_train_val_test_scenario_separation() -> None:
    tr = pd.read_csv(DATA_ML_DIR / "risk_training_data.csv")
    va = pd.read_csv(DATA_ML_DIR / "risk_validation_data.csv")
    te = pd.read_csv(DATA_ML_DIR / "risk_test_data.csv")
    tr_runs = set(tr["simulation_run_id"].unique())
    va_runs = set(va["simulation_run_id"].unique())
    te_runs = set(te["simulation_run_id"].unique())
    assert tr_runs.isdisjoint(va_runs)
    assert tr_runs.isdisjoint(te_runs)
    assert va_runs.isdisjoint(te_runs)


def test_model_artifact_inference_deterministic_and_responsive() -> None:
    assert MODEL_ARTIFACT_PATH.exists()
    assert MODEL_METADATA_PATH.exists()

    state_mild = _make_sample_state(2)
    state_severe = _make_sample_state(16)

    out1 = predict_zone_risk(state_mild)
    out2 = predict_zone_risk(state_mild)
    for z1, z2 in zip(out1["zones"], out2["zones"]):
        d1 = {k: v for k, v in z1.items() if k != "prediction_timestamp"}
        d2 = {k: v for k, v in z2.items() if k != "prediction_timestamp"}
        assert d1 == d2  # deterministic

    assert len(out1["zones"]) == 5
    ranks = [z["priority_rank"] for z in out1["zones"]]
    assert ranks == [1, 2, 3, 4, 5]
    for z in out1["zones"]:
        assert 0.0 <= z["current_risk_score"] <= 100.0
        assert 0.0 <= z["predicted_future_impact"] <= 100.0
        assert z["risk_classification"] in {"Low", "Moderate", "High", "Very High", "Critical"}
        assert len(z["main_contributing_factors"]) > 0

    out_sev = predict_zone_risk(state_severe)
    mean_mild = sum(z["current_risk_score"] for z in out1["zones"]) / 5.0
    mean_sev = sum(z["current_risk_score"] for z in out_sev["zones"]) / 5.0
    assert mean_sev > mean_mild


def test_classification_thresholds_and_tie_breaking() -> None:
    assert classify_risk_score(10.0) == "Low"
    assert classify_risk_score(35.0) == "Moderate"
    assert classify_risk_score(55.0) == "High"
    assert classify_risk_score(75.0) == "Very High"
    assert classify_risk_score(92.0) == "Critical"

    # Identical scores should break ties deterministically by predicted_future_impact, then zone_id
    state = _make_sample_state(5)
    feats = extract_all_zones_features(state)
    # Force identical features for Z1 and Z2 to produce identical hybrid scores
    feats["Z2"] = dict(feats["Z1"])
    preds = {z: 50.0 for z in CANONICAL_ZONES}
    factors = {z: [] for z in CANONICAL_ZONES}
    ranked = rank_zone_predictions(preds, feats, factors, model_version="1.0.0")
    z1_rank = next(r.priority_rank for r in ranked if r.zone_id == "Z1")
    z2_rank = next(r.priority_rank for r in ranked if r.zone_id == "Z2")
    assert z1_rank < z2_rank  # 'Z1' < 'Z2' deterministically


def test_evaluation_reports_exist() -> None:
    metrics_path = REPORTS_DIR / "risk_model_metrics.json"
    assert metrics_path.exists()
    data = json.loads(metrics_path.read_text(encoding="utf-8"))
    assert "crisisgrid_ml" in data["models"]
    assert data["models"]["crisisgrid_ml"]["r2"] > 0.5
