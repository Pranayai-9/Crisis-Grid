"""FastAPI routes for CrisisGrid Real-World Pilot: Chennai (/chennai/*)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from backend.chennai.config import (
    CHENNAI_DEPOTS,
    CHENNAI_FACILITIES,
    CHENNAI_PILOT_INFO,
    CHENNAI_ZONES,
)
from backend.chennai.db import get_database_summary, query_table_records
from backend.chennai.map_layers import load_simplified_gcc_layers
from backend.chennai.engine import (
    evaluate_chennai_risk,
    optimize_chennai_dispatch,
    run_chennai_benchmark,
)
from backend.chennai.provenance import (
    CHENNAI_DATABASE_SCHEMA,
    DATA_GAP_DISCLOSURES,
    PRIORITY_DATASETS_15,
)
from backend.chennai.road_network import CHENNAI_NODE_COORDS, CHENNAI_ROAD_TOPOLOGY
from backend.chennai.scenarios import CHENNAI_SCENARIOS

router = APIRouter(prefix="/chennai", tags=["Chennai Real-World Pilot"])


class ChennaiRiskRequest(BaseModel):
    scenario_id: str = Field(default="CHN_2015_FLOODS")
    rainfall_scale: float = Field(default=1.0, ge=0.3, le=2.0)
    closed_roads: Optional[List[str]] = None


class ChennaiDispatchRequest(BaseModel):
    scenario_id: str = Field(default="CHN_2015_FLOODS")
    rainfall_scale: float = Field(default=1.0, ge=0.3, le=2.0)
    demand_multiplier: float = Field(default=1.0, ge=0.3, le=2.5)
    closed_roads: Optional[List[str]] = None
    unavailable_depots: Optional[List[str]] = None


class ChennaiBenchmarkRequest(BaseModel):
    scenario_id: str = Field(default="CHN_2015_FLOODS")
    closed_roads: Optional[List[str]] = None


@router.get("/overview")
def get_chennai_overview() -> Dict[str, Any]:
    """Return Chennai pilot geography, facilities, depots, road topology, and data provenance."""
    return {
        "pilot_info": CHENNAI_PILOT_INFO,
        "zones": list(CHENNAI_ZONES.values()),
        "facilities": list(CHENNAI_FACILITIES),
        "depots": list(CHENNAI_DEPOTS.values()),
        "nodes": [
            {"node_id": nid, "lat": lat, "lon": lon, "label": label}
            for nid, (lat, lon, label) in CHENNAI_NODE_COORDS.items()
        ],
        "road_topology": list(CHENNAI_ROAD_TOPOLOGY),
        "database_schema": CHENNAI_DATABASE_SCHEMA,
        "priority_datasets": PRIORITY_DATASETS_15,
        "data_gap_disclosures": DATA_GAP_DISCLOSURES,
    }


@router.get("/scenarios")
def get_chennai_scenarios() -> Dict[str, Any]:
    """Return all historical & controlled Chennai flood scenarios."""
    return {
        "scenarios": [
            {
                "scenario_id": s["scenario_id"],
                "name": s["name"],
                "event_date": s["event_date"],
                "source_reference": s["source_reference"],
                "description": s["description"],
                "rainfall_mm_24h": s["rainfall_mm_24h"],
                "chembarambakkam_release_cusecs": s["chembarambakkam_release_cusecs"],
                "adyar_river_stage_pct": s["adyar_river_stage_pct"],
                "default_closed_roads": s["default_closed_roads"],
            }
            for s in CHENNAI_SCENARIOS.values()
        ]
    }


@router.post("/risk/evaluate")
def post_chennai_risk(req: ChennaiRiskRequest) -> Dict[str, Any]:
    """Evaluate Priority Risk Engine across Chennai's 6 pilot zones."""
    try:
        return evaluate_chennai_risk(
            scenario_id=req.scenario_id,
            rainfall_scale=req.rainfall_scale,
            closed_roads=req.closed_roads,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/dispatch/optimize")
def post_chennai_dispatch(req: ChennaiDispatchRequest) -> Dict[str, Any]:
    """Run MILP Resource Allocation & Flood-Aware Dijkstra Routing on Chennai."""
    try:
        return optimize_chennai_dispatch(
            scenario_id=req.scenario_id,
            rainfall_scale=req.rainfall_scale,
            demand_multiplier=req.demand_multiplier,
            closed_roads=req.closed_roads,
            unavailable_depots=req.unavailable_depots,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/evaluate/benchmark")
def post_chennai_benchmark(req: ChennaiBenchmarkRequest) -> Dict[str, Any]:
    """Run Baseline vs. CrisisGrid comparative evaluation on Chennai."""
    try:
        return run_chennai_benchmark(
            scenario_id=req.scenario_id,
            closed_roads=req.closed_roads,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/database/summary")
def get_chennai_database_summary() -> Dict[str, Any]:
    """Return live table row counts and provenance status from chennai_crisisgrid.db."""
    return get_database_summary()


@router.get("/map/layers")
def get_chennai_map_layers() -> Dict[str, Any]:
    """Return simplified real GCC GIS layers, waterways, reservoirs, and telemetry sensors."""
    return load_simplified_gcc_layers()


@router.get("/database/sources")
def get_chennai_database_sources(
    category: Optional[str] = Query(default=None),
    section: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """Return the 10-section official Chennai dataset registry from chennai_crisisgrid.db."""
    rows = query_table_records("source_registry", limit=200)
    if category:
        rows = [r for r in rows if r["category"] == category]
    if section:
        rows = [r for r in rows if section.lower() in r["section"].lower()]
    return {"total_sources": len(rows), "sources": rows}


@router.get("/database/records/{table_name}")
def get_chennai_database_records(
    table_name: str,
    limit: int = Query(default=100, ge=1, le=500),
    dataset_id: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """Query records from an allowlisted table in chennai_crisisgrid.db."""
    try:
        rows = query_table_records(table_name=table_name, limit=limit, dataset_id=dataset_id)
        return {"table": table_name, "count": len(rows), "records": rows}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
