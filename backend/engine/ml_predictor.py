"""ML predictive intelligence for Varuna edge failure probability & SKU burn-rate forecasting."""

from __future__ import annotations

from typing import Dict, List
import numpy as np
from sklearn.ensemble import RandomForestRegressor


class VarunaMLPredictor:
    """Fast-inference scikit-learn RandomForest predictor for edge risk & stockout."""

    def __init__(self) -> None:
        self._edge_model = RandomForestRegressor(n_estimators=32, max_depth=6, random_state=42)
        self._fit_synthetic_baseline()

    def _fit_synthetic_baseline(self) -> None:
        rng = np.random.default_rng(42)
        n = 240
        rainfall = rng.uniform(0, 150, n)
        dam_release = rng.uniform(0, 100, n)
        depth_m = rng.uniform(0, 1.4, n)
        drainage_eff = rng.uniform(15, 100, n)

        # Target: 30-min travel-time inflation multiplier [1.0 .. 6.0]
        y_inflation = (
            1.0
            + 0.012 * rainfall
            + 0.015 * dam_release
            + 2.4 * np.maximum(0.0, depth_m - 0.15)
            + 0.015 * (100.0 - drainage_eff)
        )
        X = np.column_stack([rainfall, dam_release, depth_m, drainage_eff])
        self._edge_model.fit(X, y_inflation)

    def predict_edge_inflation(
        self, rainfall_mm_hr: float, dam_release_pct: float, depth_m: float, drainage_eff: float
    ) -> Dict[str, float]:
        X = np.array([[rainfall_mm_hr, dam_release_pct, depth_m, drainage_eff]], dtype=float)
        inflation = float(np.clip(self._edge_model.predict(X)[0], 1.0, 6.5))
        impassable_prob = float(np.clip((depth_m / 0.50) * 0.65 + (inflation - 1.0) * 0.08, 0.02, 0.99))
        return {
            "ml_risk_multiplier": round(inflation, 2),
            "impassable_prob_30m": round(impassable_prob, 2),
        }

    def forecast_zone_burn(
        self, skus: List[Dict[str, object]], incident_growth_rate: float
    ) -> List[Dict[str, object]]:
        results: List[Dict[str, object]] = []
        growth_mult = 1.0 + max(0.0, incident_growth_rate) * 0.45
        for sku in skus:
            avail = float(sku.get("available_stock", 0.0))
            burn = float(sku.get("burn_rate_per_hour", 0.0)) * growth_mult
            tts = round((avail / burn) * 60.0, 1) if burn > 0 else 999.0
            results.append(
                {
                    "sku_id": sku.get("sku_id"),
                    "projected_burn_hr": round(burn, 2),
                    "time_to_stockout_min": tts,
                }
            )
        return results
