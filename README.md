# CrisisGrid — Varuna District Decision Intelligence Prototype

CrisisGrid is a simulation-driven disaster-response decision-intelligence prototype for the synthetic 5-zone **Varuna District** (`Z1`–`Z5`).

> **Simulation Disclaimer:** All district geography, telemetry, ML predictions, and dispatch recommendations operate on synthetic Varuna District simulation data. The ML model predicts future simulated impact (`t + 30 min`) produced by the Varuna simulator and is not a real-world hydrological forecast.

---

## Architecture

```
React Dashboard (Vite + TypeScript)
        │  src/services/*Api.ts  (REST JSON)
        ▼
FastAPI Backend (backend/main.py)
  ├── Simulation Engine      (backend/ml/simulator.py)
  ├── Predictive Risk Engine (backend/ml/inference.py — RandomForest + Layer 2 Hybrid)
  ├── Optimization & Routing (backend/optimization/ — MILP + NetworkX NH-27/Ring Road East)
  └── Experimentation Lab    (backend/experiments/ — Scenarios E1–E8 & Validation)
```

---

## Windows Quick Start

### 1. Python Backend Setup
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Train & evaluate Phase 1 ML risk model (creates models/ & reports/)
python -m backend.ml.train
python -m backend.ml.evaluate

# Start FastAPI backend on port 8000
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. React Frontend Setup
```powershell
# In a second PowerShell terminal:
copy .env.example .env
npm install
npm run dev
```
Open `http://localhost:3000` (check `http://127.0.0.1:8000/health` for backend readiness).

### 3. Run Automated Tests & Benchmarks
```powershell
pytest tests/ -v
python -m backend.optimization.benchmark
python -m backend.experiments.analysis
```
