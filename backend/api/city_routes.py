"""City planning and detailed Varuna network operations."""

from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, NonNegativeFloat

from backend.api.chennai_routes import ChennaiDispatchRequest
from backend.chennai.engine import compare_chennai_plan
from backend.models.inventory import ResourceSKU
from backend.optimization.inventory import InventoryError
from backend.schemas.city import CityId, CityPack, CityPlan, PlanSnapshot
from backend.schemas.dispatch_schema import DispatchOptimizeRequest
from backend.services.city_service import city_pack, plan
from backend.services.detail_service import evaluate_detail

router = APIRouter(prefix="/cities", tags=["City planning"])


@router.get("/{city_id}", response_model=CityPack)
def pack(city_id: CityId):
    return city_pack(city_id)


class VarunaPlanRequest(DispatchOptimizeRequest):
    previous: PlanSnapshot | None = None


class ChennaiPlanRequest(ChennaiDispatchRequest):
    previous: PlanSnapshot | None = None


@router.post("/varuna/plan", response_model=CityPlan)
def varuna_plan(request: VarunaPlanRequest):
    try:
        return plan("varuna", request.model_dump(exclude={"previous"}), request.previous)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc
    except InventoryError as exc:
        raise HTTPException(400, str(exc)) from exc


@router.post("/chennai/plan", response_model=CityPlan)
def chennai_plan(request: ChennaiPlanRequest, benchmark: bool = False):
    try:
        result = plan("chennai", request.model_dump(exclude={"previous"}), request.previous)
        if benchmark:
            result.benchmark = compare_chennai_plan(result.dispatch)
        return result
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc


class DemandZone(BaseModel):
    id: str
    code: Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
    name: str
    severity: str
    waterLevelMeters: float
    hospitalCapacityStress: float
    populationExposed: NonNegativeFloat
    incidentGrowthRate: float


class IncidentInput(BaseModel):
    zoneId: str
    status: str
    type: str


class EdgeCondition(BaseModel):
    status: Literal["OPEN", "AT_RISK", "BLOCKED"]
    floodDepth: NonNegativeFloat


class DetailSnapshot(BaseModel):
    zones: list[DemandZone] = Field(max_length=5)
    incidents: list[IncidentInput]
    simulationTime: NonNegativeFloat
    rainfall: NonNegativeFloat
    version: int = Field(ge=1)
    failedBridges: list[str]
    unavailable: list[str]
    highwayClosed: bool
    southAtRisk: bool
    edges: list[tuple[str, EdgeCondition]] | None = None


class PreviousAssignment(BaseModel):
    assignmentId: str
    demandId: str
    resourceId: str
    destinationZoneCode: str
    sourceNodeId: str
    pathEdgeIds: list[str]
    kind: Literal["COMMODITY_FLOW", "UNIT_DISPATCH"]
    unitLabel: str
    quantity: NonNegativeFloat


class DetailRequest(BaseModel):
    state: DetailSnapshot
    previous: DetailSnapshot | None = None
    event: str | None = None
    previousAssignments: list[PreviousAssignment] | None = None


class RouteRequest(BaseModel):
    edges: list[tuple[str, EdgeCondition]]
    failedBridges: list[str]
    settlementId: str | None = None


class Adversity(BaseModel):
    rainfallMmHr: NonNegativeFloat
    damReleasePct: float = Field(ge=0, le=100)
    coastalTideSurgeM: float
    blockedBridges: list[str]
    landslideNh48North: bool
    evacuationCongestionMult: NonNegativeFloat
    z4SignalOutage: bool


class TacticalRequest(BaseModel):
    adversity: Adversity
    skus: list[ResourceSKU]


@router.post("/varuna/dradi")
def dradi(request: DetailRequest):
    return evaluate_detail("dradi", request.model_dump())


@router.post("/varuna/routes")
def routes(request: RouteRequest):
    return evaluate_detail("routes", request.model_dump())


@router.post("/varuna/tactical")
def tactical(request: TacticalRequest):
    return evaluate_detail("tactical", request.model_dump())


class TwinStep(BaseModel):
    state: dict
    minutes: NonNegativeFloat
    weights: dict[str, NonNegativeFloat]


@router.post("/varuna/twin/step")
def step_twin(request: TwinStep):
    return evaluate_detail("step", request.model_dump())
