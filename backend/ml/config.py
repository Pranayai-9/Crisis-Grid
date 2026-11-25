"""Configuration for the CrisisGrid Predictive Risk Priority Engine (Phase 1)."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Tuple

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_ML_DIR = PROJECT_ROOT / "data" / "ml"
MODELS_DIR = PROJECT_ROOT / "models"
REPORTS_DIR = PROJECT_ROOT / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"

MODEL_ARTIFACT_PATH = MODELS_DIR / "risk_priority_model.joblib"
FEATURE_SCHEMA_PATH = MODELS_DIR / "feature_schema.json"
MODEL_METADATA_PATH = MODELS_DIR / "model_metadata.json"
PREPROCESSING_CONFIG_PATH = MODELS_DIR / "preprocessing_config.json"

FORECAST_HORIZON_MINUTES = 30
SIMULATION_STEP_MINUTES = 5
FORECAST_HORIZON_STEPS = FORECAST_HORIZON_MINUTES // SIMULATION_STEP_MINUTES  # 6 steps

CANONICAL_ZONES: Tuple[str, ...] = ("Z1", "Z2", "Z3", "Z4", "Z5")

ZONE_ID_TO_CANONICAL: Dict[str, str] = {
    "zone-a": "Z1",
    "zone-h": "Z2",
    "zone-b": "Z3",
    "zone-c": "Z4",
    "zone-e": "Z5",
    "Z1": "Z1",
    "Z2": "Z2",
    "Z3": "Z3",
    "Z4": "Z4",
    "Z5": "Z5",
}

CANONICAL_TO_FRONTEND_ID: Dict[str, str] = {
    "Z1": "zone-a",
    "Z2": "zone-h",
    "Z3": "zone-b",
    "Z4": "zone-c",
    "Z5": "zone-e",
}

# Static Varuna District zone parameters grounded in crisisgrid_varuna_dataset/data/zones.csv
VARUNA_ZONE_METADATA: Dict[str, Dict[str, float | str]] = {
    "Z1": {
        "name": "Mountain – Reservoir (Non-Urban)",
        "frontend_id": "zone-a",
        "total_population": 48200.0,
        "elevation_m": 780.0,
        "zone_area_km2": 530.5,
        "population_density": 90.9,
        "vulnerability_index": 0.52,
        "drainage_capacity_mm_hr": 40.0,
        "impervious_surface_pct": 18.0,
        "total_hospitals": 1.0,
        "total_shelter_capacity": 1200.0,
    },
    "Z2": {
        "name": "Upper River – Agricultural",
        "frontend_id": "zone-h",
        "total_population": 312400.0,
        "elevation_m": 245.0,
        "zone_area_km2": 725.1,
        "population_density": 430.8,
        "vulnerability_index": 0.63,
        "drainage_capacity_mm_hr": 30.0,
        "impervious_surface_pct": 25.0,
        "total_hospitals": 1.0,
        "total_shelter_capacity": 3600.0,
    },
    "Z3": {
        "name": "West Urban (Greenfield Industrial)",
        "frontend_id": "zone-b",
        "total_population": 618800.0,
        "elevation_m": 214.0,
        "zone_area_km2": 267.9,
        "population_density": 2309.8,
        "vulnerability_index": 0.58,
        "drainage_capacity_mm_hr": 38.0,
        "impervious_surface_pct": 68.0,
        "total_hospitals": 1.0,
        "total_shelter_capacity": 4200.0,
    },
    "Z4": {
        "name": "Central Urban (Varunapur Core)",
        "frontend_id": "zone-c",
        "total_population": 1452300.0,
        "elevation_m": 121.0,
        "zone_area_km2": 427.5,
        "population_density": 3397.2,
        "vulnerability_index": 0.74,
        "drainage_capacity_mm_hr": 45.0,
        "impervious_surface_pct": 82.0,
        "total_hospitals": 2.0,
        "total_shelter_capacity": 7500.0,
    },
    "Z5": {
        "name": "East – Coastal Urban",
        "frontend_id": "zone-e",
        "total_population": 981500.0,
        "elevation_m": 12.0,
        "zone_area_km2": 508.7,
        "population_density": 1929.4,
        "vulnerability_index": 0.91,
        "drainage_capacity_mm_hr": 25.0,
        "impervious_surface_pct": 62.0,
        "total_hospitals": 2.0,
        "total_shelter_capacity": 5800.0,
    },
}


@dataclass(frozen=True)
class TargetIndexConfig:
    """Configurable normalization constants and weights for Y_i(t+30) Future Impact Index (0..100)."""

    max_flood_depth_cm: float = 200.0
    max_exposure_pct: float = 100.0
    max_infra_disruption_pct: float = 100.0
    max_evacuation_demand_pct: float = 100.0
    max_capacity_deficit_pct: float = 100.0

    weight_flood_depth: float = 0.30
    weight_population_exposure: float = 0.25
    weight_infrastructure_disruption: float = 0.20
    weight_evacuation_demand: float = 0.15
    weight_capacity_deficit: float = 0.10


@dataclass(frozen=True)
class HybridRiskConfig:
    """Layer 2 Hybrid Decision Layer weights and classification thresholds (0..100 scale)."""

    alpha_predicted_future_impact: float = 0.50
    beta_current_vulnerability: float = 0.25
    gamma_critical_infra_stress: float = 0.25

    thresholds: List[Tuple[float, str]] = field(
        default_factory=lambda: [
            (20.0, "Low"),
            (40.0, "Moderate"),
            (60.0, "High"),
            (80.0, "Very High"),
            (100.0, "Critical"),
        ]
    )


DEFAULT_TARGET_CONFIG = TargetIndexConfig()
DEFAULT_HYBRID_RISK_CONFIG = HybridRiskConfig()
