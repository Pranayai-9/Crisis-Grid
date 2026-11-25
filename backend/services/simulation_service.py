"""Simulation lifecycle service managing Varuna sessions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from backend.core.state_manager import STATE_MANAGER, SimulationSession
from backend.experiments.registry import load_scenario_registry
from backend.ml.simulator import ScenarioConfig
from backend.schemas.simulation_schema import SimulationStartRequest


def _build_state_payload(session: SimulationSession) -> Dict[str, Any]:
    raw = session.simulator.get_state()
    return {
        "simulation_id": session.simulation_id,
        "scenario_id": session.scenario_id,
        "simulation_step": raw["simulation_step"],
        "simulation_time_min": raw["simulation_time_min"],
        "simulation_status": session.status,
        "state_version": session.state_version,
        "zones": raw["zones"],
        "road_depth_overrides_cm": session.road_depth_overrides_cm,
    }


def start_simulation(req: SimulationStartRequest) -> Dict[str, Any]:
    registry = load_scenario_registry()
    if req.scenario_id in registry:
        sc = registry[req.scenario_id].model_copy(deep=True)
        if req.rainfall_peak_mm_hr is not None:
            sc.environmental_parameters["rainfall_peak_mm_hr"] = req.rainfall_peak_mm_hr
        if req.dam_release_cusecs is not None:
            sc.environmental_parameters["dam_release_cusecs"] = req.dam_release_cusecs
        if req.initial_reservoir_pct is not None:
            sc.initial_conditions["initial_reservoir_pct"] = req.initial_reservoir_pct
        if req.drainage_blockage_pct is not None:
            sc.infrastructure_conditions["drainage_blockage_pct"] = req.drainage_blockage_pct
        if req.initial_soil_saturation_pct is not None:
            sc.initial_conditions["initial_soil_saturation_pct"] = req.initial_soil_saturation_pct
        if req.random_seed is not None:
            sc.random_seed = req.random_seed
        sim_cfg = sc.to_simulator_config()
        inv_scale = req.inventory_scale_factor * float(
            sc.resource_conditions.get("inventory_scale_factor", 1.0)
        )
    else:
        sim_cfg = ScenarioConfig(
            scenario_id=req.scenario_id,
            scenario_category="custom",
            rainfall_peak_mm_hr=req.rainfall_peak_mm_hr or 140.0,
            rainfall_duration_steps=16,
            initial_reservoir_pct=req.initial_reservoir_pct or 88.0,
            dam_release_cusecs=req.dam_release_cusecs or 42000.0,
            initial_soil_saturation_pct=req.initial_soil_saturation_pct or 75.0,
            drainage_blockage_pct=req.drainage_blockage_pct or 45.0,
            seed=req.random_seed or 42,
        )
        inv_scale = req.inventory_scale_factor

    session = STATE_MANAGER.create_session(
        scenario_id=req.scenario_id,
        sim_config=sim_cfg,
        inventory_scale=inv_scale,
    )
    return _build_state_payload(session)


def step_simulation(
    simulation_id: Optional[str] = None,
    steps: int = 1,
    road_depth_overrides_cm: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    if session.status == "PAUSED":
        raise ValueError("Simulation is PAUSED; resume before stepping.")
    if road_depth_overrides_cm is not None:
        session.road_depth_overrides_cm.update(road_depth_overrides_cm)

    for _ in range(steps):
        session.simulator.step_forward()

    if session.simulator.step >= session.simulator.config.total_steps:
        session.status = "COMPLETED"
    else:
        session.status = "RUNNING"

    session.state_version += 1
    session.latest_risk_output = None
    session.latest_dispatch_output = None
    session.updated_at_utc = datetime.now(timezone.utc).isoformat()
    return _build_state_payload(session)


def pause_simulation(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    session.status = "PAUSED"
    session.updated_at_utc = datetime.now(timezone.utc).isoformat()
    return _build_state_payload(session)


def resume_simulation(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    session.status = "RUNNING"
    session.updated_at_utc = datetime.now(timezone.utc).isoformat()
    return _build_state_payload(session)


def reset_simulation(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.reset_session(simulation_id)
    return _build_state_payload(session)


def get_simulation_state(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    session = STATE_MANAGER.get_session(simulation_id)
    return _build_state_payload(session)
