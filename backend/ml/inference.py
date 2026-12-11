"""Independently executable inference interface for CrisisGrid Phase 1."""

from __future__ import annotations

import json
from dataclasses import asdict
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd

from backend.ml.config import (
    CANONICAL_ZONES,
    DEFAULT_HYBRID_RISK_CONFIG,
    MODEL_ARTIFACT_PATH,
    MODEL_METADATA_PATH,
    HybridRiskConfig,
)
from backend.ml.features import extract_all_zones_features
from backend.ml.risk_engine import extract_contributing_factors, rank_zone_predictions
from backend.ml.schema import FEATURE_NAMES


class ModelNotAvailableError(RuntimeError):
    """Raised when the trained risk model artifact cannot be loaded."""


@lru_cache(maxsize=2)
def load_risk_model(model_path: str = str(MODEL_ARTIFACT_PATH)) -> Any:
    """Load the persisted scikit-learn preprocessing+model pipeline."""
    path = Path(model_path)
    if not path.exists():
        raise ModelNotAvailableError(
            f"Risk model artifact not found at '{path}'. Run `python -m backend.ml.train` first."
        )
    return joblib.load(path)


def get_model_version(metadata_path: Path = MODEL_METADATA_PATH) -> str:
    """Read model_version from model_metadata.json if present."""
    if metadata_path.exists():
        try:
            data = json.loads(metadata_path.read_text(encoding="utf-8"))
            return str(data.get("model_version", "1.0.0"))
        except Exception:
            return "1.0.0"
    return "1.0.0"


def predict_zone_risk(
    simulation_state: Dict[str, Any],
    previous_scores: Optional[Dict[str, float]] = None,
    model_path: Path = MODEL_ARTIFACT_PATH,
    hybrid_config: HybridRiskConfig = DEFAULT_HYBRID_RISK_CONFIG,
) -> Dict[str, Any]:
    """
    Stable inference interface (callable independently of React).

    1. Extracts and validates features for all five Varuna zones.
    2. Loads the trained ML pipeline.
    3. Predicts 30-minute future impact Y_i(t+30).
    4. Computes composite risk scores, classifications, and deterministic rankings.
    5. Returns structured JSON-serializable results.
    """
    features_by_zone = extract_all_zones_features(simulation_state)
    pipeline = load_risk_model(str(model_path))
    model_version = get_model_version()

    ordered_df = pd.DataFrame(
        [[features_by_zone[z][f] for f in FEATURE_NAMES] for z in CANONICAL_ZONES],
        columns=FEATURE_NAMES,
    )
    raw_preds = np.clip(pipeline.predict(ordered_df), 0.0, 100.0)

    predictions_by_zone: Dict[str, float] = {}
    factors_by_zone: Dict[str, List[Dict[str, Any]]] = {}
    for idx, zid in enumerate(CANONICAL_ZONES):
        predictions_by_zone[zid] = float(raw_preds[idx])
        row_df = ordered_df.iloc[[idx]]
        factors_by_zone[zid] = extract_contributing_factors(
            pipeline, row_df, features_by_zone[zid], top_n=4
        )

    ranked = rank_zone_predictions(
        predictions_by_zone=predictions_by_zone,
        features_by_zone=features_by_zone,
        factors_by_zone=factors_by_zone,
        model_version=model_version,
        previous_scores=previous_scores,
        cfg=hybrid_config,
    )

    return {
        "simulation_step": int(simulation_state.get("simulation_step", 0)),
        "simulation_time_min": int(simulation_state.get("simulation_time_min", 0)),
        "scenario_id": str(simulation_state.get("scenario_id", "unknown")),
        "model_version": model_version,
        "forecast_horizon_minutes": 30,
        "zones": [asdict(r) for r in ranked],
    }
