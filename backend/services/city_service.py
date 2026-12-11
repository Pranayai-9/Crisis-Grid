"""Adapters over the independently versioned city data and planning models."""

import json
from collections.abc import Callable
from dataclasses import dataclass
from functools import lru_cache

from backend.chennai.config import CHENNAI_DEPOTS, CHENNAI_FACILITIES, CHENNAI_ZONES
from backend.chennai.engine import optimize_chennai_dispatch
from backend.chennai.road_network import CHENNAI_ROAD_TOPOLOGY
from backend.chennai.scenarios import CHENNAI_SCENARIOS
from backend.experiments.registry import load_scenario_registry
from backend.ml.config import PROJECT_ROOT, VARUNA_ZONE_METADATA
from backend.optimization.inventory import INITIAL_WAREHOUSE_TEMPLATES
from backend.optimization.resources import RESOURCE_REGISTRY
from backend.optimization.routing import BASE_ROAD_TOPOLOGY
from backend.schemas.city import (
    Assignment,
    CityId,
    CityPack,
    CityPlan,
    Depot,
    Infrastructure,
    Recommendation,
    ReplanEvent,
    PlanSnapshot,
    Resource,
    RoadEdge,
    Zone,
)
from backend.services.risk_service import get_latest_rankings
from backend.services.dispatch_service import optimize_for_session


def _pack(
    city_id,
    crs,
    hydrology,
    history,
    scenarios,
    spatial_sources,
    scenario_sources,
    zones,
    infra,
    depots,
    roads,
    closure_field,
) -> CityPack:
    return CityPack(
        city_id=city_id,
        crs=crs,
        hydrology=hydrology,
        historical_data=history,
        scenarios=scenarios,
        spatial_sources=spatial_sources,
        scenario_sources=scenario_sources,
        geography=[
            Zone(
                zone_id=k,
                name=z["name"],
                population=z["total_population"],
                elevation_m=z["elevation_m"],
                latitude=z.get("lat"),
                longitude=z.get("lon"),
            )
            for k, z in zones.items()
        ],
        infrastructure=infra,
        resource_inventory=depots,
        resources=[
            Resource(
                resource_id=r.resource_id,
                name=r.resource_name,
                unit=r.measurement_unit,
                discrete=r.is_discrete,
            )
            for r in RESOURCE_REGISTRY
        ],
        road_network=[
            RoadEdge(
                road_id=e["road_id"],
                start_node=e["start_node"],
                end_node=e["end_node"],
                length_km=e["road_length_km"],
                dry_minutes=e["baseline_travel_time_min"],
                closure_depth_cm=e[closure_field],
            )
            for e in roads
        ],
    )


def _varuna_pack() -> CityPack:
    zones = VARUNA_ZONE_METADATA
    facilities = json.loads(
        (PROJECT_ROOT / "src/data/varuna_infrastructure.json").read_text(
            encoding="utf-8"
        )
    )
    facilities = facilities["facilities"] + facilities["bridges"]
    infra = [
        Infrastructure(
            facility_id=f["id"], zone_id=f["zoneId"], kind=f["type"], name=f["name"]
        )
        for f in facilities
    ]
    depots = [
        Depot(
            depot_id=d["warehouse_id"],
            node_id=d["graph_node"],
            zone_id=d["zone_id"],
            name=d["name"],
            initial_stock=d["inventory"],
            dispatch_slots=d["dispatch_capacity_slots"],
        )
        for d in INITIAL_WAREHOUSE_TEMPLATES
    ]
    roads = BASE_ROAD_TOPOLOGY
    scenarios = {k: s.model_dump() for k, s in load_scenario_registry().items()}
    history = ["data/ml/scenario_manifest.json (seeded synthetic trajectories)"]
    hydrology = "VarunaDistrictSimulator, five-minute coupled zone steps"
    crs = "Varuna schematic Cartesian"
    spatial_sources = [
        "src/data/varuna_zones.json",
        "src/data/varuna_settlements.json",
        "src/data/varuna-infrastructure/road_nodes.json",
        "src/data/varuna-infrastructure/road_edges.json",
    ]
    scenario_sources = [
        "config/scenarios",
        "src/simulation/stepSimulation.ts",
        "src/dradi/syntheticDemoDataset.ts",
    ]
    return _pack(
        "varuna",
        crs,
        hydrology,
        history,
        scenarios,
        spatial_sources,
        scenario_sources,
        zones,
        infra,
        depots,
        roads,
        "maximum_operational_water_depth_cm",
    )


def _chennai_pack() -> CityPack:
    zones = CHENNAI_ZONES
    infra = [
        Infrastructure(
            facility_id=f["facility_id"],
            zone_id=f["zone_id"],
            kind=f["facility_type"],
            name=f["name"],
        )
        for f in CHENNAI_FACILITIES
    ]
    depots = [
        Depot(
            depot_id=k,
            node_id=d["node_id"],
            zone_id=d["zone_id"],
            name=d["name"],
            initial_stock=d["stock"],
            dispatch_slots=d["dispatch_capacity"],
        )
        for k, d in CHENNAI_DEPOTS.items()
    ]
    roads = CHENNAI_ROAD_TOPOLOGY
    scenarios = CHENNAI_SCENARIOS
    history = [s["source_reference"] for s in CHENNAI_SCENARIOS.values()]
    hydrology = "Adyar historical scenario snapshots and rainfall scaling"
    crs = "EPSG:4326"
    spatial_sources = ["data/chennai/raw", "data/chennai/chennai_crisisgrid.db"]
    scenario_sources = ["backend/chennai/scenarios.py"]
    return _pack(
        "chennai",
        crs,
        hydrology,
        history,
        scenarios,
        spatial_sources,
        scenario_sources,
        zones,
        infra,
        depots,
        roads,
        "max_operational_water_depth_cm",
    )


def _varuna_plan(options: dict) -> tuple[dict, list[Assignment]]:
    dispatch = optimize_for_session(**options)
    assignments = [
        Assignment(
            assignment_id=f"{r['warehouse_id']}/{r['destination_zone']}/{r['resource_id']}",
            depot_id=r["warehouse_id"],
            zone_id=r["destination_zone"],
            resource_id=r["resource_id"],
            quantity=r["allocated_quantity"],
            travel_minutes=r["estimated_travel_time_min"],
            road_ids=r["road_segments_used"],
        )
        for r in dispatch["recommendations"]
    ]
    return dispatch, assignments


def _chennai_plan(options: dict) -> tuple[dict, list[Assignment]]:
    dispatch = optimize_chennai_dispatch(**options)
    assignments = [
        Assignment(
            assignment_id=f"{r['depot_id']}/{r['zone_id']}/{r['resource_id']}",
            depot_id=r["depot_id"],
            zone_id=r["zone_id"],
            resource_id=r["resource_id"],
            quantity=r["quantity"],
            travel_minutes=r["travel_time_min"],
            road_ids=r["road_ids"],
        )
        for r in dispatch["allocations"]
    ]
    return dispatch, assignments


@dataclass(frozen=True)
class CityAdapter:
    pack: Callable[[], CityPack]
    execute: Callable[[dict], tuple[dict, list[Assignment]]]


CITIES: dict[CityId, CityAdapter] = {
    "varuna": CityAdapter(_varuna_pack, _varuna_plan),
    "chennai": CityAdapter(_chennai_pack, _chennai_plan),
}


@lru_cache(maxsize=2)
def city_pack(city_id: CityId) -> CityPack:
    return CITIES[city_id].pack()


def plan(city_id: CityId, options: dict, previous: PlanSnapshot | None = None) -> CityPlan:
    context_id = options.get("simulation_id" if city_id == "varuna" else "scenario_id")
    if previous and (previous.city_id != city_id or previous.context_id != context_id):
        raise ValueError("Previous plan must belong to the same city and session or scenario.")
    dispatch, assignments = CITIES[city_id].execute(options)
    event = None
    if previous:
        old = {rec.assignment.assignment_id: rec.assignment for rec in previous.recommendations}
        new = {a.assignment_id: a for a in assignments}
        surviving = old.keys() & new.keys()
        edges = dispatch.get("roads", dispatch.get("road_edges", []))
        closed = {e["road_id"] for e in edges if e["accessibility_status"] == "INACCESSIBLE"}
        unavailable = set(dispatch.get("unavailable_depots", []))
        event = ReplanEvent(
            trigger="Updated planning conditions",
            invalidated_assignment_ids=sorted(k for k, a in old.items() if closed.intersection(a.road_ids) or a.depot_id in unavailable),
            rerouted_assignment_ids=sorted(k for k in surviving if old[k].road_ids != new[k].road_ids),
            resized_assignment_ids=sorted(k for k in surviving if old[k].quantity != new[k].quantity),
            added_assignment_ids=sorted(new.keys() - old.keys()),
            removed_assignment_ids=sorted(old.keys() - new.keys()),
        )
    return CityPlan(
        replan_event=event,
        context_id=dispatch.get("simulation_id") or dispatch["scenario_id"],
        city_id=city_id,
        solver_status=dispatch["solver_status"],
        risk=dispatch.pop("risk_evaluation") if city_id == "chennai" else get_latest_rankings(dispatch["simulation_id"]),
        dispatch=dispatch,
        recommendations=[Recommendation(assignment=a) for a in assignments],
    )
