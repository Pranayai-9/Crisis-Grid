# CrisisGrid — System Integration Architecture (Phase 4)

## 1. End-to-End Architecture

```
FRONTEND (React 19 + TypeScript + Vite)
  src/context/SimulationContext.tsx
  src/services/{apiClient,simulationApi,riskApi,dispatchApi,experimentApi}.ts
        |
        v  (REST JSON over HTTP)
PYTHON BACKEND (FastAPI — backend/main.py)
        |
        |-----------------------------------|
        |                 |                 |
        v                 v                 v
 SIMULATION          RISK ENGINE       OPTIMIZATION
VarunaDistrict    RandomForest +       MILP + NetworkX
  Simulator       Hybrid Layer 2      (W1, W2, W3 + NH-27)
        |                 |                 |
        |-----------------|-----------------|
                          |
                          v
                  EXPERIMENTATION LAB
              (config/scenarios/E1..E8.json)
                          |
                          v
             DATA & ARTIFACT STORAGE
        (models/, data/ml/, reports/, experiments/)
```

## 2. State Synchronization & Authority
- `SimulationStateManager` (`backend/core/state_manager.py`) maintains isolated `SimulationSession` instances keyed by `simulation_id` with explicit lifecycle states (`NOT_STARTED`, `RUNNING`, `PAUSED`, `COMPLETED`, `FAILED`) and monotonic `state_version`.
- `SimulationContext.tsx` synchronizes with the Python FastAPI backend on mount and on simulation steps/resets, overriding the 5 canonical Varuna zones (`Z1`–`Z5` / `zone-a`, `zone-h`, `zone-b`, `zone-c`, `zone-e`) with authoritative ML risk scores, ranks, 30-min future impact predictions, and SHAP contributing factors.
