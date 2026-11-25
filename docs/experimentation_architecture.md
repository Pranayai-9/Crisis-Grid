# CrisisGrid — Experimentation Lab Architecture (Phase 3)

## 1. Orchestration Flow

```
SCENARIO CONFIGURATION (config/scenarios/E1..E8.json + parameter sweeps)
          |
          v
SIMULATION INITIALIZATION (fresh VarunaDistrictSimulator + WarehouseInventoryManager)
          |
          v
DYNAMIC DISASTER SIMULATION (step-by-step 5-min trajectory)
          |
          v
RISK PREDICTION (Phase 1 predict_zone_risk)
          |
          v
RESOURCE OPTIMIZATION (Phase 2 run_dispatch_optimization + NetworkX routing)
          |
          v
RESULT COLLECTION (experiments/results/<experiment_run_id>/)
          |
          v
EVALUATION AND BENCHMARKING (invariants, statistics, Matplotlib figures)
```

## 2. Experiment Isolation & Reproducibility
- Each run receives a unique `experiment_run_id` and creates an isolated `VarunaDistrictSimulator` and `WarehouseInventoryManager`.
- Observations from different runs are never mixed; each run writes its own `configuration.json`, `simulation_log.csv`, `risk_predictions.csv`, `resource_allocations.csv`, `route_updates.csv`, and `metrics.json`.
- Scenario-level sample sizes (`N` independent runs) are kept strictly distinct from observation-level step counts (`N * steps * 5 zones`).
