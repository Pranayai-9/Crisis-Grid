# CrisisGrid — Resource Optimization Architecture (Phase 2)

## 1. Data Flow

```
SIMULATION STATE (Z1..Z5 hydrology, population, roads, facilities)
       |
       v
RISK PRIORITY OUTPUT (Phase 1 predict_zone_risk -> 0..100 scores & ranks)
       |
       v
RESOURCE DEMAND ESTIMATION (backend/optimization/demand.py)
       |
       v
WAREHOUSE INVENTORY (backend/optimization/inventory.py -> W1, W2, W3)
       |
       v
ROAD NETWORK ANALYSIS (backend/optimization/routing.py -> NetworkX + NH-27/Ring Road East)
       |
       v
OPTIMIZATION SOLVER (backend/optimization/solver.py -> Mixed-Integer Linear Program)
       |
       v
DISPATCH AND ROUTE RECOMMENDATIONS (backend/optimization/dispatch.py)
```

## 2. Warehouses & Road Graph Integration
- **Warehouses:** Reuses the 3 canonical Varuna warehouses:
  - `W1` (`wh-1`, Greenfield Logistics Hub, Zone `Z3`, graph node `N_W1`)
  - `W2` (`wh-2`, Warehouse & Resource Depot South, Zone `Z4`, graph node `N_W2`)
  - `W3` (`wh-3`, East Industrial Port Warehouse, Zone `Z5`, graph node `N_W3`)
- **Road Network:** Modeled as a NetworkX weighted graph connecting warehouses, intersections, and all 5 zone delivery hubs (`Z1`..`Z5`).
  - **NH-27 Closure Rule:** When `NH-27` inundation depth reaches `>= 110 cm`, `NH-27` is marked `INACCESSIBLE` and removed from the active routing graph; shortest-path routing dynamically evaluates **Ring Road East** and other passable corridors.

## 3. Allocation Lifecycle
1. **Proposed Allocation:** Solver output `X[w,z,r]`.
2. **Reserved Allocation:** Stock reserved in `WarehouseInventoryManager` (prevents double-counting).
3. **Simulated Dispatched Allocation:** Confirmed dispatch decrements undispatched stock and records in-transit quantities.
4. **Delivered Allocation:** Marks arrival at destination zone.
5. **Reset:** Restores initial synthetic warehouse inventories.
