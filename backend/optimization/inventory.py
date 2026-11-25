"""Warehouse and inventory management for the three Varuna District warehouses (W1, W2, W3)."""

from __future__ import annotations

import copy
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from backend.optimization.resources import ALL_RESOURCE_IDS


@dataclass
class WarehouseState:
    """Operational and inventory state of a Varuna warehouse."""

    warehouse_id: str
    frontend_id: str
    name: str
    zone_id: str
    graph_node: str
    storage_capacity_tons: float
    dispatch_capacity_slots: float
    flood_tolerance_cm: float
    current_water_depth_cm: float
    road_accessible: bool
    operational_status: str  # OPERATIONAL, DEGRADED, INACCESSIBLE
    undispatched_inventory: Dict[str, float] = field(default_factory=dict)
    reserved_inventory: Dict[str, float] = field(default_factory=dict)
    in_transit_inventory: Dict[str, float] = field(default_factory=dict)
    delivered_inventory: Dict[str, float] = field(default_factory=dict)


INITIAL_WAREHOUSE_TEMPLATES: List[Dict[str, object]] = [
    {
        "warehouse_id": "W1",
        "frontend_id": "wh-1",
        "name": "W1 Greenfield Logistics Hub",
        "zone_id": "Z3",
        "graph_node": "N_W1",
        "storage_capacity_tons": 2200.0,
        "dispatch_capacity_slots": 260.0,
        "flood_tolerance_cm": 120.0,
        "inventory": {
            "rescue_teams": 5,
            "rescue_boats": 6,
            "ambulances": 4,
            "medical_kits": 180,
            "food_supplies": 14500.0,
            "water_supplies": 42000.0,
            "shelter_kits": 220,
        },
    },
    {
        "warehouse_id": "W2",
        "frontend_id": "wh-2",
        "name": "W2 Warehouse & Resource Depot (South)",
        "zone_id": "Z4",
        "graph_node": "N_W2",
        "storage_capacity_tons": 3500.0,
        "dispatch_capacity_slots": 380.0,
        "flood_tolerance_cm": 135.0,
        "inventory": {
            "rescue_teams": 7,
            "rescue_boats": 8,
            "ambulances": 6,
            "medical_kits": 260,
            "food_supplies": 22000.0,
            "water_supplies": 68000.0,
            "shelter_kits": 340,
        },
    },
    {
        "warehouse_id": "W3",
        "frontend_id": "wh-3",
        "name": "W3 East Industrial Port Warehouse",
        "zone_id": "Z5",
        "graph_node": "N_W3",
        "storage_capacity_tons": 2600.0,
        "dispatch_capacity_slots": 300.0,
        "flood_tolerance_cm": 115.0,
        "inventory": {
            "rescue_teams": 4,
            "rescue_boats": 7,
            "ambulances": 4,
            "medical_kits": 200,
            "food_supplies": 16200.0,
            "water_supplies": 51000.0,
            "shelter_kits": 250,
        },
    },
]


class InventoryError(ValueError):
    """Raised on invalid inventory reservation, dispatch, or negative quantities."""


class WarehouseInventoryManager:
    """Manages warehouse stock lifecycle: undispatched -> reserved -> in-transit -> delivered."""

    def __init__(self, scale_factor: float = 1.0) -> None:
        self.scale_factor = scale_factor
        self.warehouses: Dict[str, WarehouseState] = {}
        self.confirmed_dispatch_ids: set[str] = set()
        self.reset(scale_factor=scale_factor)

    def reset(self, scale_factor: Optional[float] = None) -> None:
        """Restore initial synthetic warehouse inventories."""
        if scale_factor is not None:
            self.scale_factor = scale_factor
        self.warehouses.clear()
        self.confirmed_dispatch_ids.clear()

        for tpl in INITIAL_WAREHOUSE_TEMPLATES:
            inv_raw = dict(tpl["inventory"])  # type: ignore[arg-type]
            inv = {
                r: float(round(inv_raw[r] * self.scale_factor))
                for r in ALL_RESOURCE_IDS
            }
            wid = str(tpl["warehouse_id"])
            self.warehouses[wid] = WarehouseState(
                warehouse_id=wid,
                frontend_id=str(tpl["frontend_id"]),
                name=str(tpl["name"]),
                zone_id=str(tpl["zone_id"]),
                graph_node=str(tpl["graph_node"]),
                storage_capacity_tons=float(tpl["storage_capacity_tons"]),  # type: ignore[arg-type]
                dispatch_capacity_slots=float(tpl["dispatch_capacity_slots"]),  # type: ignore[arg-type]
                flood_tolerance_cm=float(tpl["flood_tolerance_cm"]),  # type: ignore[arg-type]
                current_water_depth_cm=10.0,
                road_accessible=True,
                operational_status="OPERATIONAL",
                undispatched_inventory=inv,
                reserved_inventory={r: 0.0 for r in ALL_RESOURCE_IDS},
                in_transit_inventory={r: 0.0 for r in ALL_RESOURCE_IDS},
                delivered_inventory={r: 0.0 for r in ALL_RESOURCE_IDS},
            )

    def update_environmental_status(
        self,
        zone_flood_depths_cm: Dict[str, float],
        warehouse_accessibility: Optional[Dict[str, bool]] = None,
    ) -> None:
        """Update warehouse flood exposure and operational status from simulation state."""
        acc_map = warehouse_accessibility or {}
        for wid, wh in self.warehouses.items():
            depth = float(zone_flood_depths_cm.get(wh.zone_id, 10.0))
            wh.current_water_depth_cm = depth
            road_ok = acc_map.get(wid, True)
            wh.road_accessible = road_ok
            if depth >= wh.flood_tolerance_cm or not road_ok:
                wh.operational_status = "INACCESSIBLE"
            elif depth >= wh.flood_tolerance_cm * 0.75:
                wh.operational_status = "DEGRADED"
            else:
                wh.operational_status = "OPERATIONAL"

    def get_available_stock(self, warehouse_id: str, resource_id: str) -> float:
        """Return undispatched, unreserved stock for an operational/degraded warehouse."""
        wh = self.warehouses[warehouse_id]
        if wh.operational_status == "INACCESSIBLE":
            return 0.0
        return max(0.0, wh.undispatched_inventory.get(resource_id, 0.0))

    def get_inventory_snapshot(self) -> Dict[str, Dict[str, object]]:
        """Return a serializable snapshot of all warehouses."""
        return {
            wid: {
                "warehouse_id": wh.warehouse_id,
                "frontend_id": wh.frontend_id,
                "name": wh.name,
                "zone_id": wh.zone_id,
                "graph_node": wh.graph_node,
                "operational_status": wh.operational_status,
                "road_accessible": wh.road_accessible,
                "current_water_depth_cm": round(wh.current_water_depth_cm, 2),
                "flood_tolerance_cm": wh.flood_tolerance_cm,
                "dispatch_capacity_slots": wh.dispatch_capacity_slots,
                "undispatched_inventory": copy.deepcopy(wh.undispatched_inventory),
                "reserved_inventory": copy.deepcopy(wh.reserved_inventory),
                "in_transit_inventory": copy.deepcopy(wh.in_transit_inventory),
                "delivered_inventory": copy.deepcopy(wh.delivered_inventory),
            }
            for wid, wh in self.warehouses.items()
        }

    def reserve_allocation(
        self, warehouse_id: str, resource_id: str, quantity: float
    ) -> None:
        """Reserve undispatched inventory for a proposed/approved dispatch."""
        if quantity < 0:
            raise InventoryError(f"Cannot reserve negative quantity {quantity}")
        if quantity == 0:
            return
        wh = self.warehouses[warehouse_id]
        if wh.operational_status == "INACCESSIBLE":
            raise InventoryError(f"Warehouse {warehouse_id} is INACCESSIBLE")
        avail = wh.undispatched_inventory.get(resource_id, 0.0)
        if quantity > avail + 1e-6:
            raise InventoryError(
                f"Insufficient {resource_id} at {warehouse_id}: requested {quantity}, available {avail}"
            )
        wh.undispatched_inventory[resource_id] = max(0.0, avail - quantity)
        wh.reserved_inventory[resource_id] += quantity

    def confirm_dispatch(
        self,
        dispatch_id: str,
        warehouse_id: str,
        resource_id: str,
        quantity: float,
        from_reserved: bool = False,
    ) -> None:
        """Confirm a simulated dispatch, preventing duplicate dispatch of the same ID."""
        if dispatch_id in self.confirmed_dispatch_ids:
            raise InventoryError(f"Duplicate dispatch prevented for dispatch_id={dispatch_id}")
        if quantity <= 0:
            raise InventoryError(f"Dispatch quantity must be positive, got {quantity}")
        wh = self.warehouses[warehouse_id]
        if from_reserved:
            res_avail = wh.reserved_inventory.get(resource_id, 0.0)
            if quantity > res_avail + 1e-6:
                raise InventoryError(
                    f"Reserved {resource_id} at {warehouse_id} insufficient: {quantity} > {res_avail}"
                )
            wh.reserved_inventory[resource_id] = max(0.0, res_avail - quantity)
        else:
            avail = self.get_available_stock(warehouse_id, resource_id)
            if quantity > avail + 1e-6:
                raise InventoryError(
                    f"Undispatched {resource_id} at {warehouse_id} insufficient: {quantity} > {avail}"
                )
            wh.undispatched_inventory[resource_id] = max(0.0, avail - quantity)

        wh.in_transit_inventory[resource_id] += quantity
        self.confirmed_dispatch_ids.add(dispatch_id)

    def mark_delivered(self, warehouse_id: str, resource_id: str, quantity: float) -> None:
        """Transition in-transit resources to delivered."""
        wh = self.warehouses[warehouse_id]
        in_transit = wh.in_transit_inventory.get(resource_id, 0.0)
        moved = min(in_transit, max(0.0, quantity))
        wh.in_transit_inventory[resource_id] = max(0.0, in_transit - moved)
        wh.delivered_inventory[resource_id] += moved
