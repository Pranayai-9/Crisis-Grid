"""FastAPI application entrypoint for CrisisGrid Phase 4."""

from __future__ import annotations

from typing import Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api import (
    chennai_routes,
    city_routes,
    dispatch_routes,
    experiment_routes,
    risk_routes,
    simulation_routes,
    tactical_routes,
)
from backend.core.configuration import SETTINGS
from backend.core.logging import configure_logging
from backend.ml.config import MODEL_ARTIFACT_PATH

logger = configure_logging()

app = FastAPI(
    title=SETTINGS.app_name,
    version=SETTINGS.app_version,
    description="CrisisGrid Varuna District Predictive Risk, Optimization & Experimentation API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(SETTINGS.cors_origins),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(simulation_routes.router)
app.include_router(risk_routes.router)
app.include_router(dispatch_routes.router)
app.include_router(experiment_routes.router)
app.include_router(tactical_routes.router)
app.include_router(chennai_routes.router)
app.include_router(city_routes.router)


@app.get("/health", tags=["System"])
def health_check() -> Dict[str, object]:
    """Return backend, ML model, simulation, and optimization readiness."""
    model_ready = MODEL_ARTIFACT_PATH.exists()
    return {
        "status": "ok",
        "model_available": model_ready,
        "simulation_ready": True,
        "optimization_ready": True,
        "solver": "scipy.optimize.milp",
        "version": SETTINGS.app_version,
    }
