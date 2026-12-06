"""Persistent SQLite Geodatabase for CrisisGrid Real-World Pilot: Chennai.

Implements the 9-category CRISISGRID_CHENNAI_DATABASE schema in
`data/chennai/chennai_crisisgrid.db` with full dataset provenance tracking.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.chennai.config import CHENNAI_DEPOTS, CHENNAI_FACILITIES, CHENNAI_ZONES
from backend.chennai.road_network import CHENNAI_NODE_COORDS, CHENNAI_ROAD_TOPOLOGY
from backend.chennai.scenarios import CHENNAI_SCENARIOS
from backend.chennai.source_catalogue import CHENNAI_OFFICIAL_SOURCES

CHENNAI_DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "chennai"
CHENNAI_DB_PATH = CHENNAI_DATA_DIR / "chennai_crisisgrid.db"

ALLOWED_QUERY_TABLES = {
    "ward_zones",
    "demographics_ward_baseline",
    "road_nodes",
    "road_edges",
    "critical_facilities",
    "staging_depots",
    "hydrological_features",
    "flood_scenarios",
    "extracted_gis_features",
    "source_registry",
    "ingestion_runs",
}


def get_connection(db_path: Path = CHENNAI_DB_PATH) -> sqlite3.Connection:
    """Open a SQLite connection with Row factory."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def init_chennai_database(db_path: Path = CHENNAI_DB_PATH) -> Path:
    """Create all 9-category tables in chennai_crisisgrid.db and seed baseline records."""
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()

        # 01_GEOGRAPHICAL_BASE
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS ward_zones (
                zone_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                gcc_zone TEXT,
                sample_wards_json TEXT,
                lat REAL,
                lon REAL,
                elevation_m REAL,
                zone_area_km2 REAL,
                impervious_surface_pct REAL,
                drainage_capacity_mm_hr REAL,
                data_vintage TEXT
            )
            """
        )

        # 02_POPULATION_AND_SOCIAL
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS demographics_ward_baseline (
                zone_id TEXT PRIMARY KEY,
                total_population REAL,
                population_density REAL,
                vulnerability_index REAL,
                vulnerable_population_pct REAL,
                census_vintage TEXT,
                boundary_crosswalk_note TEXT
            )
            """
        )

        # 03_TRANSPORT_NETWORK
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS road_nodes (
                node_id TEXT PRIMARY KEY,
                lat REAL NOT NULL,
                lon REAL NOT NULL,
                label TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS road_edges (
                road_id TEXT PRIMARY KEY,
                road_name TEXT NOT NULL,
                start_node TEXT NOT NULL,
                end_node TEXT NOT NULL,
                zone_id TEXT NOT NULL,
                road_type TEXT NOT NULL,
                road_length_km REAL,
                baseline_travel_time_min REAL,
                max_operational_water_depth_cm REAL
            )
            """
        )

        # 04_CRITICAL_INFRASTRUCTURE
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS critical_facilities (
                facility_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                facility_type TEXT NOT NULL,
                ownership TEXT,
                zone_id TEXT,
                lat REAL,
                lon REAL,
                location_verified INTEGER,
                operational_state_type TEXT,
                total_beds INTEGER,
                available_beds INTEGER,
                capacity INTEGER,
                source TEXT
            )
            """
        )

        # 08_OPERATIONAL_DATA (Explicitly labelled hypothetical inventories)
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS staging_depots (
                depot_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                node_id TEXT NOT NULL,
                zone_id TEXT NOT NULL,
                lat REAL,
                lon REAL,
                dispatch_capacity INTEGER,
                inventory_status TEXT NOT NULL,
                stock_json TEXT NOT NULL
            )
            """
        )

        # 05_HYDROLOGICAL_NETWORK & 06_WATER_AND_UTILITY
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS hydrological_features (
                feature_id TEXT PRIMARY KEY,
                feature_name TEXT NOT NULL,
                feature_type TEXT NOT NULL,
                basin TEXT,
                source_agency TEXT,
                geometry_json TEXT
            )
            """
        )

        # 07_DISASTER_HISTORY
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS flood_scenarios (
                scenario_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                event_date TEXT,
                source_reference TEXT,
                description TEXT,
                rainfall_mm_24h REAL,
                chembarambakkam_release_cusecs REAL,
                adyar_river_stage_pct REAL,
                default_closed_roads_json TEXT
            )
            """
        )

        # Generic extracted geospatial/tabular records from GCC GIS & OpenCity
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS extracted_gis_features (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id TEXT NOT NULL,
                category TEXT NOT NULL,
                feature_name TEXT,
                geometry_type TEXT,
                lat REAL,
                lon REAL,
                properties_json TEXT,
                extracted_at TEXT NOT NULL
            )
            """
        )

        # 09_DATA_PROVENANCE
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS source_registry (
                dataset_id TEXT PRIMARY KEY,
                section TEXT NOT NULL,
                category TEXT NOT NULL,
                name TEXT NOT NULL,
                source_agency TEXT NOT NULL,
                url TEXT NOT NULL,
                protocol TEXT,
                crs TEXT,
                importance TEXT,
                extraction_status TEXT DEFAULT 'CATALOGUED',
                extracted_records INTEGER DEFAULT 0,
                last_extracted_at TEXT
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS ingestion_runs (
                run_id INTEGER PRIMARY KEY AUTOINCREMENT,
                started_at TEXT NOT NULL,
                completed_at TEXT,
                source_type TEXT NOT NULL,
                datasets_attempted INTEGER DEFAULT 0,
                datasets_succeeded INTEGER DEFAULT 0,
                total_records_stored INTEGER DEFAULT 0,
                notes TEXT
            )
            """
        )

        # Seed baseline tables idempotently
        _seed_baseline_data(cur)
        conn.commit()
    finally:
        conn.close()
    return db_path


def _seed_baseline_data(cur: sqlite3.Cursor) -> None:
    """Populate baseline pilot zones, road graph, facilities, scenarios, and source registry."""
    for zid, z in CHENNAI_ZONES.items():
        cur.execute(
            """
            INSERT OR REPLACE INTO ward_zones
            (zone_id, name, gcc_zone, sample_wards_json, lat, lon, elevation_m,
             zone_area_km2, impervious_surface_pct, drainage_capacity_mm_hr, data_vintage)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                zid,
                z["name"],
                z["gcc_zone"],
                json.dumps(z["sample_wards"]),
                z["lat"],
                z["lon"],
                z["elevation_m"],
                z["zone_area_km2"],
                z["impervious_surface_pct"],
                z["drainage_capacity_mm_hr"],
                z["data_vintage"],
            ),
        )
        cur.execute(
            """
            INSERT OR REPLACE INTO demographics_ward_baseline
            (zone_id, total_population, population_density, vulnerability_index,
             vulnerable_population_pct, census_vintage, boundary_crosswalk_note)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                zid,
                z["total_population"],
                z["population_density"],
                z["vulnerability_index"],
                z["vulnerable_population_pct"],
                "Census 2011 (155-Ward Vintage)",
                "Spatially aggregated to 2022 GCC pilot zones; do not join raw 2011 ward IDs 1:1.",
            ),
        )

    for nid, (lat, lon, label) in CHENNAI_NODE_COORDS.items():
        cur.execute(
            "INSERT OR REPLACE INTO road_nodes (node_id, lat, lon, label) VALUES (?, ?, ?, ?)",
            (nid, lat, lon, label),
        )

    for edge in CHENNAI_ROAD_TOPOLOGY:
        cur.execute(
            """
            INSERT OR REPLACE INTO road_edges
            (road_id, road_name, start_node, end_node, zone_id, road_type,
             road_length_km, baseline_travel_time_min, max_operational_water_depth_cm)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                edge["road_id"],
                edge["road_name"],
                edge["start_node"],
                edge["end_node"],
                edge["zone_id"],
                edge["road_type"],
                edge["road_length_km"],
                edge["baseline_travel_time_min"],
                edge["max_operational_water_depth_cm"],
            ),
        )

    for fac in CHENNAI_FACILITIES:
        cur.execute(
            """
            INSERT OR REPLACE INTO critical_facilities
            (facility_id, name, facility_type, ownership, zone_id, lat, lon,
             location_verified, operational_state_type, total_beds, available_beds, capacity, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                fac["facility_id"],
                fac["name"],
                fac["facility_type"],
                fac["ownership"],
                fac["zone_id"],
                fac["lat"],
                fac["lon"],
                1 if fac.get("location_verified") else 0,
                fac["operational_state_type"],
                fac.get("total_beds"),
                fac.get("available_beds"),
                fac.get("capacity"),
                fac["source"],
            ),
        )

    for did, d in CHENNAI_DEPOTS.items():
        cur.execute(
            """
            INSERT OR REPLACE INTO staging_depots
            (depot_id, name, node_id, zone_id, lat, lon, dispatch_capacity, inventory_status, stock_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                did,
                d["name"],
                d["node_id"],
                d["zone_id"],
                d["lat"],
                d["lon"],
                d["dispatch_capacity"],
                d["inventory_status"],
                json.dumps(d["stock"]),
            ),
        )

    for sid, sc in CHENNAI_SCENARIOS.items():
        cur.execute(
            """
            INSERT OR REPLACE INTO flood_scenarios
            (scenario_id, name, event_date, source_reference, description,
             rainfall_mm_24h, chembarambakkam_release_cusecs, adyar_river_stage_pct, default_closed_roads_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sid,
                sc["name"],
                sc["event_date"],
                sc["source_reference"],
                sc["description"],
                sc["rainfall_mm_24h"],
                sc["chembarambakkam_release_cusecs"],
                sc["adyar_river_stage_pct"],
                json.dumps(sc["default_closed_roads"]),
            ),
        )

    # Seed documented hydrological corridors
    for fid, fname, ftype, basin, agency in [
        ("HYD_ADYAR_RIVER", "Adyar River Corridor (Chembarambakkam to Estuary)", "RIVER", "Adyar", "GCC / PWD"),
        ("HYD_BUCKINGHAM_CANAL", "Buckingham Canal (Central & South Chennai)", "CANAL", "Coastal", "GCC / PWD"),
        ("HYD_COOUM_RIVER", "Cooum River Corridor", "RIVER", "Cooum", "GCC / PWD"),
        ("HYD_PALLIKARANAI_MARSH", "Pallikaranai Marshland & Velachery Outfall", "WETLAND", "Kovalam / Adyar", "TN Forest / GCC"),
        ("HYD_CHEMBARAMBAKKAM_RES", "Chembarambakkam Reservoir", "RESERVOIR", "Adyar", "CMWSSB / PWD"),
    ]:
        cur.execute(
            """
            INSERT OR REPLACE INTO hydrological_features
            (feature_id, feature_name, feature_type, basin, source_agency, geometry_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (fid, fname, ftype, basin, agency, json.dumps({"pilot_corridor": True})),
        )

    # Seed all 10-section official sources without overwriting existing extraction counts
    for src in CHENNAI_OFFICIAL_SOURCES:
        cur.execute(
            """
            INSERT INTO source_registry
            (dataset_id, section, category, name, source_agency, url, protocol, crs, importance)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(dataset_id) DO UPDATE SET
                section=excluded.section,
                category=excluded.category,
                name=excluded.name,
                source_agency=excluded.source_agency,
                url=excluded.url,
                protocol=excluded.protocol,
                crs=excluded.crs,
                importance=excluded.importance
            """,
            (
                src["dataset_id"],
                src["section"],
                src["category"],
                src["name"],
                src["source_agency"],
                src["url"],
                src.get("protocol", ""),
                src.get("crs", ""),
                src.get("importance", "HIGH"),
            ),
        )


def store_extracted_features(
    dataset_id: str,
    category: str,
    features: List[Dict[str, Any]],
    db_path: Path = CHENNAI_DB_PATH,
) -> int:
    """Replace extracted GIS/tabular features for a dataset_id and update provenance."""
    init_chennai_database(db_path)
    now_iso = datetime.now(timezone.utc).isoformat()
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM extracted_gis_features WHERE dataset_id = ?", (dataset_id,))
        rows = []
        for feat in features:
            props = feat.get("properties", feat) if isinstance(feat, dict) else {}
            geom = feat.get("geometry") or {}
            geom_type = geom.get("type", "Tabular")
            lat, lon = _extract_centroid(geom)
            fname = str(
                props.get("NAME")
                or props.get("name")
                or props.get("WARD_NO")
                or props.get("ROAD_NAME")
                or props.get("Facility_Name")
                or dataset_id
            )[:160]
            rows.append(
                (
                    dataset_id,
                    category,
                    fname,
                    geom_type,
                    lat,
                    lon,
                    json.dumps(props)[:4000],
                    now_iso,
                )
            )
        cur.executemany(
            """
            INSERT INTO extracted_gis_features
            (dataset_id, category, feature_name, geometry_type, lat, lon, properties_json, extracted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            rows,
        )
        cur.execute(
            """
            UPDATE source_registry
            SET extraction_status = 'EXTRACTED_LIVE',
                extracted_records = ?,
                last_extracted_at = ?
            WHERE dataset_id = ?
            """,
            (len(rows), now_iso, dataset_id),
        )
        conn.commit()
        return len(rows)
    finally:
        conn.close()


def _extract_centroid(geom: Dict[str, Any]) -> tuple[Optional[float], Optional[float]]:
    coords = geom.get("coordinates")
    gtype = geom.get("type")
    try:
        if gtype == "Point" and isinstance(coords, list) and len(coords) >= 2:
            return float(coords[1]), float(coords[0])
        if gtype in ("LineString", "MultiPoint") and coords:
            return float(coords[0][1]), float(coords[0][0])
        if gtype in ("Polygon", "MultiLineString") and coords and coords[0]:
            return float(coords[0][0][1]), float(coords[0][0][0])
        if gtype == "MultiPolygon" and coords and coords[0] and coords[0][0]:
            return float(coords[0][0][0][1]), float(coords[0][0][0][0])
    except Exception:
        pass
    return None, None


def get_database_summary(db_path: Path = CHENNAI_DB_PATH) -> Dict[str, Any]:
    """Return table row counts, provenance stats, and recent ingestion runs."""
    init_chennai_database(db_path)
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        counts: Dict[str, int] = {}
        for tbl in sorted(ALLOWED_QUERY_TABLES):
            cur.execute(f"SELECT COUNT(*) AS cnt FROM {tbl}")
            counts[tbl] = int(cur.fetchone()["cnt"])

        cur.execute(
            "SELECT extraction_status, COUNT(*) AS cnt FROM source_registry GROUP BY extraction_status"
        )
        status_breakdown = {row["extraction_status"]: int(row["cnt"]) for row in cur.fetchall()}

        cur.execute("SELECT * FROM ingestion_runs ORDER BY run_id DESC LIMIT 5")
        runs = [dict(r) for r in cur.fetchall()]

        return {
            "database_path": str(db_path),
            "table_counts": counts,
            "total_catalogued_sources": counts.get("source_registry", 0),
            "source_status_breakdown": status_breakdown,
            "recent_ingestion_runs": runs,
        }
    finally:
        conn.close()


def query_table_records(
    table_name: str,
    limit: int = 100,
    dataset_id: Optional[str] = None,
    db_path: Path = CHENNAI_DB_PATH,
) -> List[Dict[str, Any]]:
    """Safely query records from an allowlisted table in chennai_crisisgrid.db."""
    if table_name not in ALLOWED_QUERY_TABLES:
        raise ValueError(f"Table '{table_name}' is not in allowlisted Chennai DB tables.")
    init_chennai_database(db_path)
    conn = get_connection(db_path)
    try:
        cur = conn.cursor()
        capped = max(1, min(500, int(limit)))
        if table_name == "extracted_gis_features" and dataset_id:
            cur.execute(
                "SELECT * FROM extracted_gis_features WHERE dataset_id = ? LIMIT ?",
                (dataset_id, capped),
            )
        else:
            cur.execute(f"SELECT * FROM {table_name} LIMIT ?", (capped,))
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()
