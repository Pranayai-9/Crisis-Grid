import { INFRA_ROAD_EDGES, LiveEdgeState } from '../../digital-twin/network/routingEngine';
import { DradiPlan, WarehouseInventory } from '../types';

export interface PlanValidationResult {
  valid: boolean;
  violations: string[];
}

/**
 * Engine 4: Hard-Constraint Plan Validator.
 * Verifies:
 *  - Discrete response units are not double-booked.
 *  - Warehouse commodity shipments do not exceed available stock.
 *  - Routes do not traverse BLOCKED roads or failed bridges.
 */
export function validateDradiPlan(
  plan: DradiPlan,
  warehouses: WarehouseInventory[],
  edgeStates: Map<string, LiveEdgeState>,
  failedBridgeIds: Set<string>
): PlanValidationResult {
  const violations: string[] = [];
  const edgeMap = new Map(INFRA_ROAD_EDGES.map((e) => [e.id, e]));

  // 1. No double-booked discrete units
  const seenUnits = new Set<string>();
  for (const a of plan.assignments) {
    if (a.kind === 'UNIT_DISPATCH') {
      if (seenUnits.has(a.resourceId)) {
        violations.push(`Double-booked unit ${a.resourceId}`);
      }
      seenUnits.add(a.resourceId);
    }
  }

  // 2. No blocked edges or failed bridges
  for (const a of plan.assignments) {
    for (const eid of a.pathEdgeIds) {
      const edge = edgeMap.get(eid);
      const live = edgeStates.get(eid);
      if (live?.status === 'BLOCKED') {
        violations.push(`Assignment ${a.assignmentId} crosses blocked edge ${eid}`);
      }
      if (edge?.bridgeId && failedBridgeIds.has(edge.bridgeId)) {
        violations.push(`Assignment ${a.assignmentId} crosses failed bridge ${edge.bridgeId}`);
      }
    }
  }

  // 3. Warehouse stock cap check
  const whTotals = new Map<string, number>();
  for (const a of plan.assignments) {
    if (a.kind === 'COMMODITY_FLOW') {
      const key = `${a.sourceNodeId}_${a.unitLabel}`;
      whTotals.set(key, (whTotals.get(key) ?? 0) + a.quantity);
    }
  }
  for (const w of warehouses) {
    for (const c of w.commodities) {
      const unitLabel =
        c.commodityId === 'WATER_L'
          ? 'L water'
          : c.commodityId === 'FOOD_KITS'
          ? 'food kits'
          : 'medical kits';
      const sent = whTotals.get(`${w.nodeId}_${unitLabel}`) ?? 0;
      if (sent > c.availableQuantity) {
        violations.push(`Warehouse ${w.warehouseId} over-allocated ${c.commodityId}: ${sent} > ${c.availableQuantity}`);
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations
  };
}
