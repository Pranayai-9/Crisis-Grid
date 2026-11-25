# Phase 3 Completion Report — Experimentation Lab & System Validation

## 1. Implemented Components

| Module | Path | Purpose |
|---|---|---|
| Scenario Registry | [registry.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/experiments/registry.py) | Loads/validates `E1`–`E8` in `config/scenarios/` and builds parameter sweeps |
| Experiment Runner | [runner.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/experiments/runner.py) | Isolated, reproducible execution with per-run logs (`experiments/results/<run_id>/`) |
| Invariants Validator | [validation.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/experiments/validation.py) | Hydrological, infrastructure, resource, and prediction consistency checks |
| Research Analysis | [analysis.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/backend/experiments/analysis.py) | Executes `E1`–`E8` + rainfall sweep, computes bootstrap CIs, generates Matplotlib figures |
| Automated Tests | [test_phase3_experiments.py](file:///c:/Users/ASUS/Downloads/crisisgrid%20(1)/tests/test_phase3_experiments.py) | 4 pytest tests covering scenario matrix, reproducibility, invariants, and reports |

---

## 2. Scenario Matrix & Observed Statistical Summary (N = 11 Independent Runs)

- **Scenarios Executed:** `E1` (Flash Flood), `E2` (Reservoir-Induced Flood), `E3` (Compound Urban Flood), `E4` (NH-27 Road Network Failure), `E5` (Hospital Disruption), `E6` (Resource Shortage), `E7` (Urban Drainage Failure), `E8` (High Population Exposure), plus a 3-point rainfall sweep on `E1` (90, 150, 210 mm/hr).
- **Peak Flood Depth (cm):** Mean = 257.61, Median = 273.15, Std = 96.41, Min = 99.89, Max = 420.00, 95% Bootstrap CI = [199.00, 308.01].
- **Mean Zone Risk Score (0–100):** Mean = 62.84, Median = 67.34, Std = 9.85, 95% Bootstrap CI = [56.79, 68.12].
- **Computational Performance (per decision step):**
  - Simulation step: 0.1025 ms (95% CI [0.1009, 0.1040])
  - ML Risk Prediction + SHAP: 99.12 ms (95% CI [94.54, 106.93])
  - MILP Optimization: 6.96 ms (95% CI [6.20, 7.70])
- **System Invariants (`reports/system_validation.json`):** Simulation, Prediction, and Optimization invariants all passed with 0 violations.

---

## 3. Execution Commands

```powershell
python -m backend.experiments.analysis
pytest tests/test_phase3_experiments.py -v
```
