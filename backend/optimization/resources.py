"""Structured resource taxonomy and registry for CrisisGrid Phase 2."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Literal, Tuple


@dataclass(frozen=True)
class ResourceSpec:
    """Canonical definition of an emergency resource type."""

    resource_id: str
    resource_name: str
    resource_category: Literal["RESCUE", "MEDICAL", "RELIEF"]
    measurement_unit: str
    is_discrete: bool
    storage_requirements_tons_per_unit: float
    dispatch_unit: int
    transport_requirements_slots: float
    availability_status: str = "ACTIVE"


RESOURCE_REGISTRY: Tuple[ResourceSpec, ...] = (
    ResourceSpec(
        resource_id="rescue_teams",
        resource_name="Swiftwater Rescue Teams",
        resource_category="RESCUE",
        measurement_unit="teams",
        is_discrete=True,
        storage_requirements_tons_per_unit=1.5,
        dispatch_unit=1,
        transport_requirements_slots=2.0,
    ),
    ResourceSpec(
        resource_id="rescue_boats",
        resource_name="Inflatable Rescue Boats",
        resource_category="RESCUE",
        measurement_unit="boats",
        is_discrete=True,
        storage_requirements_tons_per_unit=0.8,
        dispatch_unit=1,
        transport_requirements_slots=1.5,
    ),
    ResourceSpec(
        resource_id="ambulances",
        resource_name="Advanced Life Support Ambulances",
        resource_category="MEDICAL",
        measurement_unit="vehicles",
        is_discrete=True,
        storage_requirements_tons_per_unit=3.0,
        dispatch_unit=1,
        transport_requirements_slots=2.5,
    ),
    ResourceSpec(
        resource_id="medical_kits",
        resource_name="Emergency Trauma Medical Kits",
        resource_category="MEDICAL",
        measurement_unit="kits",
        is_discrete=True,
        storage_requirements_tons_per_unit=0.05,
        dispatch_unit=10,
        transport_requirements_slots=0.25,
    ),
    ResourceSpec(
        resource_id="food_supplies",
        resource_name="Emergency Food Ration Packs",
        resource_category="RELIEF",
        measurement_unit="ration_packs",
        is_discrete=False,
        storage_requirements_tons_per_unit=0.002,
        dispatch_unit=100,
        transport_requirements_slots=0.02,
    ),
    ResourceSpec(
        resource_id="water_supplies",
        resource_name="Potable Drinking Water (Liters)",
        resource_category="RELIEF",
        measurement_unit="liters",
        is_discrete=False,
        storage_requirements_tons_per_unit=0.001,
        dispatch_unit=500,
        transport_requirements_slots=0.005,
    ),
    ResourceSpec(
        resource_id="shelter_kits",
        resource_name="Emergency Shelter & Tarpaulin Kits",
        resource_category="RELIEF",
        measurement_unit="kits",
        is_discrete=True,
        storage_requirements_tons_per_unit=0.08,
        dispatch_unit=5,
        transport_requirements_slots=0.3,
    ),
)

RESOURCE_MAP: Dict[str, ResourceSpec] = {r.resource_id: r for r in RESOURCE_REGISTRY}
ALL_RESOURCE_IDS: List[str] = [r.resource_id for r in RESOURCE_REGISTRY]
