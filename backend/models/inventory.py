"""Pydantic models and loader for Varuna District standardized resource inventory."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

INVENTORY_PATH = Path(__file__).resolve().parents[1] / "data" / "varuna_resource_inventory.json"

ResourceCategory = Literal[
    "medical", "rescue_fleet", "water_food", "power_comms", "hazmat_engineering"
]
VehicleType = Literal["ambulance", "rescue_truck", "ndrf_boat", "fire_tender", "drone"]
ZoneCode = Literal["Z1", "Z2", "Z3", "Z4", "Z5", "DELTA"]


class ResourceSKU(BaseModel):
    sku_id: str
    category: ResourceCategory
    name: str
    warehouse_id: Literal["W1", "W2", "W3", "F1"]
    zone_id: ZoneCode
    total_stock: float
    available_stock: float
    allocated_in_transit: float
    reserved_safety_buffer: float
    burn_rate_per_hour: float
    shortage_threshold_pct: float = 25.0
    vehicle_compatibility: List[VehicleType]
    last_verified_iso: str

    @property
    def available_pct(self) -> float:
        if self.total_stock <= 0:
            return 0.0
        return round((self.available_stock / self.total_stock) * 100.0, 1)

    @property
    def time_to_stockout_min(self) -> Optional[float]:
        if self.burn_rate_per_hour <= 0:
            return None
        return round((self.available_stock / self.burn_rate_per_hour) * 60.0, 1)

    @property
    def shortage_level(self) -> Literal["NOMINAL", "WARNING", "CRITICAL"]:
        pct = self.available_pct
        if pct <= 10.0:
            return "CRITICAL"
        if pct <= self.shortage_threshold_pct:
            return "WARNING"
        return "NOMINAL"


class HospitalStatus(BaseModel):
    id: str
    name: str
    zone_id: ZoneCode
    icu_beds_free: int
    icu_beds_total: int
    general_beds_free: int
    general_beds_total: int
    trauma_kits: int
    blood_units: int
    oxygen_hours: float
    generator_fuel_hours: float


class ShelterStatus(BaseModel):
    id: str
    name: str
    zone_id: ZoneCode
    occupancy: int
    max_capacity: int
    food_water_days: float
    medical_officer: bool


class VarunaInventorySnapshot(BaseModel):
    scenario: str
    generated_at: str
    warehouses: List[Dict[str, object]] = Field(default_factory=list)
    skus: List[ResourceSKU] = Field(default_factory=list)
    hospitals: List[HospitalStatus] = Field(default_factory=list)
    shelters: List[ShelterStatus] = Field(default_factory=list)


def load_varuna_inventory() -> VarunaInventorySnapshot:
    raw = json.loads(INVENTORY_PATH.read_text(encoding="utf-8"))
    return VarunaInventorySnapshot(**raw)
