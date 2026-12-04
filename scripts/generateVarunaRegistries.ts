import fs from 'node:fs';
import path from 'node:path';
import { getElevation } from '../src/spatial/elevation';
import { intersectSegmentWithRiver } from '../src/spatial/riverSpline';
import { getZoneAt } from '../src/spatial/zoneUtils';
import { WORLD_CONFIG } from '../src/spatial/worldConfig';

const DATA_DIR = path.resolve(process.cwd(), 'src/data');

// 1. ROAD GRAPH
interface RawNode {
  id: string;
  name: string;
  x: number;
  z: number;
  corridor: 'NH-48' | 'SH-27' | 'FEEDER';
}

const RAW_NODES: RawNode[] = [
  // NH-48 North-South
  { id: 'N_NH48_NORTH', name: 'NH-48 North Gate', x: 36, z: -46, corridor: 'NH-48' },
  { id: 'N_NH48_YASAVALE', name: 'NH-48 Yasavale Junction', x: 20, z: -30, corridor: 'NH-48' },
  { id: 'N_NH48_SRIRAMPUR', name: 'NH-48 Srirampur', x: 18, z: -14, corridor: 'NH-48' },
  { id: 'N_NH48_EAST_JCT', name: 'NH-48 East Logistics Junction', x: 20, z: 2, corridor: 'NH-48' },
  { id: 'N_NH48_EAST_URBAN', name: 'NH-48 East Urban Hub', x: 22, z: 12, corridor: 'NH-48' },
  { id: 'N_NH48_MADHAVPUR', name: 'NH-48 Madhavpur', x: 30, z: 22, corridor: 'NH-48' },
  { id: 'N_NH48_SOUTH_DELTA', name: 'NH-48 South Delta Junction', x: 16, z: 36, corridor: 'NH-48' },

  // SH-27 West-East
  { id: 'N_SH27_WEST', name: 'SH-27 West Entry', x: -56, z: 18, corridor: 'SH-27' },
  { id: 'N_SH27_GREENFIELD', name: 'SH-27 Greenfield Industrial', x: -30, z: 10, corridor: 'SH-27' },
  { id: 'N_SH27_VARUNAPUR_W', name: 'SH-27 Varunapur West', x: -10, z: 6, corridor: 'SH-27' },
  { id: 'N_SH27_VARUNAPUR_C', name: 'SH-27 Varunapur Core', x: 0, z: 4, corridor: 'SH-27' },
  { id: 'N_SH27_VARUNAPUR_E', name: 'SH-27 Bridge B2 West Approach', x: 4, z: 9, corridor: 'SH-27' },
  { id: 'N_SH27_EAST_B2', name: 'SH-27 Bridge B2 East Approach', x: 14, z: 14, corridor: 'SH-27' },
  { id: 'N_SH27_COAST', name: 'SH-27 East Coast', x: 44, z: 24, corridor: 'SH-27' },

  // Feeders
  { id: 'N_Z1_PINE', name: 'Pine Valley Road', x: -48, z: -34, corridor: 'FEEDER' },
  { id: 'N_Z1_RIDGE', name: 'Ridgeview Road', x: -38, z: -21, corridor: 'FEEDER' },
  { id: 'N_Z1_MALLEI', name: 'Mallei Valley Road', x: -46, z: -14, corridor: 'FEEDER' },
  { id: 'N_Z1_DAM', name: 'Varuna Dam Access', x: 2, z: -26, corridor: 'FEEDER' },
  { id: 'N_Z2_YASAVALE', name: 'Yasavale Link', x: 12, z: -31, corridor: 'FEEDER' },
  { id: 'N_Z2_RAMANAHALLI', name: 'Ramanahalli Link', x: -10, z: -17, corridor: 'FEEDER' },
  { id: 'N_Z3_PATTIPALLI', name: 'Pattipalli Floodplain Road', x: -24, z: 22, corridor: 'FEEDER' },
  { id: 'N_Z4_ANANTHAPUR', name: 'Ananthapur Floodplain Road', x: -12, z: 28, corridor: 'FEEDER' },
  { id: 'N_Z4_SOUTH_DEPOT', name: 'South Floodplain Depot Road', x: -2, z: 31, corridor: 'FEEDER' },
  { id: 'N_Z5_SUNDARPUR', name: 'Sundarpur Coastal Spur', x: 15, z: 41, corridor: 'FEEDER' }
];

const nodes = RAW_NODES.map((n) => {
  const y = getElevation(n.x, n.z);
  const { macroZoneId, subZoneId } = getZoneAt(n.x, n.z);
  return {
    ...n,
    y,
    zoneId: macroZoneId,
    subZoneId
  };
});

const nodeMap = new Map(nodes.map((n) => [n.id, n]));

interface RawEdge {
  id: string;
  name: string;
  from: string;
  to: string;
  corridor: 'NH-48' | 'SH-27' | 'FEEDER';
  lanes: number;
}

const RAW_EDGES: RawEdge[] = [
  // NH-48
  { id: 'E_NH48_1', name: 'NH-48 North Approach', from: 'N_NH48_NORTH', to: 'N_NH48_YASAVALE', corridor: 'NH-48', lanes: 4 },
  { id: 'E_NH48_2', name: 'NH-48 Upper Valley', from: 'N_NH48_YASAVALE', to: 'N_NH48_SRIRAMPUR', corridor: 'NH-48', lanes: 4 },
  { id: 'E_NH48_3', name: 'NH-48 East Corridor', from: 'N_NH48_SRIRAMPUR', to: 'N_NH48_EAST_JCT', corridor: 'NH-48', lanes: 4 },
  { id: 'E_NH48_4', name: 'NH-48 East Urban', from: 'N_NH48_EAST_JCT', to: 'N_NH48_EAST_URBAN', corridor: 'NH-48', lanes: 4 },
  { id: 'E_NH48_5', name: 'NH-48 Madhavpur Link', from: 'N_NH48_EAST_URBAN', to: 'N_NH48_MADHAVPUR', corridor: 'NH-48', lanes: 4 },
  { id: 'E_NH48_6', name: 'NH-48 South Delta', from: 'N_NH48_MADHAVPUR', to: 'N_NH48_SOUTH_DELTA', corridor: 'NH-48', lanes: 4 },

  // SH-27
  { id: 'E_SH27_1', name: 'SH-27 West Entry', from: 'N_SH27_WEST', to: 'N_SH27_GREENFIELD', corridor: 'SH-27', lanes: 4 },
  { id: 'E_SH27_2', name: 'SH-27 Greenfield-Varunapur', from: 'N_SH27_GREENFIELD', to: 'N_SH27_VARUNAPUR_W', corridor: 'SH-27', lanes: 4 },
  { id: 'E_SH27_3', name: 'SH-27 Varunapur Arterial', from: 'N_SH27_VARUNAPUR_W', to: 'N_SH27_VARUNAPUR_C', corridor: 'SH-27', lanes: 4 },
  { id: 'E_SH27_4', name: 'SH-27 Bridge B2 Approach', from: 'N_SH27_VARUNAPUR_C', to: 'N_SH27_VARUNAPUR_E', corridor: 'SH-27', lanes: 4 },
  { id: 'E_SH27_B2', name: 'SH-27 Bridge B2 Crossing', from: 'N_SH27_VARUNAPUR_E', to: 'N_SH27_EAST_B2', corridor: 'SH-27', lanes: 4 },
  { id: 'E_SH27_5', name: 'SH-27 East Urban Link', from: 'N_SH27_EAST_B2', to: 'N_NH48_EAST_URBAN', corridor: 'SH-27', lanes: 4 },
  { id: 'E_SH27_6', name: 'SH-27 Coastal Extension', from: 'N_NH48_MADHAVPUR', to: 'N_SH27_COAST', corridor: 'SH-27', lanes: 2 },

  // Feeders
  { id: 'E_Z1_1', name: 'Pine Valley Mountain Road', from: 'N_Z1_PINE', to: 'N_Z1_RIDGE', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z1_2', name: 'Ridgeview-Mallei Road', from: 'N_Z1_RIDGE', to: 'N_Z1_MALLEI', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z1_3', name: 'Mallei-Greenfield Descent', from: 'N_Z1_MALLEI', to: 'N_SH27_GREENFIELD', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z1_4', name: 'Ridgeview-Ramanahalli Ridge', from: 'N_Z1_RIDGE', to: 'N_Z2_RAMANAHALLI', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z1_5', name: 'Dam Access Road', from: 'N_Z2_RAMANAHALLI', to: 'N_Z1_DAM', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z1_6', name: 'Dam-Yasavale Crest Road', from: 'N_Z1_DAM', to: 'N_Z2_YASAVALE', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z2_1', name: 'Yasavale-NH48 Link', from: 'N_Z2_YASAVALE', to: 'N_NH48_YASAVALE', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_UPPER_B1', name: 'Upper River Bridge B1 Road', from: 'N_Z2_RAMANAHALLI', to: 'N_NH48_SRIRAMPUR', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z2_2', name: 'Ramanahalli-Varunapur Road', from: 'N_Z2_RAMANAHALLI', to: 'N_SH27_VARUNAPUR_W', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z3_1', name: 'Greenfield-Pattipalli Road', from: 'N_SH27_GREENFIELD', to: 'N_Z3_PATTIPALLI', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z3_2', name: 'Pattipalli-Ananthapur Bund', from: 'N_Z3_PATTIPALLI', to: 'N_Z4_ANANTHAPUR', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z4_1', name: 'Varunapur-Ananthapur Road', from: 'N_SH27_VARUNAPUR_W', to: 'N_Z4_ANANTHAPUR', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z4_2', name: 'Ananthapur-South Depot Link', from: 'N_Z4_ANANTHAPUR', to: 'N_Z4_SOUTH_DEPOT', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_SOUTH_B3', name: 'Southern Floodplain Bridge B3 Road', from: 'N_Z4_SOUTH_DEPOT', to: 'N_NH48_SOUTH_DELTA', corridor: 'FEEDER', lanes: 2 },
  { id: 'E_Z5_1', name: 'Sundarpur Coastal Road', from: 'N_NH48_SOUTH_DELTA', to: 'N_Z5_SUNDARPUR', corridor: 'FEEDER', lanes: 2 }
];

const edges = RAW_EDGES.map((e) => {
  const a = nodeMap.get(e.from)!;
  const b = nodeMap.get(e.to)!;
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const intersection = intersectSegmentWithRiver(a.x, a.z, b.x, b.z);
  return {
    ...e,
    weightKm: Number((dist * 0.45).toFixed(2)),
    hasBridge: Boolean(intersection),
    bridgeIntersection: intersection
  };
});

fs.writeFileSync(
  path.join(DATA_DIR, 'varuna_road_graph.json'),
  JSON.stringify({ nodes, edges }, null, 2)
);

function findNearestNodeId(x: number, z: number): string {
  let bestId = nodes[0].id;
  let bestDistSq = Infinity;
  for (const n of nodes) {
    const dSq = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestId = n.id;
    }
  }
  return bestId;
}

// 2. SETTLEMENTS REGISTRY (10 settlements + 3 urban core clusters)
const RAW_SETTLEMENTS = [
  { id: 'SET_01', name: 'Pine Valley', x: -50, z: -35, population: 2400, densityTier: 'RURAL_HIGHLAND', baselineFloodRisk: 'LOW' },
  { id: 'SET_02', name: 'Ridgeview', x: -40, z: -22, population: 1850, densityTier: 'RURAL_HAMLET', baselineFloodRisk: 'LOW' },
  { id: 'SET_03', name: 'Mallei', x: -48, z: -15, population: 3100, densityTier: 'RURAL_VALLEY', baselineFloodRisk: 'MODERATE' },
  { id: 'SET_04', name: 'Ramanahalli', x: -12, z: -18, population: 5400, densityTier: 'RURAL_AGRI', baselineFloodRisk: 'MODERATE' },
  { id: 'SET_05', name: 'Srirampur', x: 14, z: -15, population: 6800, densityTier: 'RURAL_AGRI', baselineFloodRisk: 'HIGH' },
  { id: 'SET_06', name: 'Yasavale', x: 12, z: -32, population: 3900, densityTier: 'RURAL_FOOTHILL', baselineFloodRisk: 'MODERATE' },
  { id: 'SET_07', name: 'Pattipalli', x: -25, z: 22, population: 4600, densityTier: 'RURAL_FLOODPLAIN', baselineFloodRisk: 'HIGH' },
  { id: 'SET_08', name: 'Ananthapur', x: -12, z: 28, population: 5200, densityTier: 'RURAL_FLOODPLAIN', baselineFloodRisk: 'VERY_HIGH' },
  { id: 'SET_09', name: 'Madhavpur', x: 32, z: 22, population: 14200, densityTier: 'URBAN_COASTAL', baselineFloodRisk: 'HIGH' },
  { id: 'SET_10', name: 'Sundarpur', x: 15, z: 42, population: 3600, densityTier: 'RURAL_COASTAL', baselineFloodRisk: 'EXTREME' }
];

const settlements = RAW_SETTLEMENTS.map((s) => {
  const y = getElevation(s.x, s.z);
  const { macroZoneId, subZoneId } = getZoneAt(s.x, s.z);
  return {
    ...s,
    zoneId: macroZoneId,
    subZoneId,
    position: [s.x, y, s.z],
    elevationY: y,
    elevationMeters: Math.round(y * WORLD_CONFIG.METERS_PER_Y_UNIT),
    nearestRoadNodeId: findNearestNodeId(s.x, s.z)
  };
});

const urbanCores = [
  {
    id: 'URB_VARUNAPUR',
    name: 'Varunapur City Core',
    zoneId: 'Z4',
    subZoneId: 'zone-c',
    center: [-2, getElevation(-2, 4), 4],
    radiusX: 11,
    radiusZ: 8,
    buildingCount: 110,
    minHeight: 1.8,
    maxHeight: 4.5,
    population: 38500
  },
  {
    id: 'URB_GREENFIELD',
    name: 'Greenfield Industrial Area',
    zoneId: 'Z3',
    subZoneId: 'zone-b',
    center: [-29, getElevation(-29, 10), 10],
    radiusX: 8.5,
    radiusZ: 7,
    buildingCount: 65,
    minHeight: 1.5,
    maxHeight: 3.2,
    population: 21500
  },
  {
    id: 'URB_EAST',
    name: 'East Urban',
    zoneId: 'Z5',
    subZoneId: 'zone-e',
    center: [24, getElevation(24, 9), 9],
    radiusX: 8.5,
    radiusZ: 7,
    buildingCount: 60,
    minHeight: 1.5,
    maxHeight: 3.1,
    population: 22900
  }
];

fs.writeFileSync(
  path.join(DATA_DIR, 'varuna_settlements.json'),
  JSON.stringify({ settlements, urbanCores }, null, 2)
);

// 3. CRITICAL INFRASTRUCTURE
interface InfraSeed {
  id: string;
  type: 'HOSPITAL' | 'SHELTER' | 'WAREHOUSE' | 'EOC' | 'FIRE_STATION' | 'DAM' | 'RESERVOIR' | 'WETLAND_COAST';
  name: string;
  x: number;
  z: number;
  capacity: number;
  floodOffset: number;
}

const INFRA_SEEDS: InfraSeed[] = [
  // 5 Hospitals
  { id: 'H1', type: 'HOSPITAL', name: 'H1 Central Hospital (Varunapur)', x: -6, z: 5, capacity: 450, floodOffset: 1.4 },
  { id: 'H2', type: 'HOSPITAL', name: 'H2 West Urban Hospital (Greenfield)', x: -27, z: 9, capacity: 280, floodOffset: 1.5 },
  { id: 'H3', type: 'HOSPITAL', name: 'H3 Srirampur Rural Health Center', x: 16, z: -13, capacity: 120, floodOffset: 1.3 },
  { id: 'H4', type: 'HOSPITAL', name: 'H4 East-Coastal Clinic', x: 27, z: 20, capacity: 140, floodOffset: 1.1 },
  { id: 'H5', type: 'HOSPITAL', name: 'H5 Madhavpur Coastal Hospital', x: 34, z: 23, capacity: 220, floodOffset: 1.1 },

  // 7 Shelters
  { id: 'S1', type: 'SHELTER', name: 'S1 Pine Valley Highland Shelter', x: -49, z: -36, capacity: 600, floodOffset: 2.5 },
  { id: 'S2', type: 'SHELTER', name: 'S2 Upper Dam Foothills Shelter', x: 10, z: -24, capacity: 750, floodOffset: 2.0 },
  { id: 'S3', type: 'SHELTER', name: 'S3 Ramanahalli Community Shelter', x: -11, z: -19, capacity: 800, floodOffset: 1.6 },
  { id: 'S4', type: 'SHELTER', name: 'S4 Central Urban Shelter (Stadium)', x: 1, z: 6, capacity: 1800, floodOffset: 1.2 },
  { id: 'S5', type: 'SHELTER', name: 'S5 West Urban Greenfield Shelter', x: -32, z: 12, capacity: 1200, floodOffset: 1.4 },
  { id: 'S6', type: 'SHELTER', name: 'S6 East Urban Mid Shelter', x: 23, z: 10, capacity: 1100, floodOffset: 1.2 },
  { id: 'S7', type: 'SHELTER', name: 'S7 Madhavpur South Shelter', x: 32, z: 26, capacity: 950, floodOffset: 1.0 },

  // 3 Warehouses
  { id: 'W1', type: 'WAREHOUSE', name: 'W1 West Supply Hub (Greenfield)', x: -29, z: 12, capacity: 5000, floodOffset: 1.4 },
  { id: 'W2', type: 'WAREHOUSE', name: 'W2 South Floodplain Resource Depot', x: -2, z: 30, capacity: 4500, floodOffset: 1.0 },
  { id: 'W3', type: 'WAREHOUSE', name: 'W3 East Logistics Hub (NH-48)', x: 21, z: 3, capacity: 5200, floodOffset: 1.3 },

  // 1 EOC & 1 Fire Station
  { id: 'EOC_1', type: 'EOC', name: 'District Emergency Operations Centre', x: -5, z: 3, capacity: 120, floodOffset: 1.8 },
  { id: 'FRS_1', type: 'FIRE_STATION', name: 'Central Fire & Rescue Station', x: 2, z: 4, capacity: 85, floodOffset: 1.5 },

  // Hydrological Structures
  { id: 'DAM_1', type: 'DAM', name: 'Varuna Dam', x: WORLD_CONFIG.DAM_POSITION.x, z: WORLD_CONFIG.DAM_POSITION.z, capacity: 100, floodOffset: 4.5 },
  { id: 'RES_1', type: 'RESERVOIR', name: 'Varuna Reservoir', x: WORLD_CONFIG.RESERVOIR_CENTER.x, z: WORLD_CONFIG.RESERVOIR_CENTER.z, capacity: 100, floodOffset: 3.5 },
  { id: 'WETLAND_COAST_1', type: 'WETLAND_COAST', name: 'Varuna Wetlands & Estuary', x: 16, z: 40, capacity: 1, floodOffset: 0.3 }
];

const facilities = INFRA_SEEDS.map((item) => {
  const y = getElevation(item.x, item.z);
  const { macroZoneId, subZoneId } = getZoneAt(item.x, item.z);
  return {
    id: item.id,
    type: item.type,
    name: item.name,
    zoneId: macroZoneId,
    subZoneId,
    position: [item.x, y, item.z],
    nearestRoadNodeId: findNearestNodeId(item.x, item.z),
    capacity: item.capacity,
    status: 'OPERATIONAL',
    floodElevationThreshold: Number((y + item.floodOffset).toFixed(3))
  };
});

// 3 Bridges computed at exact road-river intersections
const bridgeSpecs = [
  { id: 'B1', name: 'Bridge B1 (Upper River Crossing)', edgeId: 'E_UPPER_B1', clearance: 1.6 },
  { id: 'B2', name: 'Bridge B2 (Central-East SH-27 Crossing)', edgeId: 'E_SH27_B2', clearance: 1.35 },
  { id: 'B3', name: 'Bridge B3 (Southern Floodplain Crossing)', edgeId: 'E_SOUTH_B3', clearance: 1.15 }
];

const bridges = bridgeSpecs.map((b) => {
  const edge = edges.find((e) => e.id === b.edgeId);
  if (!edge || !edge.bridgeIntersection) {
    throw new Error(`Missing river intersection for bridge ${b.id} on edge ${b.edgeId}`);
  }
  const ix = edge.bridgeIntersection.x;
  const iz = edge.bridgeIntersection.z;
  const deckY = Number((edge.bridgeIntersection.bedY + 0.65).toFixed(3));
  const { macroZoneId, subZoneId } = getZoneAt(ix, iz);
  const a = nodeMap.get(edge.from)!;
  const bNode = nodeMap.get(edge.to)!;
  const angleRad = Math.atan2(bNode.z - a.z, bNode.x - a.x);

  return {
    id: b.id,
    type: 'BRIDGE',
    name: b.name,
    edgeId: b.edgeId,
    zoneId: macroZoneId,
    subZoneId,
    position: [ix, deckY, iz],
    width: Number((edge.bridgeIntersection.width + 1.2).toFixed(2)),
    angleRad: Number(angleRad.toFixed(4)),
    nearestRoadNodeId: edge.from,
    floodThresholdY: Number((deckY + b.clearance - 0.65).toFixed(3)),
    isPassable: true,
    status: 'OPERATIONAL'
  };
});

fs.writeFileSync(
  path.join(DATA_DIR, 'varuna_infrastructure.json'),
  JSON.stringify({ facilities, bridges }, null, 2)
);

console.log('Generated varuna_road_graph.json, varuna_settlements.json, varuna_infrastructure.json successfully.');
