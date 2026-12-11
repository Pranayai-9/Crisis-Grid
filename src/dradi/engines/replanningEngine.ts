import { INFRA_ROAD_EDGES, LiveEdgeState } from '../../digital-twin/network/routingEngine';
import {
  DradiPlan,
  EmergencyResource,
  WarehouseInventory,
  ZoneDemand
} from '../types';
import { solveDradiAllocation } from './allocationOptimizer';

/**
 * Engine 5: Event-Driven Replanning & Baseline Evaluator.
 */
export function replanAfterDisruption(params: {
  previousPlan: Pick<DradiPlan, 'assignments'>;
  triggerEvent: string;
  simulationTime: number;
  roadGraphVersion: number;
  demands: ZoneDemand[];
  resources: EmergencyResource[];
  warehouses: WarehouseInventory[];
  edgeStates: Map<string, LiveEdgeState>;
  failedBridgeIds: Set<string>;
}): DradiPlan {
  const {
    previousPlan,
    triggerEvent,
    simulationTime,
    roadGraphVersion,
    demands,
    resources,
    warehouses,
    edgeStates,
    failedBridgeIds
  } = params;

  const edgeMap = new Map(INFRA_ROAD_EDGES.map((e) => [e.id, e]));

  // Identify which previous assignments became invalid
  const invalidatedAssignmentIds: string[] = [];
  for (const a of previousPlan.assignments) {
    const broken = a.pathEdgeIds.some((eid) => {
      const edge = edgeMap.get(eid);
      const live = edgeStates.get(eid);
      return (
        live?.status === 'BLOCKED' ||
        (edge?.bridgeId ? failedBridgeIds.has(edge.bridgeId) : false)
      );
    });
    const source = warehouses.find(w => w.nodeId === a.sourceNodeId);
    const commodity = a.unitLabel === 'L water' ? 'WATER_L' : 'FOOD_KITS';
    const stock = source?.commodities.find(c => c.commodityId === commodity);
    const shortage = a.kind === 'COMMODITY_FLOW' && (!stock || stock.availableQuantity - stock.reservedQuantity < a.quantity);
    if (broken || shortage) invalidatedAssignmentIds.push(a.assignmentId);
  }

  const revised = solveDradiAllocation({
    planId: `PLAN_${String(roadGraphVersion).padStart(4, '0')}`,
    simulationTime,
    roadGraphVersion,
    demands: demands.map((d) => ({ ...d })),
    resources,
    warehouses,
    edgeStates,
    failedBridgeIds,
    previousAssignments: previousPlan.assignments
  });

  const prevById = new Map(previousPlan.assignments.map((a) => [a.assignmentId, a]));
  const reroutedAssignmentIds: string[] = [];
  let reassignedCount = 0;

  for (const a of revised.assignments) {
    const old = prevById.get(a.assignmentId);
    if (!old) {
      reassignedCount++;
    } else if (old.pathEdgeIds.join(',') !== a.pathEdgeIds.join(',')) {
      reroutedAssignmentIds.push(a.assignmentId);
    }
  }

  revised.replanDiff = {
    triggerEvent,
    simulationTime,
    invalidatedAssignmentIds,
    reroutedAssignmentIds,
    reassignedCount,
    summary: `${triggerEvent}: ${invalidatedAssignmentIds.length} route(s) invalidated, ${reroutedAssignmentIds.length} rerouted around disruption, ${reassignedCount} reassigned.`
  };

  return revised;
}
