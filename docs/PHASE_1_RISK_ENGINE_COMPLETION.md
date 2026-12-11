# Phase 1 Completion Report — Predictive Risk Priority Engine

Historical design record. The current city adapters and forecast-only ranking are documented in [City platform](CITY_PLATFORM.md).

## 1. Implemented Components & Files Created

| Module / Artifact | Path | Purpose |
|---|---|---|
| Configuration | [config.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/config.py) | Canonical zone metadata (`Z1`–`Z5`), target index weights, hybrid decision weights, thresholds |
| Feature Schema | [schema.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/schema.py) | 27 canonical features with units, physical bounds, and `ZoneStateInput` Pydantic validation |
| Feature Extraction | [features.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/features.py) | Pure `t`-only feature extraction with explicit `t+30` leakage rejection |
| Target Calculation | [target.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/target.py) | Separate 0–100 `FutureImpactIndex` calculation at `t+30` min |
| Preprocessing | [preprocessing.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/preprocessing.py) | Duplicate removal, bounds checking, `SimpleImputer(median)` + `StandardScaler` |
| Trajectory Simulator | [simulator.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/simulator.py) | 5-zone Varuna simulator & scenario-partitioned dataset generator |
| Training Pipeline | [train.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/train.py) | Controlled RF & GBR training, validation selection, baseline comparison |
| Evaluation | [evaluate.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/evaluate.py) | Unseen test evaluation, error analysis, permutation importance, Matplotlib plots |
| Hybrid Risk Engine | [risk_engine.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/risk_engine.py) | Layer 2 hybrid score, classification, SHAP contributing factors, tie-breaking |
| Inference Interface | [inference.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/ml/inference.py) | Independent `predict_zone_risk(simulation_state)` entry point |
| Model & Config Artifacts | [models/](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/models/) | `risk_priority_model.joblib`, `feature_schema.json`, `model_metadata.json`, `preprocessing_config.json` |
| Datasets | [data/ml/](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/data/ml/) | `risk_training_data.csv`, `risk_validation_data.csv`, `risk_test_data.csv` |
| Reports & Figures | [reports/](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/reports/) | `risk_model_metrics.json`, `risk_model_evaluation.csv`, `risk_model_comparison.csv`, PNGs |
| Automated Tests | [test_phase1_risk_engine.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/tests/test_phase1_risk_engine.py) | 8 pytest tests covering schema, leakage, split isolation, determinism, tie-breaking |

---

## 2. Mathematical Methodology

1. **Supervised Target (`Y_i(t+30)`):**
   Normalized 0–100 `FutureImpactIndex` computed 6 steps (30 simulated minutes) ahead from simulated flood depth (30%), population exposure (25%), infrastructure disruption (20%), evacuation demand (15%), and emergency response capacity stress (10%).
2. **Layer 1 Model:** `RandomForestRegressor` (`n_estimators=100`, `max_depth=10`, `min_samples_split=4`, `min_samples_leaf=2`, `max_features=0.7`, `random_state=42`) selected on validation scenarios inside a `Pipeline(SimpleImputer -> StandardScaler -> RandomForestRegressor)`.
3. **Layer 2 Hybrid Decision Score:**
   $$\text{RiskScore}_i = 0.50 \cdot \text{PredictedFutureImpact}_i + 0.25 \cdot \text{CurrentVulnerability}_i + 0.25 \cdot \text{CriticalInfraStress}_i$$
   Classified into `Low` (0–20), `Moderate` (21–40), `High` (41–60), `Very High` (61–80), and `Critical` (81–100) with deterministic tie-breaking `(-risk_score, -predicted_future_impact, zone_id)`.

---

## 3. Unseen Test Evaluation Results (6 Unseen Scenarios, 750 Observations)

| Model | MAE | RMSE | $R^2$ | Spearman $\rho$ | Top-2 Critical Recall |
|---|---|---|---|---|---|
| **CrisisGrid ML (RandomForest)** | **1.8352** | **2.6758** | **0.9895** | **0.9942** | **1.0000** |
| Persistence Baseline | 8.9980 | 13.1232 | 0.7464 | 0.8993 | 1.0000 |
| Heuristic Eq. (1) Baseline | 8.8223 | 11.2636 | 0.8132 | 0.9426 | 0.9833 |

- **Rapid Flood Escalation (`flood_depth_change_cm >= 4.0`, n=356):** MAE = 2.2681
- **Infrastructure Disruption (`blocked_road_count >= 2`, n=437):** MAE = 1.9225
- **Highest Error Scenario Category:** `reservoir_release` (MAE = 2.6848) and `flash_flood` (MAE = 2.4763); lowest in `moderate_monsoon` (MAE = 0.6578).

---

## 4. Known Limitations

- The model is trained exclusively on synthetic trajectories from `VarunaDistrictSimulator`; it predicts simulator dynamics (`Y_i(t+30)`) and is **not** a real-world flood forecasting model.
- Permutation importance (`population_exposure_pct`, `flood_depth_cm`, `emergency_response_capacity_stress_pct`) reflects predictive association within the simulator, not real-world physical causation.

---

## 5. Execution Commands

```powershell
# Train model & generate scenario-partitioned datasets
python -m backend.ml.train

# Evaluate on unseen test scenarios & generate plots
python -m backend.ml.evaluate

# Run Phase 1 automated tests
pytest tests/test_phase1_risk_engine.py -v
```
