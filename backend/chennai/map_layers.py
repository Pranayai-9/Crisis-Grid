"""Chennai Operational Map Layers Provider.

Serves simplified real GCC GIS GeoJSON polygons/points (Wards, Bridges,
Subways, Rivers) from `data/chennai/raw/` alongside permanent hydrological
corridors (Adyar, Cooum, Kosasthalaiyar, Buckingham Canal, Pallikaranai
Marsh, and 4 upstream reservoirs: Chembarambakkam, Poondi, Red Hills, Cholavaram).
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

RAW_DIR = Path(__file__).resolve().parents[2] / "data" / "chennai" / "raw"

# Permanent hydrological corridors & upstream reservoirs (visually distinct from temporary flood inundation)
CHENNAI_WATERWAYS: List[Dict[str, Any]] = [
    {
        "id": "WW_ADYAR",
        "name": "Adyar River",
        "type": "RIVER",
        "coords": [
            [13.005, 80.175],
            [13.007, 80.195],
            [13.014, 80.212],
            [13.020, 80.223],
            [13.013, 80.244],
            [13.012, 80.258],
            [13.014, 80.279],
        ],
    },
    {
        "id": "WW_COOUM",
        "name": "Cooum River",
        "type": "RIVER",
        "coords": [
            [13.072, 80.175],
            [13.074, 80.205],
            [13.071, 80.235],
            [13.073, 80.262],
            [13.068, 80.286],
        ],
    },
    {
        "id": "WW_KOSASTHALAIYAR",
        "name": "Kosasthalaiyar River (North Basin)",
        "type": "RIVER",
        "coords": [
            [13.210, 80.180],
            [13.218, 80.225],
            [13.225, 80.275],
            [13.230, 80.320],
        ],
    },
    {
        "id": "WW_BUCKINGHAM",
        "name": "Buckingham Canal",
        "type": "CANAL",
        "coords": [
            [13.120, 80.285],
            [13.072, 80.276],
            [13.055, 80.268],
            [13.034, 80.264],
            [13.012, 80.258],
            [12.980, 80.248],
            [12.945, 80.242],
        ],
    },
]

CHENNAI_RESERVOIRS: List[Dict[str, Any]] = [
    {
        "id": "RES_CHEMBARAMBAKKAM",
        "name": "Chembarambakkam Lake",
        "basin": "Adyar",
        "lat": 13.0115,
        "lon": 80.0600,
        "full_capacity_mcft": 3645,
        "source": "CMWSSB / Chennai Flood Monitor",
    },
    {
        "id": "RES_POONDI",
        "name": "Poondi (Sathyamoorthy Sagar)",
        "basin": "Kosasthalaiyar",
        "lat": 13.1900,
        "lon": 79.8600,
        "full_capacity_mcft": 3231,
        "source": "CMWSSB / Chennai Flood Monitor",
    },
    {
        "id": "RES_REDHILLS",
        "name": "Red Hills (Puzhal) Lake",
        "basin": "Kosasthalaiyar / Korattur",
        "lat": 13.1580,
        "lon": 80.1820,
        "full_capacity_mcft": 3300,
        "source": "CMWSSB / Chennai Flood Monitor",
    },
    {
        "id": "RES_CHOLAVARAM",
        "name": "Cholavaram Lake",
        "basin": "Kosasthalaiyar",
        "lat": 13.2350,
        "lon": 80.1450,
        "full_capacity_mcft": 1081,
        "source": "CMWSSB / Chennai Flood Monitor",
    },
]

# Telemetry sensors (Rain Gauges, Water-Level Recorders, Pumping Stations)
CHENNAI_TELEMETRY_SENSORS: List[Dict[str, Any]] = [
    {"id": "ARG-VEL-01", "name": "Velachery ARG & Water-Level", "type": "RAIN_GAUGE", "zone_id": "CHN-VEL", "lat": 12.978, "lon": 80.221},
    {"id": "WLR-SAI-02", "name": "Saidapet Adyar Bridge WLR", "type": "WATER_LEVEL", "zone_id": "CHN-SAI", "lat": 13.021, "lon": 80.224},
    {"id": "WLR-KOT-03", "name": "Kotturpuram Bridge WLR", "type": "WATER_LEVEL", "zone_id": "CHN-ADY", "lat": 13.014, "lon": 80.244},
    {"id": "PMP-TNAG-04", "name": "T. Nagar SWD Pumping Station", "type": "PUMP_STATION", "zone_id": "CHN-TNAG", "lat": 13.040, "lon": 80.236},
    {"id": "ARG-GUIN-05", "name": "Guindy Industrial ARG", "type": "RAIN_GAUGE", "zone_id": "CHN-GUIN", "lat": 13.008, "lon": 80.209},
    {"id": "PMP-MYL-06", "name": "Mylapore Canal Pumping Stn", "type": "PUMP_STATION", "zone_id": "CHN-MYL", "lat": 13.033, "lon": 80.265},
]


def _simplify_ring(ring: List[List[float]], step: int = 4) -> List[List[float]]:
    if len(ring) <= 12:
        return [[round(pt[0], 5), round(pt[1], 5)] for pt in ring]
    sampled = ring[::step]
    if sampled[-1] != ring[-1]:
        sampled.append(ring[-1])
    return [[round(pt[0], 5), round(pt[1], 5)] for pt in sampled]


@lru_cache(maxsize=1)
def load_simplified_gcc_layers() -> Dict[str, Any]:
    """Load and simplify real GCC GIS GeoJSON layers from data/chennai/raw/ if present."""
    wards: List[Dict[str, Any]] = []
    bridges: List[Dict[str, Any]] = []
    subways: List[Dict[str, Any]] = []
    centrelines: List[List[List[float]]] = []

    wards_file = RAW_DIR / "gcc_gis_wards.geojson"
    if wards_file.exists():
        try:
            data = json.loads(wards_file.read_text(encoding="utf-8"))
            for f in data.get("features", [])[:80]:
                geom = f.get("geometry") or {}
                props = f.get("properties") or {}
                gtype = geom.get("type")
                coords = geom.get("coordinates")
                poly_rings: List[List[List[float]]] = []
                if gtype == "Polygon" and coords:
                    poly_rings.append(_simplify_ring(coords[0], step=5))
                elif gtype == "MultiPolygon" and coords and coords[0]:
                    poly_rings.append(_simplify_ring(coords[0][0], step=5))
                if poly_rings:
                    wards.append(
                        {
                            "ward_no": props.get("WARD_NO") or props.get("Ward_No") or props.get("OBJECTID"),
                            "zone_no": props.get("ZONE_NO") or props.get("Zone_No") or "",
                            "rings": poly_rings,
                        }
                    )
        except Exception:
            pass

    subways_file = RAW_DIR / "gcc_gis_subways.geojson"
    if subways_file.exists():
        try:
            data = json.loads(subways_file.read_text(encoding="utf-8"))
            for f in data.get("features", [])[:30]:
                geom = f.get("geometry") or {}
                props = f.get("properties") or {}
                coords = geom.get("coordinates")
                if geom.get("type") == "Polygon" and coords and coords[0]:
                    pt = coords[0][0]
                    subways.append({"name": props.get("NAME") or props.get("Subway_Name") or "GCC Subway", "lon": pt[0], "lat": pt[1]})
                elif geom.get("type") == "Point" and coords:
                    subways.append({"name": props.get("NAME") or "GCC Subway", "lon": coords[0], "lat": coords[1]})
        except Exception:
            pass

    bridges_file = RAW_DIR / "gcc_gis_bridges.geojson"
    if bridges_file.exists():
        try:
            data = json.loads(bridges_file.read_text(encoding="utf-8"))
            for f in data.get("features", [])[:60]:
                geom = f.get("geometry") or {}
                props = f.get("properties") or {}
                coords = geom.get("coordinates")
                if geom.get("type") == "Polygon" and coords and coords[0]:
                    pt = coords[0][0]
                    bridges.append({"name": props.get("NAME") or props.get("Bridge_Name") or "GCC Bridge", "lon": pt[0], "lat": pt[1]})
        except Exception:
            pass

    roads_file = RAW_DIR / "gcc_gis_centreline.geojson"
    if roads_file.exists():
        try:
            data = json.loads(roads_file.read_text(encoding="utf-8"))
            for f in data.get("features", [])[:350]:
                geom = f.get("geometry") or {}
                if geom.get("type") == "LineString" and geom.get("coordinates"):
                    centrelines.append(_simplify_ring(geom["coordinates"], step=3))
        except Exception:
            pass

    return {
        "gcc_wards": wards,
        "gcc_bridges": bridges,
        "gcc_subways": subways,
        "gcc_centrelines": centrelines,
        "waterways": CHENNAI_WATERWAYS,
        "reservoirs": CHENNAI_RESERVOIRS,
        "telemetry_sensors": CHENNAI_TELEMETRY_SENSORS,
    }
