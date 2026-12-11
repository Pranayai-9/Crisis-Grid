export type DradiResourceType =
  | 'RESCUE_BOAT'
  | 'AMBULANCE'
  | 'RESCUE_TEAM'
  | 'FIRE_ENGINE'
  | 'SUPPLY_VEHICLE'
  | 'MEDICAL_TEAM';

export type DradiResourceStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'DISPATCHED'
  | 'EN_ROUTE'
  | 'DEPLOYED'
  | 'RETURNING'
  | 'MAINTENANCE'
  | 'UNAVAILABLE';

export interface EmergencyResource {
  resourceId: string;
  callsign: string;
  resourceType: DradiResourceType;
  capabilities: string[];
  currentLocation: string;
  currentNodeId: string;
  zoneId: string;
  capacity: number;
  capacityUnit: string;
  status: DradiResourceStatus;
  assignedMissionId?: string;
  fuelPercent: number;
  lastUpdated: string;
}

export type CommodityId = 'WATER_L' | 'FOOD_KITS' | 'MEDICAL_KITS';

export interface WarehouseCommodityStock {
  commodityId: CommodityId;
  label: string;
  availableQuantity: number;
  reservedQuantity: number;
  unit: string;
}

export interface WarehouseInventory {
  warehouseId: string;
  name: string;
  zoneId: string;
  nodeId: string;
  commodities: WarehouseCommodityStock[];
}

export type DemandType = 'RESCUE' | 'MEDICAL' | 'WATER' | 'FOOD' | 'SHELTER' | 'EVACUATION';

export interface ZoneDemand {
  demandId: string;
  zoneId: string;
  zoneCode: string;
  zoneName: string;
  targetNodeId: string;
  demandType: DemandType;
  observedDemand: number;
  forecastDemand: number;
  requestedQuantity: number;
  fulfilledQuantity: number;
  outstandingQuantity: number;
  priority: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  confidence: number;
  deadlineMinutes: number;
  lastUpdated: string;
}

export type MissionStatus =
  | 'PROPOSED'
  | 'APPROVED'
  | 'DISPATCHED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CLOSED';

export interface DradiAssignment {
  demandId: string;
  assignmentId: string;
  kind: 'UNIT_DISPATCH' | 'COMMODITY_FLOW';
  resourceId: string;
  resourceCallsign: string;
  resourceType: DradiResourceType;
  sourceLabel: string;
  sourceNodeId: string;
  destinationZoneCode: string;
  destinationZoneId: string;
  destinationNodeId: string;
  quantity: number;
  unitLabel: string;
  priority: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  etaMinutes: number;
  distanceMeters: number;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  status: MissionStatus;
  explanation: string[];
}

export interface ReplanDiff {
  triggerEvent: string;
  simulationTime: number;
  invalidatedAssignmentIds: string[];
  reroutedAssignmentIds: string[];
  reassignedCount: number;
  summary: string;
}

export interface DradiPlan {
  planId: string;
  status: 'FEASIBLE' | 'PARTIAL' | 'INFEASIBLE';
  simulationTime: number;
  roadGraphVersion: number;
  summary: {
    criticalDemands: number;
    fulfilledCriticalDemands: number;
    totalDemands: number;
    fulfilledTotalDemands: number;
    unmetDemands: number;
    fairnessDispersion: number;
    avgEtaMinutes: number;
  };
  assignments: DradiAssignment[];
  unmetRequirements: Array<{
    zoneCode: string;
    demandType: DemandType;
    shortfall: number;
    priority: string;
  }>;
  warnings: string[];
  validationPassed: boolean;
  replanDiff?: ReplanDiff;
}

export interface BaselineMetricRow {
  strategy: string;
  criticalFulfillmentPct: number | null;
  weightedUnmetDemand: number;
  avgResponseTimeMin: number | null;
  fairnessDispersion: number;
  routeFeasibilityPct: number | null;
}
