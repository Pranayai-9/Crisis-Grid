"""FastAPI routes for Varuna Inventory, Tactical Zonal Maps, Optimization & HITL Brief Box."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Literal, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.models.inventory import load_varuna_inventory
from backend.engine.ml_predictor import VarunaMLPredictor
from backend.engine.allocator import compute_zone_urgency_score, optimize_sku_allocation
from backend.engine.backup_planner import BackupPlan, append_audit_log, generate_backup_plans

router = APIRouter(prefix="/api", tags=["Tactical Operations"])
_predictor = VarunaMLPredictor()
_pending_plans: Dict[str, BackupPlan] = {}


class AdversityRequest(BaseModel):
    rainfall_mm_hr: float = 85.0
    dam_release_pct: float = 55.0
    coastal_tide_m: float = 0.8
    blocked_bridges: List[str] = ["B2"]
    landslide_nh48: bool = False
    z4_signal_outage: bool = False


class AuthorizeRequest(BaseModel):
    action: Literal["approve", "modify", "reject"]
    operator_id: str = "EOC-CMD-01"
    notes: str = ""
    modified_quantity: Optional[int] = None


@router.get("/inventory")
def get_inventory() -> Dict[str, object]:
    snap = load_varuna_inventory()
    return snap.model_dump()


@router.post("/simulation/adversity")
def inject_adversity(req: AdversityRequest) -> Dict[str, object]:
    ml_sample = _predictor.predict_edge_inflation(
        req.rainfall_mm_hr, req.dam_release_pct, 0.42 if req.blocked_bridges else 0.18, 60.0
    )
    return {
        "status": "applied",
        "adversity": req.model_dump(),
        "ml_network_impact": ml_sample,
    }


@router.post("/optimize/allocate")
def run_optimization(req: AdversityRequest) -> Dict[str, object]:
    snap = load_varuna_inventory()
    skus_raw = [s.model_dump() for s in snap.skus]

    urgency = {
        "Z1": compute_zone_urgency_score(0.35, 0.25, 0.3, 0.2),
        "Z2": compute_zone_urgency_score(0.55, 0.45, 0.5, 0.4),
        "Z3": compute_zone_urgency_score(0.62, 0.52, 0.6, 0.65),
        "Z4": compute_zone_urgency_score(0.88, 0.82, 0.85, 0.95),
        "Z5": compute_zone_urgency_score(0.76, 0.70, 0.74, 0.80),
        "DELTA": compute_zone_urgency_score(0.84, 0.72, 0.80, 0.55),
    }

    demands = {
        "Z4": {"medical": 45, "rescue_fleet": 6, "water_food": 40, "power_comms": 4, "hazmat_engineering": 6},
        "Z5": {"medical": 35, "rescue_fleet": 5, "water_food": 30, "power_comms": 4, "hazmat_engineering": 4},
        "DELTA": {"medical": 20, "rescue_fleet": 5, "water_food": 35, "power_comms": 3, "hazmat_engineering": 4},
        "Z3": {"medical": 15, "rescue_fleet": 3, "water_food": 15, "power_comms": 3, "hazmat_engineering": 8},
        "Z2": {"medical": 15, "rescue_fleet": 3, "water_food": 15, "power_comms": 2, "hazmat_engineering": 3},
    }

    travel_times = {
        ("W1", "Z3"): 7.0, ("W1", "Z4"): 16.0, ("W1", "Z2"): 19.0,
        ("W2", "Z4"): 11.0, ("W2", "DELTA"): 8.0, ("W2", "Z5"): 18.0,
        ("W3", "Z5"): 8.0, ("W3", "Z4"): 19.0, ("W3", "DELTA"): 21.0,
        ("F1", "Z4"): 5.0, ("F1", "Z3"): 14.0, ("F1", "Z5"): 16.0,
    }

    opt = optimize_sku_allocation(skus_raw, demands, urgency, travel_times)
    burn_forecast = _predictor.forecast_zone_burn(skus_raw, 0.65)
    plans = generate_backup_plans(skus_raw, req.blocked_bridges, urgency)
    for p in plans:
        _pending_plans[p.plan_id] = p

    return {
        "urgency_scores": urgency,
        "optimization": opt,
        "burn_forecast": burn_forecast,
        "generated_backup_plans": [p.model_dump() for p in plans],
    }


@router.get("/zones/{zone_id}/tactical-map")
def get_zone_tactical_map(zone_id: str) -> Dict[str, object]:
    snap = load_varuna_inventory()
    zid = zone_id.upper()
    return {
        "zone_id": zid,
        "hospitals": [h.model_dump() for h in snap.hospitals if h.zone_id == zid],
        "shelters": [s.model_dump() for s in snap.shelters if s.zone_id == zid],
        "skus": [s.model_dump() for s in snap.skus if s.zone_id == zid],
    }


@router.get("/brief-box")
def list_brief_box() -> Dict[str, object]:
    if not _pending_plans:
        snap = load_varuna_inventory()
        plans = generate_backup_plans([s.model_dump() for s in snap.skus], ["B2"], {"Z4": 0.88})
        for p in plans:
            _pending_plans[p.plan_id] = p
    return {"plans": [p.model_dump() for p in _pending_plans.values()]}


@router.post("/brief-box/{plan_id}/authorize")
def authorize_brief_plan(plan_id: str, req: AuthorizeRequest) -> Dict[str, object]:
    plan = _pending_plans.get(plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail=f"Plan {plan_id} not found")

    if req.action == "approve":
        plan.status = "APPROVED"
    elif req.action == "modify":
        plan.status = "MODIFIED"
        if req.modified_quantity is not None:
            plan.proposed_quantity = req.modified_quantity
    else:
        plan.status = "REJECTED"

    plan.operator_id = req.operator_id
    plan.operator_notes = req.notes

    audit_entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "plan_id": plan.plan_id,
        "action": req.action.upper(),
        "operator_id": req.operator_id,
        "notes": req.notes,
        "affected_zone": plan.affected_zone,
        "quantity": plan.proposed_quantity,
    }
    append_audit_log(audit_entry)
    return {"plan": plan.model_dump(), "audit_entry": audit_entry}
