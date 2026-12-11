import { INFRA_ROAD_EDGES, edgeTravelMinutes } from '../../src/digital-twin/network/routingEngine';
import { solveDradiAllocation } from '../../src/dradi/engines/allocationOptimizer';
import type { BaselineMetricRow, DradiPlan } from '../../src/dradi/types';

type Inputs = Parameters<typeof solveDradiAllocation>[0];
const edgeById = new Map(INFRA_ROAD_EDGES.map(edge => [edge.id, edge]));
const weights = { CRITICAL: 4, HIGH: 3, MODERATE: 2, LOW: 1 };

function measure(strategy: string, plan: Pick<DradiPlan, 'assignments'>, live: Inputs): BaselineMetricRow {
  const delivered = new Map<string, number>();
  let feasible = 0;
  let totalMinutes = 0;
  let arrivals = 0;
  const stock = new Map<string, number>();
  for (const depot of live.warehouses) {
    for (const item of depot.commodities) stock.set(depot.nodeId+'_'+item.commodityId, item.availableQuantity - item.reservedQuantity);
  }
  for (const a of plan.assignments) {
    let minutes = 0;
    for (const id of a.pathEdgeIds) {
      const edge = edgeById.get(id)!;
      minutes += edgeTravelMinutes(edge, live.edgeStates.get(id), live.failedBridgeIds);
    }
    if (!Number.isFinite(minutes)) continue;
    feasible++;
    if (a.kind === 'COMMODITY_FLOW') {
      const commodity = a.unitLabel === 'L water' ? 'WATER_L' : 'FOOD_KITS';
      const key = a.sourceNodeId + '_' + commodity;
      const available = stock.get(key) ?? 0;
      if (a.quantity > available) continue;
      stock.set(key, available - a.quantity);
    }
    arrivals++;
    totalMinutes += minutes;
    delivered.set(a.demandId, (delivered.get(a.demandId) ?? 0) + a.quantity);
  }
  const critical = live.demands.filter(d => d.priority === 'CRITICAL' && d.requestedQuantity > 0);
  const servedFraction = (d: Inputs['demands'][number]) => Math.min(1, (delivered.get(d.demandId) ?? 0) / d.requestedQuantity);
  let weightedUnmet = 0;
  const rates = new Map<string, number[]>();
  for (const d of live.demands.filter(d => d.requestedQuantity > 0)) {
    const unmet = 1 - servedFraction(d);
    weightedUnmet += weights[d.priority] * unmet;
    rates.set(d.zoneCode, [...(rates.get(d.zoneCode) ?? []), unmet]);
  }
  const means = [...rates.values()].map(arr => arr.reduce((a,b) => a+b, 0) / arr.length);
  const round = (n: number) => Number(n.toFixed(3));
  return {
    strategy,
    criticalFulfillmentPct: critical.length ? round(100 * critical.reduce((sum,d) => sum + servedFraction(d), 0) / critical.length) : null,
    weightedUnmetDemand: round(weightedUnmet),
    fairnessDispersion: means.length ? round(Math.max(...means) - Math.min(...means)) : 0,
    avgResponseTimeMin: arrivals ? round(totalMinutes / arrivals) : null,
    routeFeasibilityPct: plan.assignments.length ? round(100 * feasible / plan.assignments.length) : null
  };
}

export function comparePlans(live: Inputs, dynamic: DradiPlan, previous?: Pick<DradiPlan, 'assignments'>) {
  const execute = (overrides: Partial<Inputs>) => solveDradiAllocation({
    ...live, ...overrides, demands: live.demands.map(d => ({ ...d }))
  });
  const staticPlan = previous ?? execute({edgeStates: new Map(INFRA_ROAD_EDGES.map(e => [e.id, {status:'OPEN', floodDepth:0}])), failedBridgeIds: new Set()});
  return [
    measure('Nearest available (zone order)', execute({ policy: 'nearest' }), live),
    measure('Priority greedy (uncapped)', execute({ policy: 'priority-greedy' }), live),
    measure(previous ? 'Previous plan (no replan)' : 'Static dry-route plan', staticPlan, live),
    measure('DRADI dynamic', dynamic, live)
  ];
}
