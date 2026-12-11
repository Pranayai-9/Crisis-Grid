"""Baseline comparisons and benchmarking for CrisisGrid Phase 2."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Tuple

import pandas as pd

from backend.experiments.validation import check_optimization_invariants
from backend.ml.config import CANONICAL_ZONES, REPORTS_DIR
from backend.ml.inference import predict_zone_risk
from backend.ml.simulator import ScenarioConfig, VarunaDistrictSimulator
from backend.optimization.demand import estimate_zone_resource_demand
from backend.optimization.dispatch import run_dispatch_optimization
from backend.optimization.inventory import WarehouseInventoryManager
from backend.optimization.resources import ALL_RESOURCE_IDS, RESOURCE_MAP
from backend.optimization.routing import (
    build_active_road_graph,
    calculate_route,
    identify_unreachable_destinations,
    update_road_accessibility,
    serialize_road_edges,
)


def _evaluate_heuristic_strategy(
    strategy: str,
    simulation_state: Dict[str, Any],
    risk_output: Dict[str, Any],
    inventory_manager: WarehouseInventoryManager,
    road_depth_overrides_cm: Dict[str, float] | None = None,
) -> Dict[str, Any]:
    """
    Evaluate Baseline A ('nearest_warehouse') or Baseline B ('priority_proportional')
    under identical inventory, dispatch-capacity, and road-accessibility constraints.
    """
    zone_depths = {
        z["zone_id"]: float(z["hydrological_state"]["flood_depth_cm"])
        for z in simulation_state["zones"]
    }
    road_edges = update_road_accessibility(zone_depths, road_depth_overrides_cm)
    graph = build_active_road_graph(road_edges)
    wh_nodes = {w: inventory_manager.warehouses[w].graph_node for w in inventory_manager.warehouses}
    wh_ok = {w: wh_nodes[w] in graph and graph.degree(wh_nodes[w]) > 0 for w in wh_nodes}
    inventory_manager.update_environmental_status(zone_depths, wh_ok)

    demand_info = estimate_zone_resource_demand(simulation_state, risk_output)
    warehouses = sorted(inventory_manager.warehouses.keys())
    zones = list(CANONICAL_ZONES)
    unreachable = identify_unreachable_destinations(graph, wh_nodes)

    stock = {(w, r): inventory_manager.get_available_stock(w, r) for w in warehouses for r in ALL_RESOURCE_IDS}
    slots_rem = {
        w: (
            inventory_manager.warehouses[w].dispatch_capacity_slots
            if inventory_manager.warehouses[w].operational_status != "INACCESSIBLE"
            else 0.0
        )
        for w in warehouses
    }
    routes: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for w in warehouses:
        if inventory_manager.warehouses[w].operational_status == "INACCESSIBLE":
            continue
        for z in zones:
            rt = calculate_route(graph, wh_nodes[w], z)
            if rt is not None:
                routes[(w, z)] = rt

    zone_priority = {z: float(demand_info[z]["priority_weight"]) for z in zones}
    rem_demand = {(z, r): float(demand_info[z]["remaining_demand"][r]) for z in zones for r in ALL_RESOURCE_IDS}
    alloc: Dict[Tuple[str, str, str], float] = {}
    dispatch_times: List[float] = []

    if strategy == "nearest_warehouse":
        # Iterate zones in arbitrary/static order Z1..Z5, pick nearest accessible warehouse
        for z in zones:
            cand_w = sorted(
                [w for w in warehouses if (w, z) in routes],
                key=lambda w: routes[(w, z)]["estimated_travel_time_min"],
            )
            for r in ALL_RESOURCE_IDS:
                need = rem_demand[(z, r)]
                if need <= 0:
                    continue
                slot_cost = RESOURCE_MAP[r].transport_requirements_slots
                for w in cand_w:
                    max_by_slot = slots_rem[w] / max(1e-6, slot_cost)
                    give = min(need, stock[(w, r)], max_by_slot)
                    if RESOURCE_MAP[r].is_discrete:
                        give = float(int(give))
                    if give > 0:
                        alloc[(w, z, r)] = alloc.get((w, z, r), 0.0) + give
                        stock[(w, r)] -= give
                        slots_rem[w] -= give * slot_cost
                        rem_demand[(z, r)] -= give
                        need -= give
                        dispatch_times.append(float(routes[(w, z)]["estimated_travel_time_min"]))
                        if need <= 0:
                            break

    elif strategy == "priority_proportional":
        # Allocate each resource proportionally to priority_weight across accessible zones
        total_p = max(1e-6, sum(zone_priority.values()))
        sorted_z = sorted(zones, key=lambda z: -zone_priority[z])
        for r in ALL_RESOURCE_IDS:
            slot_cost = RESOURCE_MAP[r].transport_requirements_slots
            total_avail_r = sum(stock[(w, r)] for w in warehouses)
            for z in sorted_z:
                target_share = min(rem_demand[(z, r)], total_avail_r * (zone_priority[z] / total_p))
                if RESOURCE_MAP[r].is_discrete:
                    target_share = float(int(target_share))
                cand_w = sorted(
                    [w for w in warehouses if (w, z) in routes],
                    key=lambda w: routes[(w, z)]["estimated_travel_time_min"],
                )
                need = target_share
                for w in cand_w:
                    max_by_slot = slots_rem[w] / max(1e-6, slot_cost)
                    give = min(need, stock[(w, r)], max_by_slot)
                    if RESOURCE_MAP[r].is_discrete:
                        give = float(int(give))
                    if give > 0:
                        alloc[(w, z, r)] = alloc.get((w, z, r), 0.0) + give
                        stock[(w, r)] -= give
                        slots_rem[w] -= give * slot_cost
                        rem_demand[(z, r)] -= give
                        need -= give
                        dispatch_times.append(float(routes[(w, z)]["estimated_travel_time_min"]))
                        if need <= 0:
                            break
    else:
        raise ValueError(f"Unknown baseline strategy: {strategy}")

    checks = {"roads": serialize_road_edges(road_edges), "recommendations": [
        {"dispatch_id": f"{w}-{z}-{r}", "warehouse_id": w, "resource_id": r, "allocated_quantity": qty,
         "road_segments_used": routes[(w,z)]["road_segments_used"]} for (w,z,r), qty in alloc.items()
    ]}
    violations = check_optimization_invariants(checks, {
        w: {r: inventory_manager.get_available_stock(w,r) for r in ALL_RESOURCE_IDS} for w in warehouses
    })
    total_d_units = 0.0
    total_a_units = 0.0
    weighted_unmet = 0.0
    for z in zones:
        for r in ALL_RESOURCE_IDS:
            d0 = float(demand_info[z]["remaining_demand"][r])
            if d0 > 0:
                got = sum(alloc.get((w, z, r), 0.0) for w in warehouses)
                total_d_units += 1.0
                total_a_units += min(1.0, got / d0)
                weighted_unmet += zone_priority[z] * (max(0.0, d0 - got) / d0)

    return {
        "strategy": strategy,
        "solver_status": "HEURISTIC",
        "total_dispatch_count": len(alloc),
        "normalized_fulfillment_percent": round((total_a_units / max(1.0, total_d_units)) * 100.0, 2),
        "priority_weighted_unmet_index": round(weighted_unmet, 4),
        "average_delivery_time_min": round(sum(dispatch_times) / len(dispatch_times), 2) if dispatch_times else 0.0,
        "total_estimated_travel_time_min": round(sum(dispatch_times), 2),
        "unreachable_zones_count": len(unreachable),
        "constraint_violations": len(violations),
    }


def run_phase2_benchmark(reports_dir: Path = REPORTS_DIR) -> Dict[str, Any]:
    """Run Phase 2 optimization and baseline comparisons across 3 disaster configurations."""
    reports_dir.mkdir(parents=True, exist_ok=True)
    scenarios = [
        (
            "E1_Flash_Flood",
            ScenarioConfig("E1_Flash_Flood", "flash_flood", 160.0, 12, 85.0, 25000.0, 70.0, 30.0, seed=201),
            12,
            None,
            1.0,
        ),
        (
            "E4_NH27_Closure",
            ScenarioConfig("E4_NH27_Closure", "compound_flooding", 175.0, 16, 95.0, 62000.0, 82.0, 60.0, seed=202),
            14,
            {"NH-27": 115.0},
            1.0,
        ),
        (
            "E6_Resource_Shortage",
            ScenarioConfig("E6_Resource_Shortage", "reservoir_release", 110.0, 18, 96.0, 70000.0, 75.0, 45.0, seed=203),
            14,
            None,
            0.55,
        ),
    ]

    comparison_rows: List[Dict[str, Any]] = []
    allocation_rows: List[Dict[str, Any]] = []
    last_dispatch_summary: Dict[str, Any] = {}

    for label, cfg, step_n, road_ovr, inv_scale in scenarios:
        sim = VarunaDistrictSimulator(cfg)
        for _ in range(step_n):
            sim.step_forward()
        sim_state = sim.get_state()
        risk_out = predict_zone_risk(sim_state)

        # CrisisGrid MILP
        inv_opt = WarehouseInventoryManager(scale_factor=inv_scale)
        opt_res = run_dispatch_optimization(
            sim_state, risk_out, inv_opt, road_depth_overrides_cm=road_ovr
        )
        last_dispatch_summary = opt_res
        comparison_rows.append(
            {
                "scenario": label,
                "strategy": "crisisgrid_milp",
                "solver_status": opt_res["solver_status"],
                **opt_res["metrics"],
                "constraint_violations": len(check_optimization_invariants(opt_res, {
                    w: {r: inv_opt.get_available_stock(w,r) for r in ALL_RESOURCE_IDS} for w in inv_opt.warehouses
                })),
            }
        )
        for rec in opt_res["recommendations"]:
            allocation_rows.append({"scenario": label, **rec})

        # Baseline A & B
        for b_name in ("nearest_warehouse", "priority_proportional"):
            inv_b = WarehouseInventoryManager(scale_factor=inv_scale)
            b_res = _evaluate_heuristic_strategy(
                b_name, sim_state, risk_out, inv_b, road_depth_overrides_cm=road_ovr
            )
            comparison_rows.append({"scenario": label, **b_res})

    pd.DataFrame(allocation_rows).to_csv(reports_dir / "resource_allocation_results.csv", index=False)
    (reports_dir / "dispatch_summary.json").write_text(
        json.dumps(last_dispatch_summary, indent=2), encoding="utf-8"
    )
    (reports_dir / "baseline_comparison.json").write_text(
        json.dumps(comparison_rows, indent=2), encoding="utf-8"
    )

    milp_rows = [r for r in comparison_rows if r["strategy"] == "crisisgrid_milp"]
    opt_metrics = {
        "scenarios_evaluated": len(scenarios),
        "mean_fulfillment_percent": round(
            sum(r["normalized_fulfillment_percent"] for r in milp_rows) / len(milp_rows), 2
        ),
        "mean_priority_weighted_unmet_index": round(
            sum(r["priority_weighted_unmet_index"] for r in milp_rows) / len(milp_rows), 4
        ),
        "mean_delivery_time_min": round(
            sum(r["average_delivery_time_min"] for r in milp_rows) / len(milp_rows), 2
        ),
        "comparison_summary": comparison_rows,
    }
    (reports_dir / "optimization_metrics.json").write_text(
        json.dumps(opt_metrics, indent=2), encoding="utf-8"
    )
    return opt_metrics


if __name__ == "__main__":
    out = run_phase2_benchmark()
    print(json.dumps(out["comparison_summary"], indent=2))
