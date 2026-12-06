"""Ingest Greater Chennai Corporation (GCC) GIS REST Services for CrisisGrid Chennai Pilot.

Queries:
  https://gisgcc.chennaicorporation.gov.in/server/rest/services/GCCDepts/GCC_COLLABORATION_LAYER/MapServer
Layers:
  0: Bridge_Related_Category
  1: River_GCC
  2: CentreLine
  3: CarriageWay
  4: Buildings
  5: Vehicular_Subways
  6: Ward
  7: Zone
  8: Storm_Water_Drain

Respects the 2,000-record per-query limit using resultOffset pagination and
projects output to WGS84 (EPSG:4326) GeoJSON inside data/chennai/raw/.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import httpx

BASE_URL = (
    "https://gisgcc.chennaicorporation.gov.in/server/rest/services/"
    "GCCDepts/GCC_COLLABORATION_LAYER/MapServer"
)

LAYERS: Dict[int, str] = {
    0: "bridge_related_category",
    1: "river_gcc",
    2: "centreline",
    3: "carriageway",
    4: "buildings",
    5: "vehicular_subways",
    6: "ward",
    7: "zone",
    8: "storm_water_drain",
}

# Pilot bounding box (Adyar - Velachery - Saidapet - T. Nagar - Guindy - Mylapore)
PILOT_BBOX_WGS84 = "80.1850,12.9600,80.2900,13.0600"
OUT_DIR = Path(__file__).resolve().parents[1] / "data" / "chennai" / "raw"


def fetch_layer(layer_id: int, layer_name: str, max_pages: int = 5) -> Dict[str, Any]:
    """Query a single GCC GIS REST layer as GeoJSON with pagination."""
    features: List[Dict[str, Any]] = []
    offset = 0
    page_size = 2000

    with httpx.Client(timeout=30.0) as client:
        for _ in range(max_pages):
            params = {
                "where": "1=1",
                "geometry": PILOT_BBOX_WGS84,
                "geometryType": "esriGeometryEnvelope",
                "inSR": "4326",
                "spatialRel": "esriSpatialRelIntersects",
                "outFields": "*",
                "outSR": "4326",
                "f": "geojson",
                "resultOffset": offset,
                "resultRecordCount": page_size,
            }
            resp = client.get(f"{BASE_URL}/{layer_id}/query", params=params)
            resp.raise_for_status()
            payload = resp.json()
            batch = payload.get("features", [])
            features.extend(batch)
            if len(batch) < page_size:
                break
            offset += page_size

    return {
        "type": "FeatureCollection",
        "name": layer_name,
        "metadata": {
            "layer_id": layer_id,
            "source_url": f"{BASE_URL}/{layer_id}",
            "native_crs": "EPSG:32644",
            "output_crs": "EPSG:4326",
            "pilot_bbox_wgs84": PILOT_BBOX_WGS84,
            "ingested_at": datetime.now(timezone.utc).isoformat(),
            "feature_count": len(features),
        },
        "features": features,
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    provenance_log: List[Dict[str, Any]] = []

    for lid, name in LAYERS.items():
        print(f"Fetching GCC GIS Layer {lid}: {name}...")
        try:
            fc = fetch_layer(lid, name)
            out_path = OUT_DIR / f"gcc_{name}.geojson"
            out_path.write_text(json.dumps(fc, indent=2), encoding="utf-8")
            provenance_log.append(
                {
                    "layer_id": lid,
                    "name": name,
                    "status": "SUCCESS",
                    "feature_count": fc["metadata"]["feature_count"],
                    "file": str(out_path.name),
                }
            )
            print(f"  Saved {fc['metadata']['feature_count']} features -> {out_path}")
        except Exception as exc:
            provenance_log.append(
                {"layer_id": lid, "name": name, "status": "FAILED", "error": str(exc)}
            )
            print(f"  Failed layer {lid} ({name}): {exc}")

    manifest_path = OUT_DIR / "ingestion_manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "ingested_at": datetime.now(timezone.utc).isoformat(),
                "source_service": BASE_URL,
                "results": provenance_log,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Ingestion manifest written to {manifest_path}")


if __name__ == "__main__":
    main()
