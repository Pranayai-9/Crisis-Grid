import roadNodesRaw from '../../data/varuna-infrastructure/road_nodes.json';
import roadEdgesRaw from '../../data/varuna-infrastructure/road_edges.json';
import { InfraRoadEdge, InfraRoadNode } from './types';

export const INFRA_ROAD_NODES: InfraRoadNode[] = roadNodesRaw as InfraRoadNode[];
export const INFRA_ROAD_EDGES: InfraRoadEdge[] = roadEdgesRaw as InfraRoadEdge[];

export interface GraphRouteResult {
  id: string;
  label: string;
  fromNodeId: string;
  toNodeId: string;
  reachable: boolean;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  totalDistanceMeters: number;
  estimatedMinutes: number;
}

export interface LiveEdgeState {
  status: 'OPEN' | 'AT_RISK' | 'BLOCKED';
  floodDepth: number;
}

/**
 * Dijkstra shortest hazard-aware travel-time path over the Varuna road graph.
 * Strictly excludes BLOCKED edges and failed bridges.
 * Cost: C_e = T_e + P_hazard + P_traffic
 */
export function findShortestRoute(
  fromNodeId: string,
  toNodeId: string,
  edgeStates: Map<string, LiveEdgeState>,
  failedBridgeIds: Set<string>,
  routeId = 'ROUTE',
  label = 'Emergency Route'
): GraphRouteResult {
  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevEdge = new Map<string, InfraRoadEdge>();
  const visited = new Set<string>();

  for (const n of INFRA_ROAD_NODES) {
    dist.set(n.id, Infinity);
  }
  dist.set(fromNodeId, 0);

  // Build adjacency list respecting oneWay & blocked/failed bridge exclusions
  const adj = new Map<string, Array<{ nextId: string; edge: InfraRoadEdge; cost: number }>>();
  for (const edge of INFRA_ROAD_EDGES) {
    const cost = edgeTravelMinutes(edge, edgeStates.get(edge.id), failedBridgeIds);
    if (!Number.isFinite(cost)) continue;

    if (!adj.has(edge.startNodeId)) adj.set(edge.startNodeId, []);
    adj.get(edge.startNodeId)!.push({ nextId: edge.endNodeId, edge, cost });

    if (!edge.oneWay) {
      if (!adj.has(edge.endNodeId)) adj.set(edge.endNodeId, []);
      adj.get(edge.endNodeId)!.push({ nextId: edge.startNodeId, edge, cost });
    }
  }

  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (u === null || u === toNodeId || best === Infinity) break;
    visited.add(u);

    const neighbors = adj.get(u) ?? [];
    for (const { nextId, edge, cost } of neighbors) {
      if (visited.has(nextId)) continue;
      const alt = best + cost;
      if (alt < (dist.get(nextId) ?? Infinity)) {
        dist.set(nextId, alt);
        prevNode.set(nextId, u);
        prevEdge.set(nextId, edge);
      }
    }
  }

  const totalCost = dist.get(toNodeId) ?? Infinity;
  if (!Number.isFinite(totalCost)) {
    return {
      id: routeId,
      label,
      fromNodeId,
      toNodeId,
      reachable: false,
      pathNodeIds: [],
      pathEdgeIds: [],
      totalDistanceMeters: 0,
      estimatedMinutes: Infinity
    };
  }

  const pathNodeIds: string[] = [];
  const pathEdgeIds: string[] = [];
  let curr: string | undefined = toNodeId;
  while (curr) {
    pathNodeIds.unshift(curr);
    const e = prevEdge.get(curr);
    if (e) pathEdgeIds.unshift(e.id);
    curr = prevNode.get(curr);
  }

  const edgeMap = new Map(INFRA_ROAD_EDGES.map((e) => [e.id, e]));
  const totalDistanceMeters = pathEdgeIds.reduce(
    (sum, eid) => sum + (edgeMap.get(eid)?.distanceMeters ?? 0),
    0
  );

  return {
    id: routeId,
    label,
    fromNodeId,
    toNodeId,
    reachable: true,
    pathNodeIds,
    pathEdgeIds,
    totalDistanceMeters,
    estimatedMinutes: Number(totalCost.toFixed(1))
  };
}

/**
 * Computes live emergency dispatch routes from Warehouses & Fire Station to Hospitals.
 */
export function computeLiveEmergencyRoutes(
  edgeStates: Map<string, LiveEdgeState>,
  failedBridgeIds: Set<string>
): GraphRouteResult[] {
  const pairs = [
    { id: 'RT_W3_H1', label: 'W3 East Hub → H1 Central Hospital', from: 'N_ACC_W3', to: 'N_ACC_H1' },
    { id: 'RT_W1_H1', label: 'W1 West Hub → H1 Central Hospital', from: 'N_ACC_W1', to: 'N_ACC_H1' },
    { id: 'RT_FRS_H5', label: 'FRS_1 Fire HQ → H5 Madhavpur', from: 'N_ACC_FRS_1', to: 'N_ACC_H5' }
  ];

  return pairs.map((p) =>
    findShortestRoute(p.from, p.to, edgeStates, failedBridgeIds, p.id, p.label)
  );
}

export interface SettlementNetworkReport {
  settlementId: string;
  settlementName: string;
  nearestHospital: GraphRouteResult | null;
  nearestShelter: GraphRouteResult | null;
  nearestWarehouse: GraphRouteResult | null;
  isolated: boolean;
}

const HOSPITAL_ACCESS_NODES = ['N_ACC_H1', 'N_ACC_H2', 'N_ACC_H3', 'N_ACC_H4', 'N_ACC_H5'];
const SHELTER_ACCESS_NODES = ['N_ACC_S1', 'N_ACC_S2', 'N_ACC_S3', 'N_ACC_S4', 'N_ACC_S5', 'N_ACC_S6', 'N_ACC_S7'];
const WAREHOUSE_ACCESS_NODES = ['N_ACC_W1', 'N_ACC_W2', 'N_ACC_W3'];

export function findNearestFacilityRoute(
  fromNodeId: string,
  candidateNodeIds: string[],
  categoryLabel: string,
  edgeStates: Map<string, LiveEdgeState>,
  failedBridgeIds: Set<string>
): GraphRouteResult | null {
  let best: GraphRouteResult | null = null;
  for (const targetId of candidateNodeIds) {
    const facilityCode = targetId.replace('N_ACC_', '');
    const res = findShortestRoute(
      fromNodeId,
      targetId,
      edgeStates,
      failedBridgeIds,
      `NEAR_${categoryLabel}_${facilityCode}`,
      `Nearest ${categoryLabel}: ${facilityCode}`
    );
    if (res.reachable && (!best || res.estimatedMinutes < best.estimatedMinutes)) {
      best = res;
    }
  }
  return best;
}

export function analyzeSettlementNetwork(
  settlementId: string,
  settlementName: string,
  startNodeId: string,
  edgeStates: Map<string, LiveEdgeState>,
  failedBridgeIds: Set<string>
): SettlementNetworkReport {
  const nearestHospital = findNearestFacilityRoute(
    startNodeId,
    HOSPITAL_ACCESS_NODES,
    'Hospital',
    edgeStates,
    failedBridgeIds
  );
  const nearestShelter = findNearestFacilityRoute(
    startNodeId,
    SHELTER_ACCESS_NODES,
    'Shelter',
    edgeStates,
    failedBridgeIds
  );
  const nearestWarehouse = findNearestFacilityRoute(
    startNodeId,
    WAREHOUSE_ACCESS_NODES,
    'Warehouse',
    edgeStates,
    failedBridgeIds
  );

  return {
    settlementId,
    settlementName,
    nearestHospital,
    nearestShelter,
    nearestWarehouse,
    isolated: !nearestHospital && !nearestShelter && !nearestWarehouse
  };
}

export function edgeTravelMinutes(edge: InfraRoadEdge, live: LiveEdgeState | undefined, failedBridgeIds: Set<string>): number {
  if (edge.bridgeId && failedBridgeIds.has(edge.bridgeId)) return Infinity;
  const status = live?.status ?? edge.status;
  if (status === 'BLOCKED') return Infinity;

  const floodDepth = live?.floodDepth ?? edge.floodDepth;
  const baseTimeMin = (edge.distanceMeters / 1000 / edge.baseSpeedKmh) * 60;
  const hazardPenalty = status === 'AT_RISK' ? baseTimeMin * 0.85 + floodDepth * 4 : 0;
  const trafficPenalty = edge.roadClass === 'TERTIARY' ? 0.3 : 0;
  return baseTimeMin + hazardPenalty + trafficPenalty;
}
