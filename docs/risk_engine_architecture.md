# CrisisGrid — Risk Engine Architecture (Phase 1 Audit & Design)

Historical design record. The current city adapters and forecast-only ranking are documented in [City platform](CITY_PLATFORM.md).

## 1. Executive Summary

CrisisGrid is a simulation-driven disaster-response decision-intelligence prototype for the synthetic **Varuna District** (`Z1`–`Z5`, mapped in the frontend to `zone-a`, `zone-h`, `zone-b`, `zone-c`, `zone-e`). Previously, zone prioritization was computed directly in the browser via an embedded weighted-sum heuristic (`calculatePriorityScore` in `src/simulation/engine.ts`).

This document records the mandatory repository audit and defines the architecture for replacing that heuristic with an independently executable, trained, evaluated, and explainable **Predictive Risk Priority Engine** (`backend/ml/`).

> **Important Modeling Distinction:** The ML model is trained to predict **simulated 30-minute future disaster impact** produced by the Varuna District simulator (`Y_i(t+30) = f(X_i(t))`). It is **not** a real-world meteorological or hydrological flood forecasting model, and its metrics reflect fidelity to the Varuna simulator dynamics rather than real-world validation.

---

## 2. Repository Audit Findings

### 2.1 Existing Frontend & Embedded Simulation (`crisisgrid (1)`)
- **UI Framework:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 (`package.json`).
- **State Management:** `src/context/SimulationContext.tsx` manages live/replay simulation state, zone priorities, hydrological inputs (`heavyRainfallMmHr`, `damReleaseCusecs`, `reservoirStoragePercent`, `drainageLeakPercent`), road closures (`nh27Blocked`), and dispatch recommendations.
- **Embedded Risk Formula Location:** `src/simulation/engine.ts` (`calculatePriorityScore`, lines 46–93; `updateZonePriorities`, lines 98–146):
  ```
  Priority(i) = w1*Exposure(i) + w2*IncidentGrowth(i) + w3*HazardSeverity(i) + w4*CapacityStress(i) + w5*InfrastructureRisk(i)
  ```
  This formula is a static, hand-weighted heuristic over current-step values, with no predictive horizon (`t+30`) and no training on simulation trajectories.
- **Hydrology Model:** `src/simulation/hydrology.ts` (`calculateHydrologicalTelemetry`, `calculateDynamicRoadStates`, `calculateDynamicBridgeStates`) computes reservoir inflow/outflow, river stage, and road inundation from the 4 primary inputs.
- **Data Structures:** `src/types.ts` and `src/data/mockData.ts` define the 5 canonical Varuna zones (`Z1`–`Z5` / `zone-a`, `zone-h`, `zone-b`, `zone-c`, `zone-e`), 3 warehouses (`W1`/`wh-1`, `W2`/`wh-2`, `W3`/`wh-3`), 5 hospitals, 7 shelters, and road segments (including NH-27/SH-27 and Ring Road East).
- **Backend:** None existed in `crisisgrid (1)` prior to this phase.

### 2.2 Reference Varuna Dataset (`crisisgrid_varuna_dataset`)
- `zones.csv` defines the 5 operational zones (`Z1` Mountain-Reservoir, `Z2` Upper River-Agricultural, `Z3` West Urban, `Z4` Central Urban, `Z5` East-Coastal Urban) with static attributes (`population`, `elevation`, `area`, `vulnerability`, `drainage_capacity`, `population_density`).
- `warehouses.csv` defines `W1` (Z3), `W2` (Z4), `W3` (Z5).
- `roads.csv` defines the district road graph, bridges (`BR1`, `BR2`, `BR3`), and flood thresholds.

---

## 3. Target Architecture & Data Flow

```
Varuna Simulation State (t)
        |
        v
backend/ml/features.py  (Extract canonical X_i(t) for Z1..Z5; zero t+30 leakage)
        |
        v
backend/ml/schema.py & preprocessing.py  (Validate bounds, types, units, impute/scale)
        |
        v
models/risk_priority_model.joblib  (RandomForestRegressor predicting Y_i(t+30))
        |
        v
backend/ml/risk_engine.py  (Layer 2 Hybrid Decision Score: alpha*Pred + beta*Vuln + gamma*InfraStress)
        |
        v
predict_zone_risk(simulation_state)  -->  0-100 Risk Score, Class, Rank, Contributing Factors
```

### 3.1 Canonical Zone Mapping
| Canonical Zone ID | Frontend ID | Name | Elevation (m) | Drainage Cap |
|---|---|---|---|---|
| `Z1` | `zone-a` | Mountain – Reservoir (Non-Urban) | 780.0 | 40.0 |
| `Z2` | `zone-h` | Upper River – Agricultural | 245.0 | 30.0 |
| `Z3` | `zone-b` | West Urban (Greenfield Industrial) | 214.0 | 38.0 |
| `Z4` | `zone-c` | Central Urban (Varunapur Core) | 121.0 | 45.0 |
| `Z5` | `zone-e` | East – Coastal Urban | 12.0 | 25.0 |

### 3.2 Module Responsibilities
- `backend/ml/config.py`: Centralizes feature bounds, target weights/normalization, hybrid risk weights (`alpha`, `beta`, `gamma`), risk classification thresholds, and model paths.
- `backend/ml/schema.py`: Pydantic/dataclass schema definitions and strict physical validation (no silent arbitrary replacements).
- `backend/ml/features.py`: Pure feature extraction at time `t` only (prevents `t+30` data leakage).
- `backend/ml/preprocessing.py`: Reproducible validation, duplicate detection, extreme-value clipping/flagging, and `SimpleImputer(strategy="median")` + `StandardScaler` pipeline saved alongside the model.
- `backend/ml/simulator.py`: Deterministic, physics-grounded 5-zone Varuna trajectory simulator (`dt = 5 min`, 6 steps = 30-min forecast horizon) supporting flash flood, reservoir release, urban drainage failure, compound flooding, and infrastructure disruption.
- `backend/ml/train.py`: Generates scenario-partitioned train/val/test datasets (`data/ml/`), trains `RandomForestRegressor` (with structured hyperparameter selection on validation scenarios) and optional `GradientBoostingRegressor`, compares against Persistence & Heuristic baselines, and saves `models/risk_priority_model.joblib` + metadata.
- `backend/ml/evaluate.py`: Computes MAE, RMSE, $R^2$, Spearman $\rho$, Top-k critical-zone recall, permutation importance, error analysis, and Matplotlib diagnostic plots.
- `backend/ml/inference.py` & `backend/ml/risk_engine.py`: Exposes `predict_zone_risk(simulation_state)` independently of React.
