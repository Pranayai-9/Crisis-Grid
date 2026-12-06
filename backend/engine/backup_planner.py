"""Automated shortage detection, dynamic backup plan synthesis, and HITL Brief Box audit log."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

AUDIT_LOG_PATH = Path(__file__).resolve().parents[1] / "data" / "hitl_audit_log.json"


class BackupPlan(BaseModel):
    plan_id: str
    trigger_reason: str
    affected_zone: str
    urgency_level: Literal["WARNING", "CRITICAL"]
    generated_at: str
    strategy_type: Literal[
        "CROSS_ZONE_REALLOCATION",
        "AMPHIBIOUS_HANDOFF",
        "SAFETY_BUFFER_RELEASE",
        "MUTUAL_AID_EXTERNAL_REQUEST",
    ]
    summary: str
    sku_id: Optional[str] = None
    source_warehouse: str
    target_node: str
    proposed_quantity: int
    primary_eta_label: str
    backup_eta_label: str
    projected_risk_reduction_pct: float
    status: Literal["PENDING", "APPROVED", "MODIFIED", "REJECTED"] = "PENDING"
    operator_id: Optional[str] = None
    operator_notes: Optional[str] = None


def generate_backup_plans(
    skus: List[Dict[str, object]],
    blocked_bridges: List[str],
    zone_urgency: Dict[str, float],
) -> List[BackupPlan]:
    now_iso = datetime.now(timezone.utc).isoformat()
    plans: List[BackupPlan] = []

    for sku in skus:
        total = float(sku.get("total_stock", 1.0))
        avail = float(sku.get("available_stock", 0.0))
        pct = (avail / total) * 100.0 if total > 0 else 0.0
        if pct <= 25.0:
            is_crit = pct <= 10.0
            wh = str(sku.get("warehouse_id", "W2"))
            alt_wh = "W1" if wh == "W2" else "W3" if wh == "F1" else "W2"
            plans.append(
                BackupPlan(
                    plan_id=f"BP-{sku['sku_id']}",
                    trigger_reason=(
                        f"{sku['name']} at {wh} depleted to {pct:.1f}% "
                        f"({int(avail)}/{int(total)} remaining)"
                    ),
                    affected_zone=str(sku.get("zone_id", "Z4")),
                    urgency_level="CRITICAL" if is_crit else "WARNING",
                    generated_at=now_iso,
                    strategy_type="CROSS_ZONE_REALLOCATION" if is_crit else "SAFETY_BUFFER_RELEASE",
                    summary=(
                        f"Reallocate {max(2, int(total * 0.25))} units from {alt_wh} via Ring Road East"
                        if is_crit
                        else f"Unlock {int(sku.get('reserved_safety_buffer', 2))} reserved safety-buffer units at {wh}"
                    ),
                    sku_id=str(sku["sku_id"]),
                    source_warehouse=alt_wh if is_crit else wh,
                    target_node=str(sku.get("zone_id", "Z4")),
                    proposed_quantity=max(2, int(total * 0.2)),
                    primary_eta_label="PRIMARY: SHORTAGE (<10%)" if is_crit else "PRIMARY: <25% BUFFER",
                    backup_eta_label="BACKUP: +14 min via Ring Road",
                    projected_risk_reduction_pct=28.0 if is_crit else 18.0,
                )
            )

    for br in blocked_bridges:
        z_target = "Z2" if br == "B1" else "Z4" if br == "B2" else "DELTA"
        plans.append(
            BackupPlan(
                plan_id=f"BP-BRIDGE-{br}",
                trigger_reason=f"Bridge {br} severed — road access to {z_target} disrupted",
                affected_zone=z_target,
                urgency_level="CRITICAL",
                generated_at=now_iso,
                strategy_type="AMPHIBIOUS_HANDOFF",
                summary=f"Switch land convoy to NDRF Boat amphibious handoff bypassing {br}",
                sku_id="SKU-W2-BOAT",
                source_warehouse="W2" if br != "B3" else "W3",
                target_node=z_target,
                proposed_quantity=3,
                primary_eta_label=f"PRIMARY ({br}): BLOCKED",
                backup_eta_label="BACKUP (Boat + Ring): +11 min",
                projected_risk_reduction_pct=34.0,
            )
        )

    return plans


def append_audit_log(entry: Dict[str, object]) -> None:
    existing: List[Dict[str, object]] = []
    if AUDIT_LOG_PATH.exists():
        try:
            existing = json.loads(AUDIT_LOG_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing = []
    existing.insert(0, entry)
    AUDIT_LOG_PATH.write_text(json.dumps(existing[:200], indent=2), encoding="utf-8")
