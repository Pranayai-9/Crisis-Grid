import { INFRA_ROAD_EDGES, INFRA_ROAD_NODES, type LiveEdgeState } from '../../src/digital-twin/network/routingEngine';
import { INITIAL_DRADI_RESOURCES, INITIAL_DRADI_WAREHOUSES } from '../../src/dradi/varunaDradiData';
import { estimateZoneDemands } from '../../src/dradi/engines/demandEstimator';
import { solveDradiAllocation } from '../../src/dradi/engines/allocationOptimizer';
import { replanAfterDisruption } from '../../src/dradi/engines/replanningEngine';
import { comparePlans } from './baselines';
import type { DradiAssignment } from '../../src/dradi/types';
import type { Zone, Incident } from '../../src/types';

export interface Snapshot {
  zones: Zone[];
  incidents: Incident[];
  simulationTime: number;
  rainfall: number;
  version: number;
  failedBridges: string[];
  edges?: [string, LiveEdgeState][];
  unavailable: string[];
  highwayClosed: boolean;
  southAtRisk: boolean;
}

function inputs(state: Snapshot) {
  const failedBridgeIds = new Set(state.failedBridges);
  const nodes = new Map(INFRA_ROAD_NODES.map(n => [n.id, n]));
  const edgeStates = new Map<string, LiveEdgeState>();
  for (const e of INFRA_ROAD_EDGES) {
    const south = nodes.get(e.startNodeId)!.position.z > 18;
    const blocked = failedBridgeIds.has(e.bridgeId) || (state.highwayClosed && e.roadClass === 'STATE_HIGHWAY');
    const status = blocked ? 'BLOCKED' : south && state.southAtRisk ? 'AT_RISK' : 'OPEN';
    edgeStates.set(e.id, {status, floodDepth: status === 'OPEN' ? 0 : 0.4});
  }
  for (const [id, condition] of state.edges ?? []) edgeStates.set(id, condition);
  const warehouses = INITIAL_DRADI_WAREHOUSES.map(w => state.unavailable.includes(w.warehouseId)
    ? {...w, commodities:w.commodities.map(c => ({...c, availableQuantity:0}))} : w);
  return {
    planId: 'PLAN_' + String(state.version).padStart(4, '0'), simulationTime:state.simulationTime,
    roadGraphVersion:state.version, edgeStates, failedBridgeIds, warehouses, resources:INITIAL_DRADI_RESOURCES,
    demands:estimateZoneDemands(state.zones, state.incidents, state.simulationTime, state.rainfall)
  };
}

export function planDetail(state: Snapshot, previous?: Snapshot, event?: string, previousAssignments?: DradiAssignment[]) {
  const input = inputs(state);
  const args = {...input, demands:input.demands.map(d => ({...d}))};
  const prior = previousAssignments ? {assignments:previousAssignments} : previous ? solveDradiAllocation(inputs(previous)) : undefined;
  const plan = prior && event
    ? replanAfterDisruption({...args, previousPlan:prior, triggerEvent:event})
    : solveDradiAllocation(args);
  const served = new Map<string, number>();
  for (const a of plan.assignments) served.set(a.demandId, (served.get(a.demandId) ?? 0) + a.quantity);
  return {
    plan, baselines:comparePlans(input, plan, prior),
    demands:input.demands.map(d => ({...d, fulfilledQuantity:served.get(d.demandId) ?? 0,
      outstandingQuantity:d.requestedQuantity - (served.get(d.demandId) ?? 0)})),
    blockedEdgesCount:[...input.edgeStates.values()].filter(e => e.status === 'BLOCKED').length
  };
}
