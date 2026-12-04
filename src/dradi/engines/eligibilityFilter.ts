import {
  findShortestRoute,
  GraphRouteResult,
  LiveEdgeState
} from '../../digital-twin/network/routingEngine';
import { DemandType, EmergencyResource } from '../types';

const REQUIRED_CAPABILITIES: Record<DemandType, string[]> = {
  RESCUE: ['WATER_RESCUE', 'URBAN_RESCUE'],
  EVACUATION: ['EVACUATION', 'WATER_RESCUE'],
  MEDICAL: ['MEDICAL_EVAC', 'TRAUMA_CARE'],
  WATER: ['CARGO_DELIVERY'],
  FOOD: ['CARGO_DELIVERY'],
  SHELTER: ['EVACUATION', 'URBAN_RESCUE']
};

export interface EligibleCandidate {
  resource: EmergencyResource;
  route: GraphRouteResult;
}

/**
 * Engine 2: Resource Eligibility Filter.
 * Filters discrete resources by capability, AVAILABLE status, and feasible road-graph route.
 */
export function filterEligibleResources(
  resources: EmergencyResource[],
  demandType: DemandType,
  targetNodeId: string,
  edgeStates: Map<string, LiveEdgeState>,
  failedBridgeIds: Set<string>,
  alreadyAssignedIds: Set<string>
): EligibleCandidate[] {
  const neededCaps = REQUIRED_CAPABILITIES[demandType] ?? [];
  const candidates: EligibleCandidate[] = [];

  for (const res of resources) {
    if (res.status !== 'AVAILABLE') continue;
    if (alreadyAssignedIds.has(res.resourceId)) continue;

    const hasCap = res.capabilities.some((c) => neededCaps.includes(c));
    if (!hasCap) continue;

    const route = findShortestRoute(
      res.currentNodeId,
      targetNodeId,
      edgeStates,
      failedBridgeIds,
      `CAND_${res.resourceId}_${targetNodeId}`,
      `${res.callsign} → ${targetNodeId}`
    );

    if (route.reachable) {
      candidates.push({ resource: res, route });
    }
  }

  // Sort by fastest feasible ETA
  candidates.sort((a, b) => a.route.estimatedMinutes - b.route.estimatedMinutes);
  return candidates;
}
