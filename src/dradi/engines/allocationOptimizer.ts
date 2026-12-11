import {
  findShortestRoute,
  LiveEdgeState
} from '../../digital-twin/network/routingEngine';
import {
  CommodityId,
  DradiAssignment,
  DradiPlan,
  EmergencyResource,
  WarehouseInventory,
  ZoneDemand
} from '../types';
import { filterEligibleResources } from './eligibilityFilter';
import { validateDradiPlan } from './planValidator';

const PRIORITY_TIER: Record<ZoneDemand['priority'], number> = {
  CRITICAL: 4,
  HIGH: 3,
  MODERATE: 2,
  LOW: 1
};

/**
 * Engine 3: Lexicographic Priority-Tiered DRADI Optimizer.
 * Solves:
 *  A. Discrete Emergency Response-Unit Assignment (Rescue Boats, Ambulances, Rescue/Medical Teams)
 *  B. Divisible Relief-Material Min-Cost Flow (Warehouse W1/W2/W3 -> Zones Z1-Z5)
 *  C. Graph-based Route Calculation (Dijkstra excluding blocked edges/bridges)
 */
export function solveDradiAllocation(params: {
  planId: string;
  simulationTime: number;
  roadGraphVersion: number;
  demands: ZoneDemand[];
  resources: EmergencyResource[];
  warehouses: WarehouseInventory[];
  edgeStates: Map<string, LiveEdgeState>;
  failedBridgeIds: Set<string>;
  policy?: 'dradi' | 'nearest' | 'priority-greedy';
  previousAssignments?: DradiAssignment[];
}): DradiPlan {
  const {
    planId,
    simulationTime,
    roadGraphVersion,
    demands,
    resources,
    warehouses,
    edgeStates,
    failedBridgeIds,
    previousAssignments = []
  } = params;

  const assignments: DradiAssignment[] = [];
  const assignedResourceIds = new Set<string>();
  const prevByTarget = new Map(
    previousAssignments.map((a) => [`${a.resourceId}_${a.destinationZoneCode}`, a])
  );

  // Clone warehouse stock so available & reserved stay strictly bounded
  const stockPool = new Map<string, Record<CommodityId, number>>();
  for (const w of warehouses) {
    const rec: Record<CommodityId, number> = { WATER_L: 0, FOOD_KITS: 0, MEDICAL_KITS: 0 };
    for (const c of w.commodities) {
      rec[c.commodityId] = Math.max(0, c.availableQuantity - c.reservedQuantity);
    }
    stockPool.set(w.warehouseId, rec);
  }

  // Sort demands lexicographically: Critical priority first, then highest outstanding demand
  const sortedDemands = [...demands].sort((a, b) => {
    if (params.policy === 'nearest') return a.zoneCode.localeCompare(b.zoneCode);
    const tierDiff = PRIORITY_TIER[b.priority] - PRIORITY_TIER[a.priority];
    if (tierDiff !== 0) return tierDiff;
    return b.outstandingQuantity - a.outstandingQuantity;
  });

  const unmetRequirements: DradiPlan['unmetRequirements'] = [];
  const warnings: string[] = [];

  // A. Discrete Response-Unit Assignment (RESCUE & MEDICAL)
  const unitDemands = sortedDemands.filter(
    (d) => d.demandType === 'RESCUE' || d.demandType === 'MEDICAL'
  );

  for (const dem of unitDemands) {
    const candidates = filterEligibleResources(
      resources,
      dem.demandType,
      dem.targetNodeId,
      edgeStates,
      failedBridgeIds,
      assignedResourceIds
    );

    // Apply reassignment stability preference (lambda bonus if same assignment held previously)
    candidates.sort((a, b) => {
      const aPrev = prevByTarget.has(`${a.resource.resourceId}_${dem.zoneCode}`) ? -2.0 : 0;
      const bPrev = prevByTarget.has(`${b.resource.resourceId}_${dem.zoneCode}`) ? -2.0 : 0;
      return a.route.estimatedMinutes + aPrev - (b.route.estimatedMinutes + bPrev);
    });

    let served = 0;
    const maxUnitsForDemand = params.policy === 'priority-greedy' ? dem.outstandingQuantity : Math.min(2, dem.outstandingQuantity);

    for (const cand of candidates) {
      if (served >= maxUnitsForDemand) break;
      assignedResourceIds.add(cand.resource.resourceId);
      served += 1;

      assignments.push({
        demandId: dem.demandId,
        assignmentId: `ASN_${dem.zoneCode}_${cand.resource.resourceId}`,
        kind: 'UNIT_DISPATCH',
        resourceId: cand.resource.resourceId,
        resourceCallsign: cand.resource.callsign,
        resourceType: cand.resource.resourceType,
        sourceLabel: cand.resource.currentLocation,
        sourceNodeId: cand.resource.currentNodeId,
        destinationZoneCode: dem.zoneCode,
        destinationZoneId: dem.zoneId,
        destinationNodeId: dem.targetNodeId,
        quantity: 1,
        unitLabel: cand.resource.resourceType.replace('_', ' ').toLowerCase(),
        priority: dem.priority,
        etaMinutes: cand.route.estimatedMinutes,
        distanceMeters: cand.route.totalDistanceMeters,
        pathNodeIds: cand.route.pathNodeIds,
        pathEdgeIds: cand.route.pathEdgeIds,
        status: 'PROPOSED',
        explanation: [
          `Priority ${dem.priority} ${dem.demandType} demand in ${dem.zoneCode} (Observed: ${dem.observedDemand}, Forecast: ${dem.forecastDemand})`,
          `Matched ${cand.resource.callsign} (${cand.resource.capabilities.join(', ')})`,
          `Feasible graph route in ${cand.route.estimatedMinutes} min (${(cand.route.totalDistanceMeters / 1000).toFixed(1)} km)`
        ]
      });
    }

    dem.fulfilledQuantity = served;
    dem.outstandingQuantity = Math.max(0, dem.requestedQuantity - served);
    if (dem.outstandingQuantity > 0) {
      unmetRequirements.push({
        zoneCode: dem.zoneCode,
        demandType: dem.demandType,
        shortfall: dem.outstandingQuantity,
        priority: dem.priority
      });
    }
  }

  // B. Relief-Material Min-Cost Flow (WATER & FOOD from W1, W2, W3)
  const commodityDemands = sortedDemands.filter(
    (d) => d.demandType === 'WATER' || d.demandType === 'FOOD'
  );

  for (const dem of commodityDemands) {
    const commId: CommodityId = dem.demandType === 'WATER' ? 'WATER_L' : 'FOOD_KITS';
    const unitLabel = dem.demandType === 'WATER' ? 'L water' : 'food kits';

    // Rank warehouses by shortest feasible travel time to zone
    const whOptions = warehouses
      .map((w) => {
        const avail = stockPool.get(w.warehouseId)?.[commId] ?? 0;
        const route = findShortestRoute(
          w.nodeId,
          dem.targetNodeId,
          edgeStates,
          failedBridgeIds,
          `MCF_${w.warehouseId}_${dem.zoneCode}`,
          `${w.warehouseId} → ${dem.zoneCode}`
        );
        return { warehouse: w, avail, route };
      })
      .filter((o) => o.avail > 0 && o.route.reachable)
      .sort((a, b) => a.route.estimatedMinutes - b.route.estimatedMinutes);

    let remaining = dem.outstandingQuantity;
    // Cap per-zone shipment to 80% in shortage to preserve equity across zones
    const equityCap = params.policy === 'priority-greedy' ? dem.requestedQuantity : Math.round(dem.requestedQuantity * 0.85);
    let fulfilled = 0;

    for (const opt of whOptions) {
      if (remaining <= 0 || fulfilled >= equityCap) break;
      const sendQty = Math.min(remaining, opt.avail, equityCap - fulfilled);
      if (sendQty <= 0) continue;

      const pool = stockPool.get(opt.warehouse.warehouseId)!;
      pool[commId] -= sendQty;
      remaining -= sendQty;
      fulfilled += sendQty;

      const truck =
        resources.find(
          (r) =>
            r.resourceType === 'SUPPLY_VEHICLE' &&
            r.currentNodeId === opt.warehouse.nodeId
        ) ?? resources.find((r) => r.resourceType === 'SUPPLY_VEHICLE')!;

      assignments.push({
        demandId: dem.demandId,
        assignmentId: `FLOW_${dem.zoneCode}_${opt.warehouse.warehouseId}_${commId}`,
        kind: 'COMMODITY_FLOW',
        resourceId: truck.resourceId,
        resourceCallsign: truck.callsign,
        resourceType: 'SUPPLY_VEHICLE',
        sourceLabel: opt.warehouse.name,
        sourceNodeId: opt.warehouse.nodeId,
        destinationZoneCode: dem.zoneCode,
        destinationZoneId: dem.zoneId,
        destinationNodeId: dem.targetNodeId,
        quantity: sendQty,
        unitLabel,
        priority: dem.priority,
        etaMinutes: opt.route.estimatedMinutes,
        distanceMeters: opt.route.totalDistanceMeters,
        pathNodeIds: opt.route.pathNodeIds,
        pathEdgeIds: opt.route.pathEdgeIds,
        status: 'PROPOSED',
        explanation: [
          `Nearest feasible shipment from ${opt.warehouse.warehouseId} to ${dem.zoneCode} (${dem.priority})`,
          `Dispatched ${sendQty.toLocaleString()} ${unitLabel} via ${truck.callsign}`,
          `Shortest feasible path: ${opt.route.estimatedMinutes} min (${(opt.route.totalDistanceMeters / 1000).toFixed(1)} km)`
        ]
      });
    }

    dem.fulfilledQuantity = fulfilled;
    dem.outstandingQuantity = Math.max(0, dem.requestedQuantity - fulfilled);
    if (dem.outstandingQuantity > 0) {
      unmetRequirements.push({
        zoneCode: dem.zoneCode,
        demandType: dem.demandType,
        shortfall: dem.outstandingQuantity,
        priority: dem.priority
      });
    }
  }

  // Summary & Equity Dispersion
  const criticalDemands = demands.filter((d) => d.priority === 'CRITICAL').length;
  const fulfilledCriticalDemands = demands.filter(
    (d) => d.priority === 'CRITICAL' && d.fulfilledQuantity > 0
  ).length;
  const fulfilledTotalDemands = demands.filter((d) => d.fulfilledQuantity > 0).length;

  const zoneUnmetRates = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'].map((zc) => {
    const zDem = demands.filter((d) => d.zoneCode === zc);
    const req = zDem.reduce((s, d) => s + d.requestedQuantity, 0);
    const out = zDem.reduce((s, d) => s + d.outstandingQuantity, 0);
    return req > 0 ? out / req : 0;
  });
  const fairnessDispersion = Number(
    (Math.max(...zoneUnmetRates) - Math.min(...zoneUnmetRates)).toFixed(3)
  );

  const avgEtaMinutes =
    assignments.length > 0
      ? Number(
          (
            assignments.reduce((s, a) => s + a.etaMinutes, 0) / assignments.length
          ).toFixed(1)
        )
      : 0;

  if (failedBridgeIds.size > 0) {
    warnings.push(
      `Network Disruption Active: Bridge(s) ${[...failedBridgeIds].join(', ')} excluded from routing`
    );
  }

  const draftPlan: DradiPlan = {
    planId,
    status: unmetRequirements.length === 0 ? 'FEASIBLE' : 'PARTIAL',
    simulationTime,
    roadGraphVersion,
    summary: {
      criticalDemands,
      fulfilledCriticalDemands,
      totalDemands: demands.length,
      fulfilledTotalDemands,
      unmetDemands: unmetRequirements.length,
      fairnessDispersion,
      avgEtaMinutes
    },
    assignments,
    unmetRequirements,
    warnings,
    validationPassed: true
  };

  const validation = validateDradiPlan(draftPlan, warehouses, edgeStates, failedBridgeIds);
  draftPlan.validationPassed = validation.valid;
  if (!validation.valid) {
    draftPlan.status = 'INFEASIBLE';
    draftPlan.warnings.push(...validation.violations);
  }

  return draftPlan;
}
