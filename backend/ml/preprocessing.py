"""Reproducible preprocessing, validation, and data-quality diagnostics for CrisisGrid."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from backend.ml.schema import CANONICAL_FEATURE_SPECS, FEATURE_NAMES


@dataclass
class DataQualityReport:
    """Summary of dataset validation and cleaning checks."""

    total_rows: int
    duplicate_rows_removed: int
    invalid_rows_removed: int
    constant_features: List[str]
    extreme_value_counts: Dict[str, int]
    feature_stats: Dict[str, Dict[str, float]]
    target_stats: Dict[str, float]


def validate_and_clean_dataframe(
    df: pd.DataFrame,
    target_col: str = "target_future_impact",
    require_target: bool = True,
) -> Tuple[pd.DataFrame, DataQualityReport]:
    """
    Validate schema, remove exact duplicate (simulation_run_id, zone_id, simulation_step)
    observations, reject physically impossible values, and record feature statistics.
    """
    missing_cols = [f for f in FEATURE_NAMES if f not in df.columns]
    if missing_cols:
        raise ValueError(f"Dataset missing canonical features: {missing_cols}")
    if require_target and target_col not in df.columns:
        raise ValueError(f"Dataset missing target column '{target_col}'")

    clean = df.copy()
    total_rows = len(clean)

    # 1. Duplicate simulation observations check
    key_cols = [c for c in ("simulation_run_id", "zone_id", "simulation_step") if c in clean.columns]
    if len(key_cols) == 3:
        before_dup = len(clean)
        clean = clean.drop_duplicates(subset=key_cols, keep="first")
        dup_removed = before_dup - len(clean)
    else:
        dup_removed = 0

    # 2. Invalid / non-finite / out-of-bounds values check
    valid_mask = pd.Series(True, index=clean.index)
    extreme_counts: Dict[str, int] = {}

    for spec in CANONICAL_FEATURE_SPECS:
        col_vals = pd.to_numeric(clean[spec.name], errors="coerce")
        clean[spec.name] = col_vals
        finite_mask = np.isfinite(col_vals)
        bounds_mask = (col_vals >= spec.min_val) & (col_vals <= spec.max_val)
        invalid_count = int((~(finite_mask & bounds_mask)).sum())
        if invalid_count > 0:
            extreme_counts[spec.name] = invalid_count
        valid_mask &= finite_mask & bounds_mask

    if require_target:
        t_vals = pd.to_numeric(clean[target_col], errors="coerce")
        clean[target_col] = t_vals
        valid_mask &= np.isfinite(t_vals) & (t_vals >= 0.0) & (t_vals <= 100.0)

    before_invalid = len(clean)
    clean = clean.loc[valid_mask].reset_index(drop=True)
    invalid_removed = before_invalid - len(clean)

    # 3. Identify constant features & record statistics
    constant_features: List[str] = []
    feature_stats: Dict[str, Dict[str, float]] = {}
    for fname in FEATURE_NAMES:
        series = clean[fname]
        std_val = float(series.std(ddof=0)) if len(series) > 0 else 0.0
        if std_val == 0.0:
            constant_features.append(fname)
        feature_stats[fname] = {
            "mean": round(float(series.mean()), 4) if len(series) > 0 else 0.0,
            "std": round(std_val, 4),
            "min": round(float(series.min()), 4) if len(series) > 0 else 0.0,
            "max": round(float(series.max()), 4) if len(series) > 0 else 0.0,
            "median": round(float(series.median()), 4) if len(series) > 0 else 0.0,
        }

    target_stats: Dict[str, float] = {}
    if require_target and len(clean) > 0:
        ts = clean[target_col]
        target_stats = {
            "mean": round(float(ts.mean()), 4),
            "std": round(float(ts.std(ddof=0)), 4),
            "min": round(float(ts.min()), 4),
            "max": round(float(ts.max()), 4),
            "median": round(float(ts.median()), 4),
            "q25": round(float(ts.quantile(0.25)), 4),
            "q75": round(float(ts.quantile(0.75)), 4),
        }

    report = DataQualityReport(
        total_rows=total_rows,
        duplicate_rows_removed=dup_removed,
        invalid_rows_removed=invalid_removed,
        constant_features=constant_features,
        extreme_value_counts=extreme_counts,
        feature_stats=feature_stats,
        target_stats=target_stats,
    )
    return clean, report


def build_preprocessing_pipeline() -> Pipeline:
    """
    Create the deterministic scikit-learn preprocessing transformer
    shared identically by training and inference.
    """
    return Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )


def save_preprocessing_config(
    report: DataQualityReport,
    output_path: Path,
    partition_seed: int,
) -> Dict[str, Any]:
    """Persist preprocessing metadata and feature statistics to JSON."""
    payload: Dict[str, Any] = {
        "feature_order": FEATURE_NAMES,
        "imputer_strategy": "median",
        "scaler": "StandardScaler",
        "partition_strategy": "grouped_by_simulation_run_id_and_scenario",
        "partition_seed": partition_seed,
        "total_rows_validated": report.total_rows,
        "duplicate_rows_removed": report.duplicate_rows_removed,
        "invalid_rows_removed": report.invalid_rows_removed,
        "constant_features": report.constant_features,
        "extreme_value_counts": report.extreme_value_counts,
        "feature_stats": report.feature_stats,
        "target_stats": report.target_stats,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload
