"""Scenario configuration registry and parameter-sweep builder for CrisisGrid Phase 3."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any, Dict, List

from pydantic import BaseModel, Field

from backend.ml.config import PROJECT_ROOT
from backend.ml.simulator import ScenarioConfig

SCENARIOS_CONFIG_DIR = PROJECT_ROOT / "config" / "scenarios"


class ExperimentScenarioDefinition(BaseModel):
    """Validated external scenario configuration schema."""

    scenario_id: str
    scenario_name: str
    scenario_description: str
    scenario_category: str
    initial_conditions: Dict[str, float]
    environmental_parameters: Dict[str, float]
    infrastructure_conditions: Dict[str, float]
    population_conditions: Dict[str, float]
    resource_conditions: Dict[str, float]
    simulation_duration: int = Field(ge=10, le=500)  # minutes
    simulation_step_interval: int = Field(default=5, ge=1, le=30)  # minutes
    random_seed: int = 42
    experiment_version: str = "1.0.0"

    def to_simulator_config(self) -> ScenarioConfig:
        total_steps = max(6, self.simulation_duration // self.simulation_step_interval)
        return ScenarioConfig(
            scenario_id=self.scenario_id,
            scenario_category=self.scenario_category,
            rainfall_peak_mm_hr=float(self.environmental_parameters["rainfall_peak_mm_hr"]),
            rainfall_duration_steps=int(self.environmental_parameters["rainfall_duration_steps"]),
            initial_reservoir_pct=float(self.initial_conditions["initial_reservoir_pct"]),
            dam_release_cusecs=float(self.environmental_parameters["dam_release_cusecs"]),
            initial_soil_saturation_pct=float(self.initial_conditions["initial_soil_saturation_pct"]),
            drainage_blockage_pct=float(self.infrastructure_conditions["drainage_blockage_pct"]),
            hospital_disruption_factor=float(self.infrastructure_conditions.get("hospital_disruption_factor", 0.0)),
            population_exposure_multiplier=float(self.population_conditions.get("exposure_multiplier", 1.0)),
            road_closure_threshold_cm=float(self.infrastructure_conditions.get("road_closure_threshold_cm", 110.0)),
            total_steps=total_steps,
            seed=self.random_seed,
        )


DEFAULT_SCENARIO_MATRIX: List[Dict[str, Any]] = [
    {
        "scenario_id": "E1",
        "scenario_name": "E1 — Flash Flood",
        "scenario_description": "High rainfall intensity, short-duration intense precipitation, rapid flood-depth escalation.",
        "scenario_category": "flash_flood",
        "initial_conditions": {"initial_reservoir_pct": 80.0, "initial_soil_saturation_pct": 68.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 185.0, "rainfall_duration_steps": 10, "dam_release_cusecs": 24000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 25.0, "hospital_disruption_factor": 0.1, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.0},
        "resource_conditions": {"inventory_scale_factor": 1.0, "demand_multiplier": 1.0},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 401,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E2",
        "scenario_name": "E2 — Reservoir-Induced Flood",
        "scenario_description": "Elevated initial reservoir level, heavy dam spillway release, downstream river propagation.",
        "scenario_category": "reservoir_release",
        "initial_conditions": {"initial_reservoir_pct": 98.0, "initial_soil_saturation_pct": 72.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 75.0, "rainfall_duration_steps": 16, "dam_release_cusecs": 78000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 20.0, "hospital_disruption_factor": 0.15, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.0},
        "resource_conditions": {"inventory_scale_factor": 1.0, "demand_multiplier": 1.0},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 402,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E3",
        "scenario_name": "E3 — Compound Urban Flood",
        "scenario_description": "Heavy rainfall combined with high soil saturation and urban drainage blockage.",
        "scenario_category": "compound_flooding",
        "initial_conditions": {"initial_reservoir_pct": 92.0, "initial_soil_saturation_pct": 88.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 170.0, "rainfall_duration_steps": 18, "dam_release_cusecs": 58000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 70.0, "hospital_disruption_factor": 0.25, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.05},
        "resource_conditions": {"inventory_scale_factor": 1.0, "demand_multiplier": 1.0},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 403,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E4",
        "scenario_name": "E4 — Road Network Failure (NH-27 Closure)",
        "scenario_description": "Escalating flood triggers NH-27 closure at 110 cm, forcing Ring Road East rerouting.",
        "scenario_category": "infrastructure_disruption",
        "initial_conditions": {"initial_reservoir_pct": 91.0, "initial_soil_saturation_pct": 80.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 160.0, "rainfall_duration_steps": 16, "dam_release_cusecs": 55000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 55.0, "hospital_disruption_factor": 0.2, "road_closure_threshold_cm": 110.0, "nh27_force_depth_cm": 115.0},
        "population_conditions": {"exposure_multiplier": 1.0},
        "resource_conditions": {"inventory_scale_factor": 1.0, "demand_multiplier": 1.0},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 404,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E5",
        "scenario_name": "E5 — Hospital Disruption",
        "scenario_description": "Flood-affected hospitals with degraded capacity and surging medical dispatch demand.",
        "scenario_category": "infrastructure_disruption",
        "initial_conditions": {"initial_reservoir_pct": 88.0, "initial_soil_saturation_pct": 74.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 135.0, "rainfall_duration_steps": 16, "dam_release_cusecs": 45000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 45.0, "hospital_disruption_factor": 0.78, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.05},
        "resource_conditions": {"inventory_scale_factor": 1.0, "demand_multiplier": 1.15},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 405,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E6",
        "scenario_name": "E6 — Resource Shortage",
        "scenario_description": "Increased rescue/relief demand paired with 50% reduced warehouse inventories.",
        "scenario_category": "compound_flooding",
        "initial_conditions": {"initial_reservoir_pct": 90.0, "initial_soil_saturation_pct": 76.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 145.0, "rainfall_duration_steps": 16, "dam_release_cusecs": 48000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 50.0, "hospital_disruption_factor": 0.3, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.15},
        "resource_conditions": {"inventory_scale_factor": 0.50, "demand_multiplier": 1.25},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 406,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E7",
        "scenario_name": "E7 — Urban Drainage Failure",
        "scenario_description": "Severe 88% urban drainage blockage causing rapid surface ponding under moderate-heavy rain.",
        "scenario_category": "urban_drainage_failure",
        "initial_conditions": {"initial_reservoir_pct": 84.0, "initial_soil_saturation_pct": 82.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 130.0, "rainfall_duration_steps": 18, "dam_release_cusecs": 32000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 88.0, "hospital_disruption_factor": 0.2, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.0},
        "resource_conditions": {"inventory_scale_factor": 1.0, "demand_multiplier": 1.0},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 407,
        "experiment_version": "1.0.0",
    },
    {
        "scenario_id": "E8",
        "scenario_name": "E8 — High Population Exposure",
        "scenario_description": "Elevated population exposure and evacuation demand straining shelter and relief capacities.",
        "scenario_category": "compound_flooding",
        "initial_conditions": {"initial_reservoir_pct": 89.0, "initial_soil_saturation_pct": 78.0},
        "environmental_parameters": {"rainfall_peak_mm_hr": 150.0, "rainfall_duration_steps": 16, "dam_release_cusecs": 46000.0},
        "infrastructure_conditions": {"drainage_blockage_pct": 45.0, "hospital_disruption_factor": 0.35, "road_closure_threshold_cm": 110.0},
        "population_conditions": {"exposure_multiplier": 1.28},
        "resource_conditions": {"inventory_scale_factor": 0.85, "demand_multiplier": 1.20},
        "simulation_duration": 120,
        "simulation_step_interval": 5,
        "random_seed": 408,
        "experiment_version": "1.0.0",
    },
]


def ensure_default_scenario_files(config_dir: Path = SCENARIOS_CONFIG_DIR) -> List[Path]:
    """Write E1..E8 scenario JSON files to config/scenarios/ if not already present."""
    config_dir.mkdir(parents=True, exist_ok=True)
    paths: List[Path] = []
    for item in DEFAULT_SCENARIO_MATRIX:
        p = config_dir / f"{item['scenario_id']}.json"
        if not p.exists():
            p.write_text(json.dumps(item, indent=2), encoding="utf-8")
        paths.append(p)
    return paths


def load_scenario_registry(config_dir: Path = SCENARIOS_CONFIG_DIR) -> Dict[str, ExperimentScenarioDefinition]:
    """Load and validate all scenario configs from config/scenarios/."""
    ensure_default_scenario_files(config_dir)
    registry: Dict[str, ExperimentScenarioDefinition] = {}
    for p in sorted(config_dir.glob("*.json")):
        raw = json.loads(p.read_text(encoding="utf-8"))
        defn = ExperimentScenarioDefinition(**raw)
        registry[defn.scenario_id] = defn
    return registry


def build_parameter_sweep(
    base_scenario: ExperimentScenarioDefinition,
    parameter_path: str,
    values: List[float],
    seed_offset: int = 1000,
) -> List[ExperimentScenarioDefinition]:
    """Create a sequence of isolated scenario configs varying a single parameter."""
    variants: List[ExperimentScenarioDefinition] = []
    section, key = parameter_path.split(".", 1)
    for idx, val in enumerate(values, start=1):
        raw = base_scenario.model_dump()
        raw_copy = copy.deepcopy(raw)
        raw_copy[section][key] = float(val)
        raw_copy["scenario_id"] = f"{base_scenario.scenario_id}_sweep_{key}_{idx}"
        raw_copy["scenario_name"] = f"{base_scenario.scenario_name} ({key}={val})"
        raw_copy["random_seed"] = base_scenario.random_seed + seed_offset + idx
        variants.append(ExperimentScenarioDefinition(**raw_copy))
    return variants
