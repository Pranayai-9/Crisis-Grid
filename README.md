# CrisisGrid — Decision Intelligence & 3D Digital Twin for Indian Disaster Management

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue?style=flat-square)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square)](https://react.dev/)
[![Three.js / R3F](https://img.shields.io/badge/Three.js-R3F-black?style=flat-square)](https://docs.pmnd.rs/react-three-fiber/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?style=flat-square)](https://fastapi.tiangolo.com/)
[![Scikit-Learn](https://img.shields.io/badge/ML-RandomForest-F7931E?style=flat-square)](https://scikit-learn.org/)
[![SciPy MILP](https://img.shields.io/badge/Optimization-MILP%20%2B%20Dijkstra-F59E0B?style=flat-square)](https://scipy.org/)

[Current city architecture, scientific corrections and regression results](docs/CITY_PLATFORM.md)

> **The Decision Intelligence Layer for Disaster Response.**  
> *From fragmented disaster data to prioritized, constrained, and dynamically replanned action.*

---

## 1. Executive Introduction

Disaster management in India is a complex, time-critical socio-technical decision problem. During unfolding hydro-meteorological disasters such as monsoon floods, District Emergency Operations Centres (DEOCs) receive continuous streams of heterogeneous data—meteorological warnings, river and reservoir gauges, geospatial inundation layers, distress calls, hospital bed capacities, shelter occupancy, and road blockage reports.

**Information availability alone is not decision intelligence.** A conventional dashboard displaying raw rainfall figures, incident counts, and resource tables does not tell an operator *which zone requires attention first*, *which specific resource is eligible and available*, *which warehouse should supply which depot*, or *how dispatch plans must adapt when a bridge collapses*.

**CrisisGrid** addresses this synthesis and prioritization bottleneck. Built around the synthetic **Varuna District** (`Z1`–`Z5` macro-zones, `12` sub-zones, `10` settlements, `3` urban cores, `73` road nodes, `97` road edges, `358` building footprints, and `12` drainage nodes), CrisisGrid integrates:
1. **Predictive Risk Intelligence** (`RandomForestRegressor` forecasting `t+30 min` composite impact),
2. **Transparent Zone Prioritization** (multi-factor weighted scoring with explainable reasoning),
3. **DRADI — Dynamic Resource Allocation & Dispatch Intelligence** (discrete unit matching, multi-warehouse Min-Cost Flow, Dijkstra hazard-aware routing, and event-driven replanning), and
4. **An Infrastructure-Level 3D Geospatial Digital Twin** (React Three Fiber + Three.js) synchronized with a deterministic fixed-step simulation engine.

> **Synthetic Environment Disclaimer:** Varuna District is a fictional synthetic demonstration environment. All hydrological telemetry, ML forecasts (`t+30 min`), and dispatch recommendations operate on simulated data for academic research (BAI506) and prototype evaluation, and are not real-world operational forecasts.

---

## 2. Intelligence Layers for Indian Disaster Management

India operates a mature institutional digital backbone steered by the **National Disaster Management Authority (NDMA)**, **State Disaster Management Authorities (SDMAs)**, **District Disaster Management Authorities (DDMAs)**, and the **National Disaster Response Force (NDRF)** under the Ministry of Home Affairs (MHA).

**CrisisGrid is strictly designed as an analytical decision-support layer** that complements—rather than replaces or competes with—India's existing national platforms:

| Indian National Platform | Institutional Owner | Operational Role | How CrisisGrid Integrates / Complements |
| :--- | :--- | :--- | :--- |
| **SACHET** | NDMA | CAP-based multi-hazard early warning & cell broadcast portal aggregating IMD, CWC, INCOIS, and FSI alerts | Consumes rainfall, river-stage, and early-warning signals into the **Situation Awareness** layer |
| **IDRN** | NIDM / MHA | National inventory of district-level equipment, skilled human resources, and critical relief supplies | Models compatible `EmergencyResource` & `WarehouseInventory` registries for **DRADI Allocation** |
| **NDEM** | NRSC / ISRO | Space-based geospatial repository providing satellite flood inundation maps, hazard zonation, and thematic layers | Mirrors spatial zoning (`Z1`–`Z5`), elevation, and infrastructure layers inside the **3D Digital Twin** |
| **ERSS-112** | MHA | Pan-India unified emergency helpline (112) and GIS Computer-Aided Dispatch (CAD) | Consumes distress/incident signals into **Priority Assessment** and **Route Intelligence** |
| **NDMIS** | MHA | Disaster damage, loss, NDRF deployment, and relief fund tracking portal | Logs explainable dispatch plans, human approvals, and overrides in the **Audit & Decision Log** |
| **NDMS** | MHA / NDMA | VSAT & HF radio fail-safe communication backbone across NDMA, NDRF, and hazard-prone districts | Provides resilient fallback assumptions for degraded-communication & **uncertainty-aware demand** |

---

## 3. System Architecture

```text
+-----------------------------------------------------------------------------------+
|                        CRISISGRID TWO-LAYER FRONTEND PORTAL                       |
|  Public Portal (Landing, Capabilities, 3D Preview)  ──►  RBAC Login (7 Roles)     |
|  Operational Command Centre (Tactical Obsidian & Amber EOC Interface)             |
|   ├── 3D Digital Twin (Terrain, Spline River, 97 Roads, 358 Buildings, Drainage)  |
|   ├── DRADI Dispatch Workspace (Demand Matrix, Min-Cost Flow, Dijkstra, Replan)   |
|   └── 16 Operational Views (Overview, Risk, Routes, Incidents, Replay, Analytics) |
+-----------------------------------------┬-----------------------------------------+
                                          │ REST JSON (src/services/*Api.ts)
                                          ▼
+-----------------------------------------------------------------------------------+
|                        FASTAPI BACKEND (backend/main.py)                          |
|  ├── Simulation Engine      (backend/ml/simulator.py — Hydrological & E1–E8)      |
|  ├── Predictive Risk Engine (backend/ml/inference.py — composite impact forecast)     |
|  ├── MILP & Routing Solver  (backend/optimization/ — scipy.optimize.milp + NX)    |
|  └── Experimentation Lab    (backend/experiments/ — Sweeps, Invariants & Figures) |
+-----------------------------------------------------------------------------------+
```

### Five Cooperating Intelligence Engines
CrisisGrid enforces strict separation of concerns—never conflating forecasting, prioritization, allocation, routing, and simulation into a single opaque model:
1. **Demand Estimation Engine** (`src/dradi/engines/demandEstimator.ts`): Estimates per-zone `RESCUE`, `MEDICAL`, `WATER`, and `FOOD` requirements while strictly separating verified `observedDemand` from model `forecastDemand`.
2. **Priority Assessment Engine** (`src/simulation/engine.ts` & `backend/ml/`): Computes transparent zone priority rankings combining `RandomForest` `t+30 min` forecasts with configurable policy weights (`Exposure`, `IncidentGrowth`, `HazardSeverity`, `CapacityStress`, `InfrastructureRisk`).
3. **Resource Eligibility & Allocation Engine** (`src/dradi/engines/eligibilityFilter.ts`, `allocationOptimizer.ts`, `backend/optimization/solver.py`): Solves discrete response-unit matching (`RESCUE_BOAT`, `AMBULANCE`, `RESCUE_TEAM`, `MEDICAL_TEAM`, `FIRE_ENGINE`) and multi-warehouse Min-Cost Flow (`W1`, `W2`, `W3` → `Z1`–`Z5`) under lexicographic priority tiers ($U_{\text{critical}} \to T_{\text{critical}} \to U_{\text{total}} \to F_{\text{inequity}} \to C_{\text{travel}} \to C_{\text{reassignment}}$).
4. **Graph Routing Engine** (`src/digital-twin/network/routingEngine.ts` & `backend/optimization/routing.py`): Computes shortest hazard-aware travel-time paths ($C_e = T_e + P_{\text{hazard}} + P_{\text{traffic}}$) via Dijkstra over the 73-node / 97-edge Varuna road graph, strictly excluding `BLOCKED` edges and failed bridges.
5. **Dynamic Replanning & Validation Engine** (`src/dradi/engines/replanningEngine.ts`, `planValidator.ts`): Enforces hard constraints (zero double-booked units, zero warehouse over-allocation, zero blocked-road crossings) and emits human-readable `ReplanDiff` summaries on bridge/depot failures.

---

## 4. Development Phases & Deliverables

| Phase | Scope | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1: ML Risk Forecasting** | `t+30 min` composite impact index prediction on 27 hydrological/exposure features | `backend/ml/` (`train.py`, `evaluate.py`, `inference.py`), `models/risk_priority_model.joblib`, `reports/risk_model_metrics.json` |
| **Phase 2: MILP Optimization & Experiments** | Constrained resource dispatch, NetworkX routing (`NH-27` / `Ring Road East`), 8 canonical scenarios (`E1`–`E8`) | `backend/optimization/`, `backend/experiments/`, `tests/test_phase1..4.py`, `reports/figures/*.png` |
| **Phase 3: Varuna Spatial SSOT** | Deterministic `120×100` coordinate system, `getElevation(x,z)`, Catmull-Rom river spline, 5 macro-zones preserving 12 legacy sub-zones | `src/spatial/` (`worldConfig.ts`, `elevation.ts`, `riverSpline.ts`, `zoneUtils.ts`), `src/data/varuna_*.json`, `scripts/validateVarunaSpatial.ts` |
| **Phase 4: 3D Terrain & Hydrology** | Continuous procedural terrain, ridged mountains (`Stonepeak`), Varuna Reservoir, Dam spillway (6 radial gates), spline river + 2 tributaries | `src/digital-twin/scene/` (`Terrain.tsx`, `Mountains.tsx`, `Reservoir.tsx`, `Dam.tsx`, `RiverNetwork.tsx`, `DistrictScene.tsx`) |
| **Phase 5–6: Infrastructure & Disaster Twin** | 73-node/97-edge road graph, 3 bridges (`B1`–`B3`), 358 building footprints, 12-node drainage network, progressive flood surfaces, 4-level 3D alarms, auto-LOD labels | `src/data/varuna-infrastructure/`, `DetailedRoadLayer.tsx`, `BuildingFootprintsLayer.tsx`, `DrainageNetworkLayer.tsx`, `AlarmMarkersLayer.tsx`, `scripts/validateInfrastructure.ts` |
| **Phase 7–8: Simulation Control & Two-Layer Portal** | Deterministic `stepSimulation.ts` (`1x`–`10x`, 4 scenarios), Tactical Obsidian & Amber EOC UI, Public Landing + 3D Preview + 7-Role RBAC Login | `src/simulation/stepSimulation.ts`, `SimulationControls.tsx`, `AuthContext.tsx`, `LandingPage.tsx`, `LoginPage.tsx` |
| **Phase 9: DRADI & Synthetic Dispatch Demo** | 5-engine DRADI subsystem, Warehouse Inventory unavailability toggles (`W1`–`W3`), Bridge `B2` failure rerouting, 5-stage guided synthetic demo (`T+00`–`T+70`) | `src/dradi/` (`types.ts`, `varunaDradiData.ts`, `syntheticDemoDataset.ts`, `engines/*`), `AllocationView.tsx` |

---

## 5. Quantitative Evaluation & Validation Results

### ML Predictive Risk Model (`reports/risk_model_metrics.json`, 750 test observations)
| Model | MAE ↓ | RMSE ↓ | $R^2$ ↑ | Spearman $\rho$ ↑ | Top-2 Critical Recall ↑ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Persistence Baseline | 8.9980 | 13.1232 | 0.7464 | 0.8993 | 1.0000 |
| Heuristic Eq. 1 Baseline | 8.8223 | 11.2636 | 0.8132 | 0.9426 | 0.9833 |
| **CrisisGrid ML (`RandomForest_cfg_1`)** | **1.8352** | **2.6758** | **0.9895** | **0.9942** | **1.0000** |

### Optimization, System Invariants & 3D Infrastructure Validation
- **Solver & Step Latency** (`reports/performance_metrics.json`): `mean_sim_step_ms = 0.1025 ms`, `mean_opt_solve_ms = 6.9588 ms`, `mean_risk_pred_ms = 99.12 ms`.
- **System Invariants** (`reports/system_validation.json`): `simulation_invariants_passed: true`, `prediction_invariants_passed: true`, `optimization_invariants_passed: true`, `violations: []`.
- **3D Infrastructure Graph** (`src/data/varuna-infrastructure/validation_report.json`): `73/73` connected road nodes, `97` road edges, `3` bridges, `358` buildings, `12` drainage nodes, `10` drainage edges. Bridge `B2` failure automatically reroutes `W3 → H1` from `20.7 min` (via `B2`) to `46.3 min` (bypassed via `B1`).
- **5-Stage Synthetic DRADI Demo**: Verified `W1` warehouse unavailability (`T+35`) and Bridge `B2` failure (`T+50`) with `0` hard-constraint violations across all 5 stages.

---

## 6. Academic Research & Institutional References

1. **National Institute of Disaster Management (NIDM)**, *"India Disaster Resource Network (IDRN),"* Ministry of Home Affairs, Government of India. https://idrn.nidm.gov.in
2. **National Disaster Management Authority (NDMA)**, *"SACHET – National Disaster Alert Portal,"* Government of India. https://sachet.ndma.gov.in
3. **Ministry of Home Affairs (MHA)**, *"Emergency Response Support System (ERSS-112),"* Government of India. https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss
4. **Ministry of Home Affairs (MHA)**, *"National Disaster Management Information System (NDMIS),"* Government of India. https://ndmis.mha.gov.in
5. **National Remote Sensing Centre (NRSC), ISRO**, *"National Database for Emergency Management (NDEM),"* Hyderabad. https://ndem.nrsc.gov.in
6. **A. Kamyabniya, A. Sauré, F. S. Salman, et al.**, *"Optimization models for disaster response operations: a literature review,"* *OR Spectrum*, vol. 46, pp. 737–783, 2024.
7. **A. Mosavi, P. Ozturk, and K. Chau**, *"Flood prediction using machine learning models: literature review,"* *Water*, vol. 10, no. 11, p. 1536, 2018.
8. **H. Xiao, L. Wang, and C. Cui**, *"Research on emergency management of urban waterlogging based on similarity fusion of multi-source heterogeneous data,"* *PLOS ONE*, vol. 17, no. 7, e0270925, 2022.
9. **"Responsibility area redivision and path optimization for emergency management in dynamic disaster environments,"** *International Journal of Disaster Risk Science*, 2025. DOI: `10.1007/s13753-025-00682-x`
10. **T. Gupta and S. Roy**, *"Applications of artificial intelligence in disaster management,"* in *Proc. ACM Conf.*, IIT Roorkee, 2024. DOI: `10.1145/3669754.3669802`
11. **"A multi-objective dynamic resource allocation model for search and rescue and first aid tasks in disaster response by employing volunteers,"** *Logistics*, vol. 9, no. 1, p. 41, 2025. DOI: `10.3390/logistics9010041`
12. **Wang & Sun**, *"Multiperiod Equitable and Efficient Allocation Strategy of Emergency Resources Under Uncertainty,"* *International Journal of Disaster Risk Science*, 2022. DOI: `10.1007/s13753-022-00437-y`
13. **Google OR-Tools** (*Vehicle Routing & Minimum Cost Flow*) and **NetworkX** (*Weighted Shortest Path Algorithms*).

---

## 7. Quick Start & Verification

### Frontend (React + TypeScript + 3D Digital Twin + DRADI)
```powershell
copy .env.example .env
npm install
npm run dev
```
Open `http://localhost:3000` to access the **Public Landing Page**, launch the **Read-Only 3D Demo**, or sign in via **Operator Access** to enter the **Command Centre**.

### Python Backend (FastAPI + ML + MILP)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

### Automated Validation & Build Checks
```powershell
npx tsx scripts/validateVarunaSpatial.ts
npx tsx scripts/validateInfrastructure.ts
npx tsx scripts/testDigitalTwinAcceptance.ts
npm run lint
npm run build
```
