"""City-scoped exchange contracts. Identifiers are local to the enclosing city and network."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, NonNegativeFloat, PositiveFloat

CityId = Literal["varuna", "chennai"]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Observation(Contract):
    zone_id: str
    variable: str
    value: float
    unit: str
    observed_at: datetime
    source: str


class Incident(Contract):
    incident_id: str
    zone_id: str
    kind: str
    status: str


class Zone(Contract):
    zone_id: str
    name: str
    population: int = Field(ge=0)
    elevation_m: float
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class Infrastructure(Contract):
    facility_id: str
    zone_id: str
    kind: str
    name: str


class Resource(Contract):
    resource_id: str
    name: str
    unit: str
    discrete: bool


class Depot(Contract):
    depot_id: str
    node_id: str
    zone_id: str
    name: str
    initial_stock: dict[str, NonNegativeFloat]
    dispatch_slots: NonNegativeFloat


class Vehicle(Contract):
    vehicle_id: str
    node_id: str
    capabilities: list[str]
    status: str


class RoadEdge(Contract):
    road_id: str
    start_node: str
    end_node: str
    length_km: PositiveFloat
    dry_minutes: PositiveFloat
    closure_depth_cm: PositiveFloat


class Assignment(Contract):
    assignment_id: str
    depot_id: str
    zone_id: str
    resource_id: str
    quantity: PositiveFloat
    road_ids: list[str]
    travel_minutes: NonNegativeFloat


class Recommendation(Contract):
    assignment: Assignment
    status: Literal["proposed", "accepted", "rejected"] = "proposed"


class ReplanEvent(Contract):
    trigger: str
    invalidated_assignment_ids: list[str]
    rerouted_assignment_ids: list[str]
    removed_assignment_ids: list[str]
    added_assignment_ids: list[str]
    resized_assignment_ids: list[str]


class CityPack(Contract):
    city_id: CityId
    crs: str
    geography: list[Zone]
    hydrology: str
    infrastructure: list[Infrastructure]
    road_network: list[RoadEdge]
    resources: list[Resource]
    resource_inventory: list[Depot]
    historical_data: list[str]
    scenarios: dict[str, dict]
    spatial_sources: list[str]
    scenario_sources: list[str]


class PlanSnapshot(Contract):
    city_id: CityId
    context_id: str
    recommendations: list[Recommendation]


class CityPlan(PlanSnapshot):
    solver_status: str
    replan_event: ReplanEvent | None = None
    # Existing city views also consume native diagnostics, rankings, and network geometry.
    dispatch: dict
    risk: dict
    benchmark: dict | None = None
