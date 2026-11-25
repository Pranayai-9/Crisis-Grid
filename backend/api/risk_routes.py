"""Risk Intelligence API routes (/risk/*)."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from backend.ml.features import FeatureExtractionError
from backend.ml.inference import ModelNotAvailableError
from backend.schemas.risk_schema import RiskPredictRequest, RiskRankingResponse
from backend.services import risk_service

router = APIRouter(prefix="/risk", tags=["Risk Intelligence"])


@router.post("/predict", response_model=RiskRankingResponse)
def predict_risk(req: RiskPredictRequest) -> RiskRankingResponse:
    try:
        data = risk_service.predict_for_session(
            simulation_id=req.simulation_id,
            explicit_state=req.simulation_state,
        )
        return RiskRankingResponse(**data)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FeatureExtractionError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ModelNotAvailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/rankings", response_model=RiskRankingResponse)
def get_risk_rankings(simulation_id: Optional[str] = Query(default=None)) -> RiskRankingResponse:
    try:
        return RiskRankingResponse(**risk_service.get_latest_rankings(simulation_id))
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ModelNotAvailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
