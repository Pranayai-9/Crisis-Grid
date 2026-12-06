"""Comprehensive Chennai Official Dataset Extractor & Database Loader.

1. Initializes `data/chennai/chennai_crisisgrid.db` (9-category schema).
2. Queries Greater Chennai Corporation (GCC) GIS REST MapServer layers 0..8
   for the Adyar-Velachery-Saidapet-T.Nagar-Guindy-Mylapore pilot bbox.
3. Queries OpenCity CKAN API for Chennai Ward, Census 2011, Slums, Healthcare,
   Relief Centres, Fire Stations, Shelters, Roads, SWD, Schools, and Parks.
4. Stores raw files in `data/chennai/raw/` and normalized records into
   `data/chennai/chennai_crisisgrid.db` with full provenance logging.
"""

from __future__ import annotations

import csv
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import httpx

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.chennai.db import (
    CHENNAI_DATA_DIR,
    CHENNAI_DB_PATH,
    get_connection,
    init_chennai_database,
    store_extracted_features,
)
from backend.chennai.source_catalogue import CHENNAI_OFFICIAL_SOURCES

GCC_MAPSERVER_BASE = (
    "https://gisgcc.chennaicorporation.gov.in/server/rest/services/"
    "GCCDepts/GCC_COLLABORATION_LAYER/MapServer"
)

GCC_LAYER_MAPPING: List[Dict[str, Any]] = [
    {"layer_id": 0, "dataset_id": "GCC_GIS_BRIDGES", "category": "03_TRANSPORT_NETWORK"},
    {"layer_id": 1, "dataset_id": "GCC_GIS_RIVERS", "category": "05_HYDROLOGICAL_NETWORK"},
    {"layer_id": 2, "dataset_id": "GCC_GIS_CENTRELINE", "category": "03_TRANSPORT_NETWORK"},
    {"layer_id": 3, "dataset_id": "GCC_GIS_CARRIAGEWAY", "category": "03_TRANSPORT_NETWORK"},
    {"layer_id": 4, "dataset_id": "GCC_GIS_BUILDINGS", "category": "01_GEOGRAPHICAL_BASE"},
    {"layer_id": 5, "dataset_id": "GCC_GIS_SUBWAYS", "category": "03_TRANSPORT_NETWORK"},
    {"layer_id": 6, "dataset_id": "GCC_GIS_WARDS", "category": "01_GEOGRAPHICAL_BASE"},
    {"layer_id": 7, "dataset_id": "GCC_GIS_ZONES", "category": "01_GEOGRAPHICAL_BASE"},
    {"layer_id": 8, "dataset_id": "GCC_GIS_SWD", "category": "05_HYDROLOGICAL_NETWORK"},
]

PILOT_BBOX_WGS84 = "80.1850,12.9600,80.2900,13.0600"
RAW_DIR = CHENNAI_DATA_DIR / "raw"


def extract_gcc_gis_layer(
    client: httpx.Client,
    layer_id: int,
    dataset_id: str,
    category: str,
    max_records: int = 2000,
) -> int:
    """Query a single GCC GIS REST layer in GeoJSON (EPSG:4326) and store in SQLite."""
    params = {
        "where": "1=1",
        "geometry": PILOT_BBOX_WGS84,
        "geometryType": "esriGeometryEnvelope",
        "inSR": "4326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": "*",
        "outSR": "4326",
        "f": "geojson",
        "resultOffset": 0,
        "resultRecordCount": min(2000, max_records),
    }
    resp = client.get(f"{GCC_MAPSERVER_BASE}/{layer_id}/query", params=params)
    resp.raise_for_status()
    payload = resp.json()
    features = payload.get("features", [])
    if not isinstance(features, list):
        raise ValueError(f"Unexpected GeoJSON payload for {dataset_id}: {list(payload.keys())}")

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    out_file = RAW_DIR / f"{dataset_id.lower()}.geojson"
    out_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    return store_extracted_features(dataset_id=dataset_id, category=category, features=features)


def extract_opencity_ckan_dataset(
    client: httpx.Client,
    src: Dict[str, Any],
    max_rows: int = 1000,
) -> int:
    """Query OpenCity CKAN package_show and download the first CSV or GeoJSON resource."""
    slug = src["ckan_slug"]
    dataset_id = src["dataset_id"]
    category = src["category"]

    meta_resp = client.get(
        "https://data.opencity.in/api/3/action/package_show",
        params={"id": slug},
    )
    meta_resp.raise_for_status()
    pkg = meta_resp.json().get("result", {})
    resources = pkg.get("resources", [])

    # Prefer GeoJSON/JSON first, then CSV
    chosen = None
    for fmt_pref in ("GEOJSON", "JSON", "CSV"):
        for r in resources:
            rfmt = str(r.get("format", "")).upper()
            rurl = str(r.get("url", ""))
            if fmt_pref in rfmt or rurl.lower().endswith(f".{fmt_pref.lower()}"):
                chosen = r
                break
        if chosen:
            break

    if not chosen or not chosen.get("url"):
        raise ValueError(f"No CSV/GeoJSON resource found in CKAN package '{slug}'")

    dl_url = str(chosen["url"])
    dl_resp = client.get(dl_url, follow_redirects=True)
    dl_resp.raise_for_status()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    features: List[Dict[str, Any]] = []

    if "CSV" in str(chosen.get("format", "")).upper() or dl_url.lower().endswith(".csv"):
        (RAW_DIR / f"{dataset_id.lower()}.csv").write_bytes(dl_resp.content)
        reader = csv.DictReader(io.StringIO(dl_resp.text))
        for idx, row in enumerate(reader):
            if idx >= max_rows:
                break
            lat = _try_float(row.get("latitude") or row.get("Latitude") or row.get("LAT"))
            lon = _try_float(row.get("longitude") or row.get("Longitude") or row.get("LON"))
            geom = {"type": "Point", "coordinates": [lon, lat]} if (lat and lon) else None
            features.append({"properties": dict(row), "geometry": geom})
    else:
        payload = dl_resp.json()
        (RAW_DIR / f"{dataset_id.lower()}.geojson").write_text(
            json.dumps(payload, indent=2), encoding="utf-8"
        )
        raw_feats = payload.get("features", []) if isinstance(payload, dict) else []
        features = raw_feats[:max_rows]

    return store_extracted_features(dataset_id=dataset_id, category=category, features=features)


def _try_float(val: Any) -> float | None:
    try:
        return float(val) if val not in (None, "") else None
    except (TypeError, ValueError):
        return None


def run_full_extraction() -> Dict[str, Any]:
    """Initialize DB and run GCC GIS + OpenCity CKAN extraction with full logging."""
    init_chennai_database(CHENNAI_DB_PATH)
    started_at = datetime.now(timezone.utc).isoformat()
    attempted = 0
    succeeded = 0
    total_records = 0
    results: List[Dict[str, Any]] = []

    with httpx.Client(timeout=25.0) as client:
        # 1. GCC GIS REST Services
        for item in GCC_LAYER_MAPPING:
            attempted += 1
            ds_id = item["dataset_id"]
            try:
                cnt = extract_gcc_gis_layer(
                    client,
                    layer_id=item["layer_id"],
                    dataset_id=ds_id,
                    category=item["category"],
                )
                succeeded += 1
                total_records += cnt
                results.append({"dataset_id": ds_id, "status": "SUCCESS", "records": cnt})
                print(f"[OK] {ds_id}: {cnt} features stored")
            except Exception as exc:
                results.append({"dataset_id": ds_id, "status": "FAILED", "error": str(exc)})
                print(f"[WARN] {ds_id}: {exc}")

        # 2. OpenCity CKAN Datasets
        for src in CHENNAI_OFFICIAL_SOURCES:
            if "ckan_slug" not in src:
                continue
            attempted += 1
            ds_id = src["dataset_id"]
            try:
                cnt = extract_opencity_ckan_dataset(client, src)
                succeeded += 1
                total_records += cnt
                results.append({"dataset_id": ds_id, "status": "SUCCESS", "records": cnt})
                print(f"[OK] {ds_id}: {cnt} records stored")
            except Exception as exc:
                results.append({"dataset_id": ds_id, "status": "FAILED", "error": str(exc)})
                print(f"[WARN] {ds_id}: {exc}")

    completed_at = datetime.now(timezone.utc).isoformat()
    conn = get_connection(CHENNAI_DB_PATH)
    try:
        conn.execute(
            """
            INSERT INTO ingestion_runs
            (started_at, completed_at, source_type, datasets_attempted, datasets_succeeded, total_records_stored, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                started_at,
                completed_at,
                "GCC_GIS_AND_OPENCITY_CKAN",
                attempted,
                succeeded,
                total_records,
                json.dumps(results)[:4000],
            ),
        )
        conn.commit()
    finally:
        conn.close()

    return {
        "database_path": str(CHENNAI_DB_PATH),
        "datasets_attempted": attempted,
        "datasets_succeeded": succeeded,
        "total_records_stored": total_records,
        "results": results,
    }


if __name__ == "__main__":
    summary = run_full_extraction()
    print(json.dumps(summary, indent=2))
