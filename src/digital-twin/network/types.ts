export type RoadClass =
  | 'HIGHWAY'
  | 'STATE_HIGHWAY'
  | 'ARTERIAL'
  | 'SECONDARY'
  | 'TERTIARY'
  | 'RURAL'
  | 'SERVICE';

export type RoadNodeType =
  | 'INTERSECTION'
  | 'BRIDGE_ENTRY'
  | 'BRIDGE_EXIT'
  | 'ROAD_ENDPOINT'
  | 'FACILITY_ACCESS';

export interface InfraRoadNode {
  id: string;
  name: string;
  position: { x: number; y: number; z: number };
  nodeType: RoadNodeType;
  zoneId: string;
  facilityId?: string;
}

export interface InfraRoadEdge {
  id: string;
  name: string;
  startNodeId: string;
  endNodeId: string;
  geometry: Array<{ x: number; y: number; z: number }>;
  roadClass: RoadClass;
  laneCount: number;
  widthMeters: number;
  distanceMeters: number;
  baseSpeedKmh: number;
  surfaceType: 'ASPHALT' | 'CONCRETE' | 'GRAVEL';
  gradient: number;
  oneWay: boolean;
  status: 'OPEN' | 'AT_RISK' | 'BLOCKED';
  floodDepth: number;
  bridgeId?: string;
  zoneId: string;
}

export type BuildingType =
  | 'RESIDENTIAL'
  | 'COMMERCIAL'
  | 'INDUSTRIAL'
  | 'ADMINISTRATIVE'
  | 'HEALTHCARE'
  | 'EDUCATIONAL';

export interface BuildingAsset {
  id: string;
  zoneId: string;
  footprint: number[][];
  center: [number, number, number];
  width: number;
  depth: number;
  rotY: number;
  buildingType: BuildingType;
  floors: number;
  heightMeters: number;
  occupancyEstimate: number;
  floodExposure: number;
  structuralStatus: 'NORMAL' | 'AT_RISK' | 'DAMAGED';
  criticality: number;
}

export interface InfraBridgeAsset {
  id: string;
  name: string;
  zoneId: string;
  edgeId: string;
  entryNodeId: string;
  exitNodeId: string;
  position: [number, number, number];
  widthMeters: number;
  lengthMeters: number;
  angleRad: number;
  floodThresholdY: number;
  piersCount: number;
  status: 'OPEN' | 'AT_RISK' | 'BLOCKED';
}

export type DrainageAssetType =
  | 'PRIMARY_CHANNEL'
  | 'SECONDARY_CHANNEL'
  | 'STORM_DRAIN'
  | 'CULVERT'
  | 'RETENTION_POND'
  | 'PUMP_STATION'
  | 'EMBANKMENT';

export interface DrainageNode {
  id: string;
  name: string;
  assetType: DrainageAssetType;
  zoneId: string;
  position: [number, number, number];
  capacityM3s: number;
  blockagePct: number;
  status: 'OPERATIONAL' | 'DEGRADED' | 'OVERWHELMED';
}

export interface DrainageEdge {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  channelType: 'PRIMARY_CHANNEL' | 'SECONDARY_CHANNEL' | 'STORM_DRAIN';
  widthMeters: number;
  capacityM3s: number;
  geometry: Array<{ x: number; y: number; z: number }>;
  zoneId: string;
}
