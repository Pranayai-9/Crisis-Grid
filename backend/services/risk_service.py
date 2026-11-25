"""Risk intelligence service connecting Phase 1 ML inference to live simulation sessions."""

from __future__ import annotations

from typing import Any, Dict, Optional

from backend.core.state_manager import STATE_MANAGER
from backend.ml.inference import predict_zone_risk


def predict_for_session(
    simulation_id: Optional[str] = None,
    explicit_state: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Run Phase 1 predict_zone_risk on explicit state or active simulation snapshot."""
    if explicit_state is not None:
        return predict_zone_risk(explicit_state)

    session = STATE_MANAGER.get_session(simulation_id)
    if (
        session.latest_risk_output is not None
        and session.latest_risk_output.get("state_version") == session.state_version
    ):
        return session.latest_risk_output

    sim_state = session.simulator.get_state()
    result = predict_zone_risk(
        sim_state,
        previous_scores=session.previous_risk_scores,
    )
    result["simulation_id"] = session.simulation_id
    result["state_version"] = session.state_version

    session.previous_risk_scores = {
        z["zone_id"]: float(z["current_risk_score"]) for z in result["zones"]
    }
    session.latest_risk_output = result
    return result


def get_latest_rankings(simulation_id: Optional[str] = None) -> Dict[str, Any]:
    """Ensure predictions match the latest simulation snapshot (never return stale predictions)."""
    return predict_for_session(simulation_id=simulation_id)
