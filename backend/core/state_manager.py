"""Isolated live simulation state manager for CrisisGrid Phase 4."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, Literal, Optional

from backend.ml.simulator import ScenarioConfig, VarunaDistrictSimulator
from backend.optimization.inventory import WarehouseInventoryManager

SimulationLifecycle = Literal["NOT_STARTED", "RUNNING", "PAUSED", "COMPLETED", "FAILED"]


@dataclass
class SimulationSession:
    """Isolated runtime session holding simulator, inventory, latest risk, and latest dispatch."""

    simulation_id: str
    scenario_id: str
    simulator: VarunaDistrictSimulator
    inventory_manager: WarehouseInventoryManager
    status: SimulationLifecycle = "RUNNING"
    created_at_utc: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at_utc: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    road_depth_overrides_cm: Dict[str, float] = field(default_factory=dict)
    previous_risk_scores: Dict[str, float] = field(default_factory=dict)
    latest_risk_output: Optional[Dict[str, Any]] = None
    latest_dispatch_output: Optional[Dict[str, Any]] = None
    state_version: int = 0


class SimulationStateManager:
    """Manages isolated simulation sessions without shared mutable global state."""

    def __init__(self) -> None:
        self._sessions: Dict[str, SimulationSession] = {}
        self._active_simulation_id: Optional[str] = None

    def create_session(
        self,
        scenario_id: str,
        sim_config: ScenarioConfig,
        inventory_scale: float = 1.0,
        road_depth_overrides_cm: Optional[Dict[str, float]] = None,
    ) -> SimulationSession:
        sim_id = f"sim_{scenario_id}_{uuid.uuid4().hex[:8]}"
        session = SimulationSession(
            simulation_id=sim_id,
            scenario_id=scenario_id,
            simulator=VarunaDistrictSimulator(sim_config),
            inventory_manager=WarehouseInventoryManager(scale_factor=inventory_scale),
            status="RUNNING",
            road_depth_overrides_cm=dict(road_depth_overrides_cm or {}),
        )
        self._sessions[sim_id] = session
        self._active_simulation_id = sim_id
        return session

    def get_session(self, simulation_id: Optional[str] = None) -> SimulationSession:
        target_id = simulation_id or self._active_simulation_id
        if not target_id or target_id not in self._sessions:
            raise KeyError(f"Simulation session '{target_id}' not found")
        return self._sessions[target_id]

    def has_active_session(self) -> bool:
        return self._active_simulation_id is not None and self._active_simulation_id in self._sessions

    def reset_session(self, simulation_id: Optional[str] = None) -> SimulationSession:
        session = self.get_session(simulation_id)
        session.simulator = VarunaDistrictSimulator(session.simulator.config)
        session.inventory_manager.reset()
        session.previous_risk_scores.clear()
        session.latest_risk_output = None
        session.latest_dispatch_output = None
        session.road_depth_overrides_cm.clear()
        session.status = "RUNNING"
        session.state_version += 1
        session.updated_at_utc = datetime.now(timezone.utc).isoformat()
        return session


STATE_MANAGER = SimulationStateManager()
