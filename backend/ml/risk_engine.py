"""Forecast-based district risk classification and deterministic prioritization."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import numpy as np

from backend.ml.config import (
    CANONICAL_TO_FRONTEND_ID,
    DEFAULT_HYBRID_RISK_CONFIG,
    FORECAST_HORIZON_MINUTES,
    VARUNA_ZONE_METADATA,
    HybridRiskConfig,
)
from backend.ml.schema import FEATURE_NAMES


@dataclass
class ZoneRiskResult:
    """Structured risk prediction and priority ranking for a single Varuna zone."""

    zone_id: str
    frontend_id: str
    zone_name: str
    current_risk_score: float
    predicted_future_impact: float
    risk_classification: str
    priority_rank: int
    score_change_from_prev: float
    main_contributing_factors: List[Dict[str, Any]]
    prediction_timestamp: str
    forecast_horizon_minutes: int
    model_version: str


def classify_risk_score(
    score: float,
    cfg: HybridRiskConfig = DEFAULT_HYBRID_RISK_CONFIG,
) -> str:
    """Map a 0..100 risk score to a configurable risk classification label."""
    bounded = max(0.0, min(100.0, score))
    for upper, label in cfg.thresholds:
        if bounded <= upper:
            return label
    return cfg.thresholds[-1][1]


def composite_risk_score(predicted_future_impact: float) -> float:
    """Rank by the bounded composite forecast. Its target already includes exposure and capacity."""
    if not np.isfinite(predicted_future_impact):
        raise ValueError("Non-finite impact prediction")
    return round(float(np.clip(predicted_future_impact, 0, 100)), 2)


def compute_hybrid_risk_score(
    predicted_future_impact: float, features: Dict[str, float], cfg: HybridRiskConfig = DEFAULT_HYBRID_RISK_CONFIG
) -> float:
    """Compatibility entry point for callers using the original Layer 2 signature."""
    return composite_risk_score(predicted_future_impact)


def extract_contributing_factors(
    pipeline: Any,
    feature_row: np.ndarray,
    features_dict: Dict[str, float],
    top_n: int = 4,
) -> List[Dict[str, Any]]:
    """
    Compute transparent per-zone contributing factors using SHAP TreeExplainer
    when supported by the regressor, falling back to standardized deviation x feature importance.
    """
    try:
        import shap

        pre = pipeline.named_steps["preprocessor"]
        reg = pipeline.named_steps["regressor"]
        x_trans = pre.transform(feature_row)
        explainer = shap.TreeExplainer(reg)
        shap_vals = explainer.shap_values(x_trans)
        vals = np.asarray(shap_vals)[0]
        indices = np.argsort(np.abs(vals))[::-1][:top_n]
        return [
            {
                "feature": FEATURE_NAMES[int(i)],
                "value": round(float(features_dict[FEATURE_NAMES[int(i)]]), 2),
                "impact_contribution": round(float(vals[int(i)]), 3),
                "direction": "increases_risk" if vals[int(i)] >= 0 else "mitigates_risk",
            }
            for i in indices
        ]
    except Exception:
        reg = pipeline.named_steps.get("regressor")
        pre = pipeline.named_steps.get("preprocessor")
        importances = getattr(reg, "feature_importances_", np.ones(len(FEATURE_NAMES)) / len(FEATURE_NAMES))
        x_trans = pre.transform(feature_row)[0] if pre is not None else feature_row[0]
        scores = np.abs(x_trans) * importances
        indices = np.argsort(scores)[::-1][:top_n]
        return [
            {
                "feature": FEATURE_NAMES[int(i)],
                "value": round(float(features_dict[FEATURE_NAMES[int(i)]]), 2),
                "impact_contribution": round(float(scores[int(i)]), 3),
                "direction": "increases_risk" if x_trans[int(i)] >= 0 else "mitigates_risk",
            }
            for i in indices
        ]


def rank_zone_predictions(
    predictions_by_zone: Dict[str, float],
    features_by_zone: Dict[str, Dict[str, float]],
    factors_by_zone: Dict[str, List[Dict[str, Any]]],
    model_version: str,
    previous_scores: Optional[Dict[str, float]] = None,
    cfg: HybridRiskConfig = DEFAULT_HYBRID_RISK_CONFIG,
    timestamp_iso: Optional[str] = None,
) -> List[ZoneRiskResult]:
    """
    Compute composite forecast scores, classify, and rank all five zones
    with deterministic tie-breaking: (-risk_score, -predicted_future_impact, zone_id).
    """
    ts = timestamp_iso or datetime.now(timezone.utc).isoformat()
    prev = previous_scores or {}
    unsorted: List[ZoneRiskResult] = []

    for zid, pred_impact in predictions_by_zone.items():
        score = composite_risk_score(pred_impact)
        label = classify_risk_score(score, cfg=cfg)
        delta = round(score - prev.get(zid, score), 2)
        meta = VARUNA_ZONE_METADATA[zid]
        unsorted.append(
            ZoneRiskResult(
                zone_id=zid,
                frontend_id=CANONICAL_TO_FRONTEND_ID[zid],
                zone_name=str(meta["name"]),
                current_risk_score=score,
                predicted_future_impact=round(float(pred_impact), 2),
                risk_classification=label,
                priority_rank=0,
                score_change_from_prev=delta,
                main_contributing_factors=factors_by_zone.get(zid, []),
                prediction_timestamp=ts,
                forecast_horizon_minutes=FORECAST_HORIZON_MINUTES,
                model_version=model_version,
            )
        )

    # Deterministic tie-breaking
    sorted_results = sorted(
        unsorted,
        key=lambda r: (-r.current_risk_score, -r.predicted_future_impact, r.zone_id),
    )
    for idx, res in enumerate(sorted_results, start=1):
        res.priority_rank = idx

    return sorted_results
