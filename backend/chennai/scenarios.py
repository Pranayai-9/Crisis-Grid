"""Historical & Controlled Flood Scenarios for CrisisGrid Chennai Pilot.

Scenarios model documented Chennai flood events (2015 Chennai Floods,
2020 Cyclone Nivar, 2023 Cyclone Michaung) plus a customizable stress-test
scenario for evaluating priority risk, resource allocation, and rerouting.
"""

from __future__ import annotations

from copy import deepcopy
from typing import Any, Dict, List, Optional

from backend.chennai.config import CHENNAI_ZONE_IDS, CHENNAI_ZONES

CHENNAI_SCENARIOS: Dict[str, Dict[str, Any]] = {
    "CHN_2015_FLOODS": {
        "scenario_id": "CHN_2015_FLOODS",
        "name": "Dec 2015 Chennai Floods (Chembarambakkam Peak Release)",
        "event_date": "2015-12-01 / 2015-12-02",
        "source_reference": "IMD / CMWSSB / GCC Historical Flood Records (2015)",
        "description": (
            "Extreme 24h rainfall (~494 mm at Tambaram/Chembarambakkam) combined with "
            "29,000+ cusecs Chembarambakkam reservoir release into Adyar River. "
            "Saidapet Maraimalai Adigal Bridge and Kotturpuram Bridge submerged; "
            "Velachery and Saidapet severely inundated."
        ),
        "rainfall_mm_24h": 410.0,
        "chembarambakkam_release_cusecs": 29000.0,
        "adyar_river_stage_pct": 96.0,
        "default_closed_roads": ["CHN_BRG_SAIDAPET", "CHN_BRG_KOTTURPURAM", "CHN_SUB_VELACHERY_MRTS"],
        "zone_conditions": {
            "CHN-VEL": {
                "rainfall_mm_hr": 58.0,
                "flood_depth_cm": 138.0,
                "flood_depth_prev_cm": 102.0,
                "population_exposure_pct": 64.0,
                "active_incidents": 38,
                "incident_growth_rate": 0.42,
                "hospital_capacity_remaining_pct": 28.0,
                "shelter_capacity_remaining_pct": 22.0,
                "drainage_stress_pct": 98.0,
            },
            "CHN-SAI": {
                "rainfall_mm_hr": 55.0,
                "flood_depth_cm": 152.0,
                "flood_depth_prev_cm": 115.0,
                "population_exposure_pct": 71.0,
                "active_incidents": 44,
                "incident_growth_rate": 0.48,
                "hospital_capacity_remaining_pct": 24.0,
                "shelter_capacity_remaining_pct": 18.0,
                "drainage_stress_pct": 99.0,
            },
            "CHN-ADY": {
                "rainfall_mm_hr": 49.0,
                "flood_depth_cm": 112.0,
                "flood_depth_prev_cm": 84.0,
                "population_exposure_pct": 46.0,
                "active_incidents": 26,
                "incident_growth_rate": 0.30,
                "hospital_capacity_remaining_pct": 42.0,
                "shelter_capacity_remaining_pct": 36.0,
                "drainage_stress_pct": 90.0,
            },
            "CHN-TNAG": {
                "rainfall_mm_hr": 46.0,
                "flood_depth_cm": 78.0,
                "flood_depth_prev_cm": 56.0,
                "population_exposure_pct": 38.0,
                "active_incidents": 22,
                "incident_growth_rate": 0.24,
                "hospital_capacity_remaining_pct": 52.0,
                "shelter_capacity_remaining_pct": 48.0,
                "drainage_stress_pct": 85.0,
            },
            "CHN-GUIN": {
                "rainfall_mm_hr": 44.0,
                "flood_depth_cm": 58.0,
                "flood_depth_prev_cm": 40.0,
                "population_exposure_pct": 26.0,
                "active_incidents": 14,
                "incident_growth_rate": 0.16,
                "hospital_capacity_remaining_pct": 65.0,
                "shelter_capacity_remaining_pct": 62.0,
                "drainage_stress_pct": 72.0,
            },
            "CHN-MYL": {
                "rainfall_mm_hr": 47.0,
                "flood_depth_cm": 68.0,
                "flood_depth_prev_cm": 48.0,
                "population_exposure_pct": 34.0,
                "active_incidents": 19,
                "incident_growth_rate": 0.21,
                "hospital_capacity_remaining_pct": 56.0,
                "shelter_capacity_remaining_pct": 54.0,
                "drainage_stress_pct": 78.0,
            },
        },
    },
    "CHN_2020_NIVAR": {
        "scenario_id": "CHN_2020_NIVAR",
        "name": "Nov 2020 Cyclone Nivar (Velachery & Coastal Waterlogging)",
        "event_date": "2020-11-25 / 2020-11-26",
        "source_reference": "IMD / GCC Cyclone Nivar Flood Reports (2020)",
        "description": (
            "Severe cyclonic rainfall (~300 mm/24h) with controlled Chembarambakkam "
            "release (~9,000 cusecs). Heavy waterlogging in Velachery, Pallikaranai, "
            "and Mambalam subways; Adyar bridges remain passable with caution."
        ),
        "rainfall_mm_24h": 298.0,
        "chembarambakkam_release_cusecs": 9000.0,
        "adyar_river_stage_pct": 72.0,
        "default_closed_roads": ["CHN_SUB_VELACHERY_MRTS", "CHN_SUB_MAMBALAM"],
        "zone_conditions": {
            "CHN-VEL": {
                "rainfall_mm_hr": 42.0,
                "flood_depth_cm": 92.0,
                "flood_depth_prev_cm": 65.0,
                "population_exposure_pct": 48.0,
                "active_incidents": 24,
                "incident_growth_rate": 0.28,
                "hospital_capacity_remaining_pct": 48.0,
                "shelter_capacity_remaining_pct": 42.0,
                "drainage_stress_pct": 88.0,
            },
            "CHN-SAI": {
                "rainfall_mm_hr": 38.0,
                "flood_depth_cm": 64.0,
                "flood_depth_prev_cm": 48.0,
                "population_exposure_pct": 36.0,
                "active_incidents": 17,
                "incident_growth_rate": 0.20,
                "hospital_capacity_remaining_pct": 58.0,
                "shelter_capacity_remaining_pct": 54.0,
                "drainage_stress_pct": 76.0,
            },
            "CHN-ADY": {
                "rainfall_mm_hr": 36.0,
                "flood_depth_cm": 54.0,
                "flood_depth_prev_cm": 39.0,
                "population_exposure_pct": 28.0,
                "active_incidents": 12,
                "incident_growth_rate": 0.14,
                "hospital_capacity_remaining_pct": 66.0,
                "shelter_capacity_remaining_pct": 64.0,
                "drainage_stress_pct": 70.0,
            },
            "CHN-TNAG": {
                "rainfall_mm_hr": 40.0,
                "flood_depth_cm": 72.0,
                "flood_depth_prev_cm": 50.0,
                "population_exposure_pct": 35.0,
                "active_incidents": 18,
                "incident_growth_rate": 0.22,
                "hospital_capacity_remaining_pct": 60.0,
                "shelter_capacity_remaining_pct": 58.0,
                "drainage_stress_pct": 82.0,
            },
            "CHN-GUIN": {
                "rainfall_mm_hr": 34.0,
                "flood_depth_cm": 38.0,
                "flood_depth_prev_cm": 28.0,
                "population_exposure_pct": 18.0,
                "active_incidents": 8,
                "incident_growth_rate": 0.10,
                "hospital_capacity_remaining_pct": 76.0,
                "shelter_capacity_remaining_pct": 75.0,
                "drainage_stress_pct": 58.0,
            },
            "CHN-MYL": {
                "rainfall_mm_hr": 41.0,
                "flood_depth_cm": 68.0,
                "flood_depth_prev_cm": 47.0,
                "population_exposure_pct": 32.0,
                "active_incidents": 15,
                "incident_growth_rate": 0.19,
                "hospital_capacity_remaining_pct": 62.0,
                "shelter_capacity_remaining_pct": 59.0,
                "drainage_stress_pct": 79.0,
            },
        },
    },
    "CHN_2023_MICHAUNG": {
        "scenario_id": "CHN_2023_MICHAUNG",
        "name": "Dec 2023 Cyclone Michaung (Extreme 24h Urban Deluge)",
        "event_date": "2023-12-03 / 2023-12-04",
        "source_reference": "IMD / IFLOWS-Chennai / GCC Relief Centre Records (2023-2024)",
        "description": (
            "Stationary cyclonic system delivering >380 mm rainfall across South-Central "
            "Chennai. Severe arterial inundation in Velachery, T. Nagar, and Saidapet; "
            "multiple subways and Velachery Main Road closed."
        ),
        "rainfall_mm_24h": 385.0,
        "chembarambakkam_release_cusecs": 14500.0,
        "adyar_river_stage_pct": 86.0,
        "default_closed_roads": [
            "CHN_SUB_VELACHERY_MRTS",
            "CHN_SUB_MAMBALAM",
            "CHN_RD_VEL_MAIN",
            "CHN_BRG_KOTTURPURAM",
        ],
        "zone_conditions": {
            "CHN-VEL": {
                "rainfall_mm_hr": 54.0,
                "flood_depth_cm": 128.0,
                "flood_depth_prev_cm": 94.0,
                "population_exposure_pct": 61.0,
                "active_incidents": 35,
                "incident_growth_rate": 0.39,
                "hospital_capacity_remaining_pct": 31.0,
                "shelter_capacity_remaining_pct": 25.0,
                "drainage_stress_pct": 96.0,
            },
            "CHN-SAI": {
                "rainfall_mm_hr": 48.0,
                "flood_depth_cm": 108.0,
                "flood_depth_prev_cm": 81.0,
                "population_exposure_pct": 54.0,
                "active_incidents": 29,
                "incident_growth_rate": 0.33,
                "hospital_capacity_remaining_pct": 38.0,
                "shelter_capacity_remaining_pct": 32.0,
                "drainage_stress_pct": 92.0,
            },
            "CHN-ADY": {
                "rainfall_mm_hr": 45.0,
                "flood_depth_cm": 86.0,
                "flood_depth_prev_cm": 63.0,
                "population_exposure_pct": 39.0,
                "active_incidents": 20,
                "incident_growth_rate": 0.23,
                "hospital_capacity_remaining_pct": 49.0,
                "shelter_capacity_remaining_pct": 44.0,
                "drainage_stress_pct": 84.0,
            },
            "CHN-TNAG": {
                "rainfall_mm_hr": 51.0,
                "flood_depth_cm": 96.0,
                "flood_depth_prev_cm": 70.0,
                "population_exposure_pct": 47.0,
                "active_incidents": 27,
                "incident_growth_rate": 0.31,
                "hospital_capacity_remaining_pct": 44.0,
                "shelter_capacity_remaining_pct": 40.0,
                "drainage_stress_pct": 91.0,
            },
            "CHN-GUIN": {
                "rainfall_mm_hr": 41.0,
                "flood_depth_cm": 52.0,
                "flood_depth_prev_cm": 36.0,
                "population_exposure_pct": 23.0,
                "active_incidents": 12,
                "incident_growth_rate": 0.14,
                "hospital_capacity_remaining_pct": 68.0,
                "shelter_capacity_remaining_pct": 66.0,
                "drainage_stress_pct": 69.0,
            },
            "CHN-MYL": {
                "rainfall_mm_hr": 46.0,
                "flood_depth_cm": 79.0,
                "flood_depth_prev_cm": 56.0,
                "population_exposure_pct": 38.0,
                "active_incidents": 21,
                "incident_growth_rate": 0.24,
                "hospital_capacity_remaining_pct": 51.0,
                "shelter_capacity_remaining_pct": 47.0,
                "drainage_stress_pct": 83.0,
            },
        },
    },
    "CHN_CUSTOM_PILOT": {
        "scenario_id": "CHN_CUSTOM_PILOT",
        "name": "Controlled Stress-Test (Custom Monsoon & Reservoir Release)",
        "event_date": "Controlled Experiment",
        "source_reference": "CrisisGrid Chennai Controlled Evaluation Harness",
        "description": (
            "Parameterized stress-test scenario allowing operators to vary rainfall "
            "intensity, Chembarambakkam discharge, and bridge/subway closures."
        ),
        "rainfall_mm_24h": 240.0,
        "chembarambakkam_release_cusecs": 12000.0,
        "adyar_river_stage_pct": 75.0,
        "default_closed_roads": ["CHN_SUB_VELACHERY_MRTS"],
        "zone_conditions": {
            z: {
                "rainfall_mm_hr": 36.0,
                "flood_depth_cm": 62.0 if z in ("CHN-VEL", "CHN-SAI") else 40.0,
                "flood_depth_prev_cm": 44.0 if z in ("CHN-VEL", "CHN-SAI") else 28.0,
                "population_exposure_pct": 38.0 if z in ("CHN-VEL", "CHN-SAI") else 24.0,
                "active_incidents": 18 if z in ("CHN-VEL", "CHN-SAI") else 10,
                "incident_growth_rate": 0.22 if z in ("CHN-VEL", "CHN-SAI") else 0.12,
                "hospital_capacity_remaining_pct": 55.0,
                "shelter_capacity_remaining_pct": 50.0,
                "drainage_stress_pct": 75.0,
            }
            for z in CHENNAI_ZONE_IDS
        },
    },
}


def build_chennai_scenario_state(
    scenario_id: str,
    rainfall_scale: float = 1.0,
) -> Dict[str, Any]:
    """Return a mutable scenario state scaled by optional rainfall_scale."""
    if scenario_id not in CHENNAI_SCENARIOS:
        raise KeyError(f"Unknown Chennai scenario_id: '{scenario_id}'")

    base = deepcopy(CHENNAI_SCENARIOS[scenario_id])
    scale = max(0.3, min(2.0, float(rainfall_scale)))

    if abs(scale - 1.0) > 1e-6:
        base["rainfall_mm_24h"] = round(base["rainfall_mm_24h"] * scale, 1)
        base["adyar_river_stage_pct"] = round(min(100.0, base["adyar_river_stage_pct"] * scale), 1)
        for zid, cond in base["zone_conditions"].items():
            cond["rainfall_mm_hr"] = round(cond["rainfall_mm_hr"] * scale, 1)
            cond["flood_depth_cm"] = round(min(220.0, cond["flood_depth_cm"] * scale), 1)
            cond["population_exposure_pct"] = round(
                min(95.0, cond["population_exposure_pct"] * (0.5 + 0.5 * scale)), 1
            )
            cond["active_incidents"] = int(max(1, round(cond["active_incidents"] * scale)))
            cond["drainage_stress_pct"] = round(
                min(100.0, cond["drainage_stress_pct"] * (0.6 + 0.4 * scale)), 1
            )

    # Attach zone static metadata for convenience
    for zid in CHENNAI_ZONE_IDS:
        base["zone_conditions"][zid]["zone_meta"] = CHENNAI_ZONES[zid]

    return base
