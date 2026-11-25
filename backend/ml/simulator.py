"""Varuna District 5-zone disaster trajectory simulator for Phase 1 dataset generation and live simulation."""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd

from backend.ml.config import (
    CANONICAL_ZONES,
    DATA_ML_DIR,
    FORECAST_HORIZON_STEPS,
    SIMULATION_STEP_MINUTES,
    VARUNA_ZONE_METADATA,
)
from backend.ml.features import extract_zone_feature_vector
from backend.ml.target import compute_impact_index


@dataclass
class ScenarioConfig:
    """Configurable parameters for a Varuna simulation trajectory."""

    scenario_id: str
    scenario_category: str
    rainfall_peak_mm_hr: float
    rainfall_duration_steps: int
    initial_reservoir_pct: float
    dam_release_cusecs: float
    initial_soil_saturation_pct: float
    drainage_blockage_pct: float
    hospital_disruption_factor: float = 0.0  # 0..1
    population_exposure_multiplier: float = 1.0
    road_closure_threshold_cm: float = 110.0
    total_steps: int = 30
    seed: int = 42


def _clamp(val: float, low: float, high: float) -> float:
    return max(low, min(high, val))


class VarunaDistrictSimulator:
    """
    Deterministic, physically-grounded 5-zone Varuna District simulator.

    Simulates hydrological progression (rainfall -> runoff -> river/reservoir
    routing -> urban drainage -> flood depth) and cascading impacts on roads,
    hospitals, shelters, and population exposure at 5-minute intervals.
    """

    def __init__(self, config: ScenarioConfig) -> None:
        self.config = config
        self.rng = np.random.default_rng(config.seed)
        self.step = 0
        self._init_state()

    def _init_state(self) -> None:
        self.step = 0
        cfg = self.config
        self.reservoir_pct = float(cfg.initial_reservoir_pct)
        self.accumulated_rain: Dict[str, float] = {z: 0.0 for z in CANONICAL_ZONES}
        self.prev_rain: Dict[str, float] = {z: 0.0 for z in CANONICAL_ZONES}
        self.flood_depth_cm: Dict[str, float] = {
            "Z1": 8.0,
            "Z2": 14.0,
            "Z3": 16.0,
            "Z4": 18.0,
            "Z5": 22.0,
        }
        self.prev_flood_depth_cm: Dict[str, float] = dict(self.flood_depth_cm)
        self.soil_sat: Dict[str, float] = {
            z: _clamp(cfg.initial_soil_saturation_pct + float(self.rng.normal(0.0, 2.0)), 10.0, 98.0)
            for z in CANONICAL_ZONES
        }
        # Spatial rainfall multipliers per zone (orographic / coastal)
        self._zone_rain_bias: Dict[str, float] = {
            "Z1": 1.15,
            "Z2": 1.00,
            "Z3": 0.95,
            "Z4": 1.05,
            "Z5": 0.90,
        }
        # Upstream-to-downstream flow coupling weights
        self._upstream_inflow: Dict[str, float] = {z: 0.0 for z in CANONICAL_ZONES}
        self.zone_states: Dict[str, Dict[str, Any]] = {}
        self._compute_zone_snapshots(initial=True)

    def _rainfall_at_step(self, step: int, zone_id: str) -> float:
        cfg = self.config
        dur = max(4, cfg.rainfall_duration_steps)
        if step == 0:
            base = cfg.rainfall_peak_mm_hr * 0.20
        elif step <= dur:
            # Smooth bell-like storm profile peaking around 45% of duration
            phase = step / dur
            envelope = math.sin(math.pi * (phase ** 0.85))
            base = cfg.rainfall_peak_mm_hr * (0.20 + 0.80 * max(0.0, envelope))
        else:
            # Exponential tail recession after storm duration
            decay = math.exp(-0.25 * (step - dur))
            base = cfg.rainfall_peak_mm_hr * 0.20 * decay

        jitter = float(self.rng.normal(1.0, 0.03))
        return _clamp(base * self._zone_rain_bias[zone_id] * jitter, 0.0, 380.0)

    def _compute_zone_snapshots(self, initial: bool = False) -> None:
        cfg = self.config
        dt_hr = SIMULATION_STEP_MINUTES / 60.0  # 1/12 hr

        # Update reservoir level from mountain Z1 rainfall & spillway release
        if not initial:
            inflow_cusecs = 12000.0 + (self.prev_rain["Z1"] / 200.0) * 65000.0
            net_cusecs = inflow_cusecs - cfg.dam_release_cusecs
            self.reservoir_pct = _clamp(self.reservoir_pct + (net_cusecs / 45000.0) * 1.4, 20.0, 125.0)

        dam_release = cfg.dam_release_cusecs if self.reservoir_pct > 55.0 else cfg.dam_release_cusecs * 0.35
        if self.reservoir_pct > 100.0:
            # Emergency overtopping spill
            dam_release = min(140000.0, dam_release * (1.0 + (self.reservoir_pct - 100.0) / 25.0))

        # Hydrological update per zone
        new_depths: Dict[str, float] = {}
        rain_now: Dict[str, float] = {}
        runoff_now: Dict[str, float] = {}

        for z in CANONICAL_ZONES:
            meta = VARUNA_ZONE_METADATA[z]
            r = self._rainfall_at_step(self.step, z)
            rain_now[z] = r
            if not initial:
                self.accumulated_rain[z] += r * dt_hr

            # Soil saturation rises with rainfall
            if not initial:
                self.soil_sat[z] = _clamp(
                    self.soil_sat[z] + (r / 150.0) * 4.5 - 0.4,
                    15.0,
                    99.5,
                )

            impervious = float(meta["impervious_surface_pct"]) / 100.0
            sat_frac = self.soil_sat[z] / 100.0
            infiltration_capacity = (1.0 - impervious) * (1.0 - sat_frac) * 35.0
            effective_runoff = max(0.0, r - infiltration_capacity)
            runoff_now[z] = effective_runoff

            # Drainage throughput degraded by blockage
            design_drain = float(meta["drainage_capacity_mm_hr"])
            effective_drain = design_drain * (1.0 - _clamp(cfg.drainage_blockage_pct, 0.0, 98.0) / 100.0)

            # Upstream river/dam contribution
            if z == "Z1":
                upstream_cm = 0.0
            elif z == "Z2":
                upstream_cm = (dam_release / 60000.0) * 8.5 + (self.flood_depth_cm["Z1"] * 0.08)
            elif z == "Z3":
                upstream_cm = (self.flood_depth_cm["Z1"] * 0.04)
            elif z == "Z4":
                upstream_cm = (dam_release / 60000.0) * 6.5 + (self.flood_depth_cm["Z2"] * 0.14) + (self.flood_depth_cm["Z3"] * 0.08)
            else:  # Z5 coastal estuary receives Z4 + tidal backwater
                upstream_cm = (dam_release / 60000.0) * 5.0 + (self.flood_depth_cm["Z4"] * 0.16) + 2.2

            if initial:
                new_depths[z] = self.flood_depth_cm[z]
            else:
                # Net water depth change in cm over 5-min step
                net_mm_hr = effective_runoff - effective_drain
                rain_accum_cm = (net_mm_hr * dt_hr) * 0.65  # ponding amplification in low-lying basins
                elev_factor = 1.15 if float(meta["elevation_m"]) < 150.0 else 0.85
                recession_cm = 0.03 * self.flood_depth_cm[z] if net_mm_hr < 0 else 0.0
                delta_cm = (rain_accum_cm * elev_factor) + upstream_cm * 0.35 - recession_cm
                new_depths[z] = _clamp(self.flood_depth_cm[z] + delta_cm, 0.0, 420.0)

        for z in CANONICAL_ZONES:
            self.prev_flood_depth_cm[z] = self.flood_depth_cm[z]
            self.flood_depth_cm[z] = new_depths[z]

        # Build full zone state dicts at time t
        for z in CANONICAL_ZONES:
            meta = VARUNA_ZONE_METADATA[z]
            depth_cm = self.flood_depth_cm[z]
            depth_change_cm = depth_cm - self.prev_flood_depth_cm[z]
            r = rain_now[z]
            rain_growth = ((r - self.prev_rain[z]) / max(10.0, self.prev_rain[z])) * 100.0 if self.step > 0 else 0.0
            self.prev_rain[z] = r

            river_stage_m = _clamp(1.6 + (dam_release / 85000.0) * 3.8 + (depth_cm / 150.0) * 2.2, 0.5, 12.0)

            # Road accessibility degrades with flood depth; NH-27 / SH-27 closes at threshold (110 cm)
            road_access = _clamp(100.0 - (depth_cm / cfg.road_closure_threshold_cm) * 65.0, 5.0, 100.0)
            blocked_roads = int(max(0, min(12, math.floor((depth_cm / cfg.road_closure_threshold_cm) * 4.5))))
            if depth_cm >= cfg.road_closure_threshold_cm:
                road_access = min(road_access, 32.0)
                blocked_roads = max(blocked_roads, 3)

            # Population exposure & evacuation demand
            total_pop = float(meta["total_population"])
            vuln = float(meta["vulnerability_index"])
            raw_exp_pct = (
                (depth_cm / 160.0) * 58.0
                + (r / 200.0) * 18.0
                + vuln * 16.0
            ) * cfg.population_exposure_multiplier
            exposure_pct = _clamp(raw_exp_pct, 2.0, 96.0)
            evac_demand = round(total_pop * (exposure_pct / 100.0) * (0.22 + 0.15 * vuln), 1)

            # Hospital & shelter capacity remaining
            hosp_stress = _clamp(
                28.0 + (exposure_pct * 0.52) + (cfg.hospital_disruption_factor * 38.0) + (depth_cm / 180.0) * 20.0,
                5.0,
                99.0,
            )
            hosp_rem = _clamp(100.0 - hosp_stress, 1.0, 95.0)
            shelter_occ = _clamp(25.0 + (evac_demand / max(1.0, float(meta["total_shelter_capacity"]))) * 55.0, 5.0, 99.0)
            shelter_rem = _clamp(100.0 - shelter_occ, 1.0, 95.0)

            affected_facilities = int(
                (1 if hosp_rem < 35.0 else 0)
                + (1 if shelter_rem < 25.0 else 0)
                + (1 if depth_cm >= cfg.road_closure_threshold_cm else 0)
            )
            incident_growth = _clamp(
                (depth_change_cm * 2.2) + (r / 150.0) * 22.0 + (cfg.hospital_disruption_factor * 15.0),
                -30.0,
                180.0,
            )
            resp_stress = _clamp(0.45 * hosp_stress + 0.35 * shelter_occ + 0.20 * (100.0 - road_access), 5.0, 99.0)

            self.zone_states[z] = {
                "zone_id": z,
                "frontend_id": str(meta["frontend_id"]),
                "zone_name": str(meta["name"]),
                "simulation_step": self.step,
                "simulation_time_min": self.step * SIMULATION_STEP_MINUTES,
                "hydrological_state": {
                    "rainfall_intensity_mm_hr": round(r, 3),
                    "accumulated_rainfall_mm": round(self.accumulated_rain[z], 3),
                    "flood_depth_cm": round(depth_cm, 3),
                    "flood_depth_change_cm": round(depth_change_cm, 3),
                    "river_water_level_m": round(river_stage_m, 3),
                    "reservoir_level_pct": round(self.reservoir_pct, 3),
                    "reservoir_release_cusecs": round(dam_release, 2),
                    "soil_saturation_pct": round(self.soil_sat[z], 3),
                    "drainage_blockage_pct": round(cfg.drainage_blockage_pct, 3),
                    "surface_runoff_rate_mm_hr": round(runoff_now[z], 3),
                    "rainfall_growth_rate_pct": round(rain_growth, 3),
                },
                "environmental_state": {
                    "elevation_m": float(meta["elevation_m"]),
                    "impervious_surface_pct": float(meta["impervious_surface_pct"]),
                    "drainage_capacity_mm_hr": float(meta["drainage_capacity_mm_hr"]),
                    "zone_area_km2": float(meta["zone_area_km2"]),
                },
                "population_state": {
                    "total_population": total_pop,
                    "population_density_km2": float(meta["population_density"]),
                    "population_exposure_pct": round(exposure_pct, 3),
                    "vulnerable_population_pct": round(vuln * 100.0, 3),
                    "estimated_evacuation_demand": evac_demand,
                    "incident_growth_rate_pct": round(incident_growth, 3),
                },
                "infrastructure_state": {
                    "hospital_capacity_remaining_pct": round(hosp_rem, 3),
                    "shelter_capacity_remaining_pct": round(shelter_rem, 3),
                    "road_accessibility_pct": round(road_access, 3),
                    "blocked_road_count": float(blocked_roads),
                    "affected_critical_facilities": float(affected_facilities),
                    "emergency_response_capacity_stress_pct": round(resp_stress, 3),
                },
            }

    def step_forward(self) -> Dict[str, Any]:
        """Advance simulation by one 5-minute interval and return current state snapshot."""
        self.step += 1
        self._compute_zone_snapshots(initial=False)
        return self.get_state()

    def get_state(self) -> Dict[str, Any]:
        """Return canonical simulation state dictionary at current step."""
        return {
            "scenario_id": self.config.scenario_id,
            "simulation_step": self.step,
            "simulation_time_min": self.step * SIMULATION_STEP_MINUTES,
            "zones": [self.zone_states[z] for z in CANONICAL_ZONES],
        }


def build_scenario_catalog(seed_base: int = 100) -> List[Tuple[str, ScenarioConfig]]:
    """
    Create diverse Varuna disaster configurations across 6 disaster categories,
    split cleanly by scenario_run_id into train / val / test.
    """
    specs: List[Tuple[str, ScenarioConfig]] = []
    categories = [
        ("flash_flood", 145.0, 10, 82.0, 22000.0, 65.0, 20.0, 0.1, 1.0),
        ("reservoir_release", 65.0, 18, 96.0, 68000.0, 72.0, 25.0, 0.1, 1.0),
        ("urban_drainage_failure", 120.0, 16, 86.0, 28000.0, 78.0, 75.0, 0.2, 1.05),
        ("compound_flooding", 185.0, 18, 98.0, 76000.0, 85.0, 65.0, 0.35, 1.15),
        ("infrastructure_disruption", 110.0, 16, 90.0, 42000.0, 70.0, 50.0, 0.70, 1.0),
        ("moderate_monsoon", 50.0, 20, 74.0, 18000.0, 55.0, 15.0, 0.0, 0.90),
    ]

    run_idx = 0
    # 18 training runs, 6 validation runs, 6 unseen test runs (30 independent simulation trajectories)
    for split, repeats in (("train", 3), ("val", 1), ("test", 1)):
        for cat, rain, dur, res_pct, dam, sat, drain_blk, hosp_dis, pop_mult in categories:
            for r in range(repeats):
                run_idx += 1
                rng = np.random.default_rng(seed_base + run_idx * 17)
                cfg = ScenarioConfig(
                    scenario_id=f"{split}_{cat}_{r+1:02d}",
                    scenario_category=cat,
                    rainfall_peak_mm_hr=float(np.clip(rain * rng.uniform(0.85, 1.18), 25.0, 260.0)),
                    rainfall_duration_steps=int(max(6, dur + rng.integers(-3, 4))),
                    initial_reservoir_pct=float(np.clip(res_pct + rng.uniform(-5.0, 5.0), 40.0, 108.0)),
                    dam_release_cusecs=float(np.clip(dam * rng.uniform(0.82, 1.18), 8000.0, 95000.0)),
                    initial_soil_saturation_pct=float(np.clip(sat + rng.uniform(-8.0, 8.0), 25.0, 95.0)),
                    drainage_blockage_pct=float(np.clip(drain_blk + rng.uniform(-10.0, 12.0), 0.0, 92.0)),
                    hospital_disruption_factor=float(np.clip(hosp_dis + rng.uniform(-0.05, 0.15), 0.0, 0.9)),
                    population_exposure_multiplier=float(np.clip(pop_mult * rng.uniform(0.92, 1.10), 0.75, 1.30)),
                    total_steps=30,
                    seed=seed_base + run_idx * 31,
                )
                specs.append((split, cfg))
    return specs


def simulate_trajectory_observations(
    cfg: ScenarioConfig,
    run_id: str,
) -> List[Dict[str, Any]]:
    """
    Execute a full Varuna simulation trajectory and pair X_i(t) with Y_i(t+30).
    """
    sim = VarunaDistrictSimulator(cfg)
    states: List[Dict[str, Any]] = [sim.get_state()]
    for _ in range(cfg.total_steps):
        states.append(sim.step_forward())

    rows: List[Dict[str, Any]] = []
    horizon = FORECAST_HORIZON_STEPS  # 6 steps = 30 min
    for t in range(0, len(states) - horizon):
        state_t = states[t]
        state_future = states[t + horizon]
        future_by_zone = {z["zone_id"]: z for z in state_future["zones"]}

        for z_t in state_t["zones"]:
            zid = z_t["zone_id"]
            feats = extract_zone_feature_vector(z_t)
            current_impact = compute_impact_index(z_t)
            target_future_impact = compute_impact_index(future_by_zone[zid])

            row: Dict[str, Any] = {
                "simulation_run_id": run_id,
                "scenario_id": cfg.scenario_id,
                "scenario_category": cfg.scenario_category,
                "simulation_seed": cfg.seed,
                "zone_id": zid,
                "simulation_timestamp": f"T+{t * SIMULATION_STEP_MINUTES:03d}m",
                **feats,
                "current_impact_index": current_impact,
                "target_future_impact": target_future_impact,
            }
            rows.append(row)
    return rows


def generate_training_datasets(
    output_dir: Path = DATA_ML_DIR,
    seed_base: int = 100,
) -> Dict[str, Path]:
    """Generate scenario-partitioned train, validation, and test CSV datasets."""
    output_dir.mkdir(parents=True, exist_ok=True)
    catalog = build_scenario_catalog(seed_base=seed_base)

    split_rows: Dict[str, List[Dict[str, Any]]] = {"train": [], "val": [], "test": []}
    for idx, (split, cfg) in enumerate(catalog, start=1):
        run_id = f"run_{idx:03d}_{cfg.scenario_id}"
        obs = simulate_trajectory_observations(cfg, run_id=run_id)
        split_rows[split].extend(obs)

    paths = {
        "train": output_dir / "risk_training_data.csv",
        "val": output_dir / "risk_validation_data.csv",
        "test": output_dir / "risk_test_data.csv",
    }
    for split, p in paths.items():
        df = pd.DataFrame(split_rows[split])
        df.to_csv(p, index=False)

    # Save scenario manifest for reproducibility
    manifest = [{"split": s, **asdict(c)} for s, c in catalog]
    (output_dir / "scenario_manifest.json").write_text(
        pd.Series(manifest).to_json(orient="values", indent=2),
        encoding="utf-8",
    )
    return paths
