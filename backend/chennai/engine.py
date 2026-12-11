"""Chennai Pilot Decision-Intelligence Engine.

Reuses CrisisGrid's underlying ML Risk Engine, forecast-based prioritization,
MILP Resource Allocation Solver (scipy.optimize.milp), and Dijkstra Routing
on Chennai's real-world Adyar-Velachery-Saidapet-T.Nagar-Guindy-Mylapore network.
"""

from __future__ import annotations

import math
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from backend.chennai.config import CHENNAI_DEPOTS, CHENNAI_ZONE_IDS, CHENNAI_ZONES
from backend.chennai.road_network import compute_chennai_depot_routes
from backend.chennai.scenarios import build_chennai_scenario_state
from backend.ml.config import DEFAULT_HYBRID_RISK_CONFIG
from backend.ml.inference import get_model_version, load_risk_model
from backend.ml.risk_engine import (
    classify_risk_score,
    composite_risk_score,
    extract_contributing_factors,
)
from backend.ml.schema import FEATURE_NAMES
from backend.optimization.resources import ALL_RESOURCE_IDS, RESOURCE_MAP
from backend.optimization.solver import solve_resource_allocation


def extract_chennai_features(
    scenario_state: Dict[str, Any],
    edges: List[Dict[str, Any]],
) -> Dict[str, Dict[str, float]]:
    """Map Chennai zone hydrological, demographic, and road-graph state to the 27 canonical ML features."""
    features_by_zone: Dict[str, Dict[str, float]] = {}

    adyar_stage_pct = float(scenario_state.get("adyar_river_stage_pct", 70.0))
    release_cusecs = float(scenario_state.get("chembarambakkam_release_cusecs", 10000.0))
    rainfall_24h = float(scenario_state.get("rainfall_mm_24h", 250.0))

    for zid in CHENNAI_ZONE_IDS:
        meta = CHENNAI_ZONES[zid]
        cond = scenario_state["zone_conditions"][zid]

        zone_edges = [e for e in edges if e["zone_id"] == zid]
        total_edges = max(1, len(zone_edges))
        blocked_edges = sum(1 for e in zone_edges if e["accessibility_status"] == "INACCESSIBLE")
        road_access_pct = round(100.0 * (total_edges - blocked_edges) / total_edges, 2)

        rain_hr = float(cond["rainfall_mm_hr"])
        depth_cm = float(cond["flood_depth_cm"])
        prev_depth_cm = float(cond["flood_depth_prev_cm"])
        drain_cap = float(meta["drainage_capacity_mm_hr"])
        impervious = float(meta["impervious_surface_pct"])
        pop = float(meta["total_population"])
        pop_exp_pct = float(cond["population_exposure_pct"])
        vuln_pct = float(meta["vulnerable_population_pct"])
        hosp_rem = float(cond["hospital_capacity_remaining_pct"])
        shelt_rem = float(cond["shelter_capacity_remaining_pct"])
        drain_stress = float(cond["drainage_stress_pct"])
        inc_growth = float(cond["incident_growth_rate"]) * 100.0

        runoff = max(0.0, rain_hr * (impervious / 100.0) - drain_cap * (1.0 - drain_stress / 130.0))
        evac_demand = round(pop * (pop_exp_pct / 100.0) * 0.14, 1)
        stress_pct = min(
            100.0,
            round(0.45 * (100.0 - hosp_rem) + 0.35 * (100.0 - shelt_rem) + 0.20 * (100.0 - road_access_pct), 2),
        )

        features_by_zone[zid] = {
            "rainfall_intensity_mm_hr": min(400.0, rain_hr),
            "accumulated_rainfall_mm": min(2000.0, rainfall_24h),
            "flood_depth_cm": min(500.0, depth_cm),
            "flood_depth_change_cm": max(-100.0, min(150.0, depth_cm - prev_depth_cm)),
            "river_water_level_m": round(min(15.0, 2.0 + (adyar_stage_pct / 100.0) * 7.5), 2),
            "reservoir_level_pct": min(130.0, adyar_stage_pct),
            "reservoir_release_cusecs": min(150000.0, release_cusecs),
            "soil_saturation_pct": min(100.0, 55.0 + 0.42 * drain_stress),
            "drainage_blockage_pct": min(100.0, drain_stress),
            "elevation_m": float(meta["elevation_m"]),
            "impervious_surface_pct": impervious,
            "drainage_capacity_mm_hr": drain_cap,
            "surface_runoff_rate_mm_hr": min(400.0, round(runoff, 2)),
            "total_population": pop,
            "population_density_km2": float(meta["population_density"]),
            "population_exposure_pct": min(100.0, pop_exp_pct),
            "vulnerable_population_pct": min(100.0, vuln_pct),
            "estimated_evacuation_demand": evac_demand,
            "hospital_capacity_remaining_pct": hosp_rem,
            "shelter_capacity_remaining_pct": shelt_rem,
            "road_accessibility_pct": road_access_pct,
            "blocked_road_count": float(blocked_edges),
            "affected_critical_facilities": float(blocked_edges + (1 if hosp_rem < 40.0 else 0)),
            "simulation_step": 12.0,
            "rainfall_growth_rate_pct": round(inc_growth * 0.65, 2),
            "incident_growth_rate_pct": round(inc_growth, 2),
            "emergency_response_capacity_stress_pct": stress_pct,
        }

    return features_by_zone


def evaluate_chennai_risk(
    scenario_id: str = "CHN_2015_FLOODS",
    rainfall_scale: float = 1.0,
    closed_roads: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Run CrisisGrid's composite-impact forecast on Chennai's 6 pilot zones."""
    t0 = time.perf_counter()
    scenario = build_chennai_scenario_state(scenario_id, rainfall_scale=rainfall_scale)
    active_closed = list(closed_roads) if closed_roads is not None else list(scenario["default_closed_roads"])

    zone_depths = {
        zid: float(scenario["zone_conditions"][zid]["flood_depth_cm"])
        for zid in CHENNAI_ZONE_IDS
    }
    routing = compute_chennai_depot_routes(zone_depths_cm=zone_depths, closed_roads=active_closed)
    features_by_zone = extract_chennai_features(scenario, routing["edges"])

    pipeline = load_risk_model()
    model_version = get_model_version()

    ordered_df = pd.DataFrame(
        [[features_by_zone[z][f] for f in FEATURE_NAMES] for z in CHENNAI_ZONE_IDS],
        columns=FEATURE_NAMES,
    )
    raw_preds = np.clip(pipeline.predict(ordered_df), 0.0, 100.0)

    now_iso = datetime.now(timezone.utc).isoformat()
    zone_results: List[Dict[str, Any]] = []
    for idx, zid in enumerate(CHENNAI_ZONE_IDS):
        meta = CHENNAI_ZONES[zid]
        cond = scenario["zone_conditions"][zid]
        feat = features_by_zone[zid]
        pred_future = float(raw_preds[idx])
        risk_score = composite_risk_score(pred_future)
        classification = classify_risk_score(risk_score, DEFAULT_HYBRID_RISK_CONFIG)
        factors = extract_contributing_factors(pipeline, ordered_df.iloc[[idx]], feat, top_n=4)

        zone_results.append(
            {
                "zone_id": zid,
                "zone_name": meta["name"],
                "gcc_zone": meta["gcc_zone"],
                "sample_wards": meta["sample_wards"],
                "lat": meta["lat"],
                "lon": meta["lon"],
                "elevation_m": meta["elevation_m"],
                "total_population": meta["total_population"],
                "flood_depth_cm": cond["flood_depth_cm"],
                "population_exposure_pct": cond["population_exposure_pct"],
                "active_incidents": cond["active_incidents"],
                "road_accessibility_pct": feat["road_accessibility_pct"],
                "predicted_future_impact": round(pred_future, 2),
                "current_risk_score": round(risk_score, 2),
                "risk_classification": classification,
                "priority_rank": 0,
                "main_contributing_factors": factors,
                "flood_history_notes": meta["flood_history_notes"],
            }
        )

    zone_results.sort(key=lambda r: (-r["current_risk_score"], -r["predicted_future_impact"], r["zone_id"]))
    for rank, item in enumerate(zone_results, start=1):
        item["priority_rank"] = rank

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "pilot_id": "chennai-adyar-v0.1",
        "scenario_id": scenario_id,
        "scenario_name": scenario["name"],
        "event_date": scenario["event_date"],
        "rainfall_mm_24h": scenario["rainfall_mm_24h"],
        "chembarambakkam_release_cusecs": scenario["chembarambakkam_release_cusecs"],
        "adyar_river_stage_pct": scenario["adyar_river_stage_pct"],
        "closed_roads": active_closed,
        "model_version": model_version,
        "evaluation_timestamp": now_iso,
        "inference_latency_ms": elapsed_ms,
        "zones": zone_results,
        "operational_note": (
            "ML model trained on synthetic Varuna telemetry is evaluated here on Chennai real-world "
            "geography and historical flood parameters to assess cross-city generalization."
        ),
    }


def estimate_chennai_demand(
    scenario_state: Dict[str, Any],
    demand_multiplier: float = 1.0,
) -> Dict[Tuple[str, str], float]:
    """Estimate emergency resource demand per Chennai zone from exposure, depth, and incidents."""
    demand: Dict[Tuple[str, str], float] = {}
    mult = max(0.3, min(2.5, float(demand_multiplier)))

    for zid in CHENNAI_ZONE_IDS:
        cond = scenario_state["zone_conditions"][zid]
        pop = float(CHENNAI_ZONES[zid]["total_population"])
        exp_people = pop * (float(cond["population_exposure_pct"]) / 100.0)
        depth = float(cond["flood_depth_cm"])
        incidents = float(cond["active_incidents"])

        demand[(zid, "rescue_teams")] = round(max(1.0, (incidents * 0.18 + (depth / 45.0)) * mult))
        demand[(zid, "rescue_boats")] = round(max(0.0, ((depth - 35.0) / 22.0 + incidents * 0.10) * mult)) if depth >= 45.0 else 0.0
        demand[(zid, "ambulances")] = round(max(1.0, (incidents * 0.14 + (exp_people / 35000.0)) * mult))
        demand[(zid, "medical_kits")] = round(max(2.0, (incidents * 0.45 + (exp_people / 12000.0)) * mult))
        demand[(zid, "food_supplies")] = round(max(20.0, (exp_people / 420.0) * mult))
        demand[(zid, "water_supplies")] = round(max(30.0, (exp_people / 320.0) * mult))
        demand[(zid, "shelter_kits")] = round(max(2.0, (exp_people / 5500.0) * mult))

    return demand


def optimize_chennai_dispatch(
    scenario_id: str = "CHN_2015_FLOODS",
    rainfall_scale: float = 1.0,
    demand_multiplier: float = 1.0,
    closed_roads: Optional[List[str]] = None,
    unavailable_depots: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Run MILP Resource Allocation + Dijkstra Flood-Aware Routing on Chennai."""
    t0 = time.perf_counter()
    risk_out = evaluate_chennai_risk(
        scenario_id=scenario_id,
        rainfall_scale=rainfall_scale,
        closed_roads=closed_roads,
    )
    scenario = build_chennai_scenario_state(scenario_id, rainfall_scale=rainfall_scale)
    active_closed = risk_out["closed_roads"]
    disabled_depots = set(unavailable_depots or [])

    zone_depths = {
        zid: float(scenario["zone_conditions"][zid]["flood_depth_cm"])
        for zid in CHENNAI_ZONE_IDS
    }
    routing = compute_chennai_depot_routes(zone_depths_cm=zone_depths, closed_roads=active_closed)

    depots = [d for d in CHENNAI_DEPOTS.keys() if d not in disabled_depots]
    zones = list(CHENNAI_ZONE_IDS)
    demand = estimate_chennai_demand(scenario, demand_multiplier=demand_multiplier)
    zone_priority = {z["zone_id"]: float(z["current_risk_score"]) / 100.0 for z in risk_out["zones"]}

    stock: Dict[Tuple[str, str], float] = {}
    dispatch_cap: Dict[str, float] = {}
    for d in depots:
        depot_cfg = CHENNAI_DEPOTS[d]
        dispatch_cap[d] = float(depot_cfg["dispatch_capacity"])
        for r in ALL_RESOURCE_IDS:
            stock[(d, r)] = float(depot_cfg["stock"].get(r, 0.0))

    solver_out = solve_resource_allocation(
        warehouses=depots,
        zones=zones,
        stock=stock,
        demand=demand,
        zone_priority=zone_priority,
        travel_times=routing["travel_times"],
        accessible=routing["accessible"],
        warehouse_dispatch_cap=dispatch_cap,
        resources=ALL_RESOURCE_IDS,
    )

    # Format allocations with route path details
    route_lookup = {(r["depot_id"], r["zone_id"]): r for r in routing["routes"]}
    allocations_list: List[Dict[str, Any]] = []
    for (d, z, r), qty in sorted(solver_out.allocations.items()):
        if qty <= 0:
            continue
        rt = route_lookup.get((d, z), {})
        allocations_list.append(
            {
                "depot_id": d,
                "depot_name": CHENNAI_DEPOTS[d]["name"],
                "zone_id": z,
                "zone_name": CHENNAI_ZONES[z]["name"],
                "resource_id": r,
                "quantity": qty,
                "travel_time_min": rt.get("travel_time_min"),
                "baseline_dry_time_min": rt.get("baseline_dry_time_min"),
                "rerouted": rt.get("rerouted", False),
                "node_path": rt.get("node_path", []),
                "road_ids": rt.get("road_ids", []),
            }
        )

    total_demand = sum(demand.values())
    total_unmet = sum(solver_out.unmet_demand.values())
    fulfilled_pct = round(100.0 * (1.0 - total_unmet / max(1.0, total_demand)), 2)

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "pilot_id": "chennai-adyar-v0.1",
        "scenario_id": scenario_id,
        "scenario_name": scenario["name"],
        "solver_name": solver_out.solver_name,
        "solver_status": solver_out.status,
        "solve_latency_ms": elapsed_ms,
        "closed_roads": active_closed,
        "unavailable_depots": sorted(disabled_depots),
        "total_demand_units": round(total_demand, 2),
        "total_unmet_units": round(total_unmet, 2),
        "demand_fulfillment_pct": fulfilled_pct,
        "allocations": allocations_list,
        "unmet_by_zone": {
            z: round(sum(solver_out.unmet_demand.get((z, r), 0.0) for r in ALL_RESOURCE_IDS), 2)
            for z in zones
        },
        "zone_risk_rankings": risk_out["zones"],
        "risk_evaluation": risk_out,
        "initial_demand": {z: {r: demand[z, r] for r in ALL_RESOURCE_IDS} for z in zones},
        "routes": routing["routes"],
        "road_edges": routing["edges"],
        "nodes": routing["nodes"],
        "binding_constraints_explanation": solver_out.binding_constraints_explanation,
        "inventory_disclaimer": (
            "Depot stock levels are explicitly labelled HYPOTHETICAL_PILOT_INVENTORY "
            "mapped onto verified public hub coordinates."
        ),
    }


def run_chennai_benchmark(
    scenario_id: str = "CHN_2015_FLOODS",
    closed_roads: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Compare Baseline (Static Nearest-Depot / Equal Split) vs. CrisisGrid (MILP + Flood-Aware Dijkstra)."""
    cg = optimize_chennai_dispatch(scenario_id=scenario_id, closed_roads=closed_roads)
    return compare_chennai_plan(cg)


def compare_chennai_plan(cg: Dict[str, Any]) -> Dict[str, Any]:
    """Evaluate the static policy against the exact demand, availability and roads of this MILP run."""
    scenario_id = cg["scenario_id"]
    demand = {(z,r): qty for z, amounts in cg["initial_demand"].items() for r, qty in amounts.items()}

    # Naive Baseline: ignore flood road closures (assumes dry shortest path; fails if path is blocked!)
    # and splits depot stock equally across zones without risk-priority weighting.
    route_lookup = {(r["depot_id"], r["zone_id"]): r for r in cg["routes"]}
    depots = [d for d in CHENNAI_DEPOTS if d not in cg["unavailable_depots"]]
    zones = list(CHENNAI_ZONE_IDS)

    baseline_unmet: Dict[Tuple[str, str], float] = dict(demand)
    baseline_travel_times: List[float] = []
    baseline_blocked_failures = 0

    for d in depots:
        slots = float(CHENNAI_DEPOTS[d]["dispatch_capacity"])
        for r in ALL_RESOURCE_IDS:
            avail = float(CHENNAI_DEPOTS[d]["stock"].get(r, 0.0))
            per_zone = avail / len(zones)
            for z in zones:
                rt = route_lookup.get((d, z), {})
                spec = RESOURCE_MAP[r]
                used = min(baseline_unmet[(z, r)], per_zone, slots / spec.transport_requirements_slots)
                if spec.is_discrete:
                    used = math.floor(used)
                if used <= 0:
                    continue
                slots -= used * spec.transport_requirements_slots
                if rt.get("dry_route_live_minutes") is None:
                    baseline_blocked_failures += 1
                    continue
                baseline_unmet[(z, r)] -= used
                baseline_travel_times.append(rt["dry_route_live_minutes"])

    total_demand = sum(demand.values())
    baseline_unmet_total = sum(baseline_unmet.values())
    top2_zones = {z["zone_id"] for z in cg["zone_risk_rankings"][:2]}
    baseline_top2_unmet = sum(v for (z, _), v in baseline_unmet.items() if z in top2_zones)
    cg_top2_unmet = sum(cg["unmet_by_zone"].get(z, 0.0) for z in top2_zones)

    cg_travel_times = [a["travel_time_min"] for a in cg["allocations"] if a["travel_time_min"] is not None]
    rerouted_count = sum(1 for r in cg["routes"] if r["rerouted"])

    return {
        "scenario_id": scenario_id,
        "scenario_name": cg["scenario_name"],
        "top2_critical_zones": sorted(top2_zones),
        "baseline": {
            "method": "Static Equal-Split + Dry-Corridor Dispatch (No Rerouting)",
            "total_unmet_units": round(baseline_unmet_total, 2),
            "top2_critical_unmet_units": round(baseline_top2_unmet, 2),
            "demand_fulfillment_pct": round(100.0 * (1.0 - baseline_unmet_total / max(1.0, total_demand)), 2),
            "mean_travel_time_min": round(float(np.mean(baseline_travel_times)), 2) if baseline_travel_times else None,
            "blocked_dispatch_failures": baseline_blocked_failures,
        },
        "crisisgrid": {
            "method": "Risk-Prioritized MILP + Flood-Aware Dijkstra Rerouting",
            "total_unmet_units": cg["total_unmet_units"],
            "top2_critical_unmet_units": round(cg_top2_unmet, 2),
            "demand_fulfillment_pct": cg["demand_fulfillment_pct"],
            "mean_travel_time_min": round(float(np.mean(cg_travel_times)), 2) if cg_travel_times else None,
            "rerouted_corridors_count": rerouted_count,
            "solve_latency_ms": cg["solve_latency_ms"],
        },
        "varuna_vs_chennai_comparison": {
            "varuna_environment": "Synthetic (5 zones, 73 nodes, 97 edges, controlled E1-E8)",
            "chennai_environment": "Real-World Pilot (6 Adyar-Velachery zones, 13 nodes, 19 arterial/bridge/subway edges, 2015/2020/2023 historical replay)",
            "shared_engines": [
                "RandomForestRegressor (t+30 composite impact) and forecast-based ranking",
                "scipy.optimize.milp (HiGHS) Constrained Resource Allocator",
                "NetworkX Flood-Aware Dijkstra Routing",
            ],
            "calibration_findings": [
                "Chennai's coastal elevation (4.2–9.5 m MSL) and high imperviousness (76–91%) produce higher drainage-stress sensitivity than Varuna's upland zones.",
                "Subway closures (Velachery MRTS, Mambalam) occur at lower flood depths (35–40 cm) than arterial bridges (50–110 cm), requiring explicit road-type thresholds.",
                "Real-world missing feeds (live hospital beds, TNCSC godown stock) must remain explicitly separated from verified GCC/Census geospatial baselines.",
            ],
        },
    }
