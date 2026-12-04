import fs from 'node:fs';
import path from 'node:path';
import { getElevation } from '../src/spatial/elevation';
import { getZoneAt } from '../src/spatial/zoneUtils';
import { getDistanceToRiver, intersectSegmentWithRiver } from '../src/spatial/riverSpline';
import settlementsData from '../src/data/varuna_settlements.json';
import infraData from '../src/data/varuna_infrastructure.json';
import {
  InfraRoadNode,
  InfraRoadEdge,
  RoadClass,
  RoadNodeType,
  BuildingAsset,
  BuildingType,
  InfraBridgeAsset,
  DrainageNode,
  DrainageEdge
} from '../src/digital-twin/network/types';

const OUT_DIR = path.resolve(process.cwd(), 'src/data/varuna-infrastructure');
fs.mkdirSync(OUT_DIR, { recursive: true });

const nodes: InfraRoadNode[] = [];
const nodeMap = new Map<string, InfraRoadNode>();

function addNode(
  id: string,
  name: string,
  x: number,
  z: number,
  nodeType: RoadNodeType,
  facilityId?: string
): InfraRoadNode {
  if (nodeMap.has(id)) return nodeMap.get(id)!;
  const y = getElevation(x, z);
  const { macroZoneId } = getZoneAt(x, z);
  const node: InfraRoadNode = {
    id,
    name,
    position: { x: Number(x.toFixed(3)), y, z: Number(z.toFixed(3)) },
    nodeType,
    zoneId: macroZoneId,
    ...(facilityId ? { facilityId } : {})
  };
  nodes.push(node);
  nodeMap.set(id, node);
  return node;
}

const edges: InfraRoadEdge[] = [];
const edgeIds = new Set<string>();

function addEdge(
  id: string,
  name: string,
  startNodeId: string,
  endNodeId: string,
  roadClass: RoadClass,
  options?: { oneWay?: boolean; bridgeId?: string }
) {
  if (edgeIds.has(id)) return;
  const a = nodeMap.get(startNodeId);
  const b = nodeMap.get(endNodeId);
  if (!a || !b) throw new Error(`Missing node for edge ${id}: ${startNodeId} -> ${endNodeId}`);

  const steps = roadClass === 'HIGHWAY' || roadClass === 'STATE_HIGHWAY' ? 12 : 6;
  const geometry: Array<{ x: number; y: number; z: number }> = [];
  let totalDistUnits = 0;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Number((a.position.x + (b.position.x - a.position.x) * t).toFixed(3));
    const z = Number((a.position.z + (b.position.z - a.position.z) * t).toFixed(3));
    const y = getElevation(x, z);
    geometry.push({ x, y, z });
    if (i > 0) {
      const prev = geometry[i - 1];
      totalDistUnits += Math.hypot(x - prev.x, z - prev.z);
    }
  }

  const widthByClass: Record<RoadClass, number> = {
    HIGHWAY: 1.55,
    STATE_HIGHWAY: 1.25,
    ARTERIAL: 1.0,
    SECONDARY: 0.78,
    TERTIARY: 0.56,
    RURAL: 0.48,
    SERVICE: 0.42
  };
  const lanesByClass: Record<RoadClass, number> = {
    HIGHWAY: 4,
    STATE_HIGHWAY: 4,
    ARTERIAL: 2,
    SECONDARY: 2,
    TERTIARY: 2,
    RURAL: 1,
    SERVICE: 1
  };
  const speedByClass: Record<RoadClass, number> = {
    HIGHWAY: 80,
    STATE_HIGHWAY: 65,
    ARTERIAL: 50,
    SECONDARY: 40,
    TERTIARY: 30,
    RURAL: 30,
    SERVICE: 20
  };

  const distanceMeters = Math.round(totalDistUnits * 450);
  const dy = (b.position.y - a.position.y) * 50;
  const gradient = Number((dy / Math.max(1, distanceMeters)).toFixed(3));

  edges.push({
    id,
    name,
    startNodeId,
    endNodeId,
    geometry,
    roadClass,
    laneCount: lanesByClass[roadClass],
    widthMeters: widthByClass[roadClass],
    distanceMeters,
    baseSpeedKmh: speedByClass[roadClass],
    surfaceType: roadClass === 'RURAL' ? 'GRAVEL' : 'ASPHALT',
    gradient,
    oneWay: Boolean(options?.oneWay),
    status: 'OPEN',
    floodDepth: 0,
    ...(options?.bridgeId ? { bridgeId: options.bridgeId } : {}),
    zoneId: a.zoneId
  });
  edgeIds.add(id);
}

// ============================================================
// 1. MAJOR CORRIDORS (NH-48 & SH-27) + BRIDGE CROSSINGS
// ============================================================
// NH-48 North-South
addNode('N_NH48_NORTH', 'NH-48 North Gate', 36, -46, 'ROAD_ENDPOINT');
addNode('N_NH48_YASAVALE', 'NH-48 Yasavale Jct', 20, -30, 'INTERSECTION');
addNode('N_NH48_SRIRAMPUR', 'NH-48 Srirampur Jct', 18, -14, 'INTERSECTION');
addNode('N_NH48_EAST_JCT', 'NH-48 East Logistics Jct', 20, 2, 'INTERSECTION');
addNode('N_NH48_EAST_URBAN', 'NH-48 East Urban Hub', 22, 12, 'INTERSECTION');
addNode('N_NH48_MADHAVPUR', 'NH-48 Madhavpur Jct', 30, 22, 'INTERSECTION');
addNode('N_NH48_SOUTH_DELTA', 'NH-48 South Delta Jct', 16, 36, 'INTERSECTION');

addEdge('E_NH48_1', 'NH-48 North Approach', 'N_NH48_NORTH', 'N_NH48_YASAVALE', 'HIGHWAY');
addEdge('E_NH48_2', 'NH-48 Upper Valley', 'N_NH48_YASAVALE', 'N_NH48_SRIRAMPUR', 'HIGHWAY');
addEdge('E_NH48_3', 'NH-48 East Corridor', 'N_NH48_SRIRAMPUR', 'N_NH48_EAST_JCT', 'HIGHWAY');
addEdge('E_NH48_4', 'NH-48 East Urban', 'N_NH48_EAST_JCT', 'N_NH48_EAST_URBAN', 'HIGHWAY');
addEdge('E_NH48_5', 'NH-48 Madhavpur Link', 'N_NH48_EAST_URBAN', 'N_NH48_MADHAVPUR', 'HIGHWAY');
addEdge('E_NH48_6', 'NH-48 South Delta', 'N_NH48_MADHAVPUR', 'N_NH48_SOUTH_DELTA', 'HIGHWAY');

// SH-27 West-East
addNode('N_SH27_WEST', 'SH-27 West Entry', -56, 18, 'ROAD_ENDPOINT');
addNode('N_SH27_GREENFIELD', 'SH-27 Greenfield Jct', -30, 10, 'INTERSECTION');
addNode('N_SH27_VARUNAPUR_W', 'SH-27 Varunapur West', -10, 6, 'INTERSECTION');
addNode('N_SH27_VARUNAPUR_C', 'SH-27 Varunapur Core', 0, 4, 'INTERSECTION');
addNode('N_SH27_VARUNAPUR_E', 'SH-27 B2 West Entry', 4, 9, 'BRIDGE_ENTRY');
addNode('N_SH27_EAST_B2', 'SH-27 B2 East Exit', 14, 14, 'BRIDGE_EXIT');
addNode('N_SH27_COAST', 'SH-27 East Coast', 44, 24, 'ROAD_ENDPOINT');

addEdge('E_SH27_1', 'SH-27 West Entry', 'N_SH27_WEST', 'N_SH27_GREENFIELD', 'STATE_HIGHWAY');
addEdge('E_SH27_2', 'SH-27 Greenfield-Varunapur', 'N_SH27_GREENFIELD', 'N_SH27_VARUNAPUR_W', 'STATE_HIGHWAY');
addEdge('E_SH27_3', 'SH-27 Varunapur Arterial', 'N_SH27_VARUNAPUR_W', 'N_SH27_VARUNAPUR_C', 'STATE_HIGHWAY');
addEdge('E_SH27_4', 'SH-27 B2 West Approach', 'N_SH27_VARUNAPUR_C', 'N_SH27_VARUNAPUR_E', 'STATE_HIGHWAY');
addEdge('E_SH27_B2', 'Bridge B2 Crossing', 'N_SH27_VARUNAPUR_E', 'N_SH27_EAST_B2', 'STATE_HIGHWAY', { bridgeId: 'B2' });
addEdge('E_SH27_5', 'SH-27 East Urban Link', 'N_SH27_EAST_B2', 'N_NH48_EAST_URBAN', 'STATE_HIGHWAY');
addEdge('E_SH27_6', 'SH-27 Coastal Extension', 'N_NH48_MADHAVPUR', 'N_SH27_COAST', 'STATE_HIGHWAY');

// ============================================================
// 2. DENSE URBAN STREET GRIDS (Z4 Varunapur, Z3 Greenfield, Z5 East)
// ============================================================
// Z4 Central Urban (Varunapur) 4x4 grid
const z4Xs = [-10, -5, 0, 4];
const z4Zs = [0, 4, 8, 12];
for (let ix = 0; ix < z4Xs.length; ix++) {
  for (let iz = 0; iz < z4Zs.length; iz++) {
    const x = z4Xs[ix];
    const z = z4Zs[iz];
    const id = `N_Z4_G_${ix}_${iz}`;
    // Reuse SH-27 nodes where they coincide
    if (ix === 0 && iz === 1) {
      // (-10, 4) near (-10, 6)
      addNode(id, 'Varunapur NW St', x, z, 'INTERSECTION');
    } else if (ix === 2 && iz === 1) {
      // (0, 4) IS N_SH27_VARUNAPUR_C
      continue;
    } else {
      addNode(id, `Varunapur St ${ix}-${iz}`, x, z, 'INTERSECTION');
    }
  }
}
const getZ4Id = (ix: number, iz: number) =>
  ix === 2 && iz === 1 ? 'N_SH27_VARUNAPUR_C' : `N_Z4_G_${ix}_${iz}`;

for (let ix = 0; ix < z4Xs.length; ix++) {
  for (let iz = 0; iz < z4Zs.length; iz++) {
    const curr = getZ4Id(ix, iz);
    if (ix < z4Xs.length - 1) {
      const right = getZ4Id(ix + 1, iz);
      const rc: RoadClass = iz === 1 ? 'ARTERIAL' : iz === 2 ? 'SECONDARY' : 'TERTIARY';
      addEdge(`E_Z4_H_${ix}_${iz}`, `Varunapur Ave ${iz}`, curr, right, rc);
    }
    if (iz < z4Zs.length - 1) {
      const down = getZ4Id(ix, iz + 1);
      const rc: RoadClass = ix === 1 || ix === 2 ? 'ARTERIAL' : 'TERTIARY';
      addEdge(`E_Z4_V_${ix}_${iz}`, `Varunapur Rd ${ix}`, curr, down, rc);
    }
  }
}
addEdge('E_Z4_LINK_W', 'Varunapur West Connector', 'N_SH27_VARUNAPUR_W', getZ4Id(0, 1), 'ARTERIAL');
addEdge('E_Z4_LINK_B2', 'Varunapur B2 Connector', getZ4Id(3, 2), 'N_SH27_VARUNAPUR_E', 'ARTERIAL');

// Z3 West Urban (Greenfield) 3x3 grid
const z3Xs = [-34, -30, -26];
const z3Zs = [6, 10, 14];
for (let ix = 0; ix < z3Xs.length; ix++) {
  for (let iz = 0; iz < z3Zs.length; iz++) {
    if (ix === 1 && iz === 1) continue; // N_SH27_GREENFIELD
    addNode(`N_Z3_G_${ix}_${iz}`, `Greenfield St ${ix}-${iz}`, z3Xs[ix], z3Zs[iz], 'INTERSECTION');
  }
}
const getZ3Id = (ix: number, iz: number) =>
  ix === 1 && iz === 1 ? 'N_SH27_GREENFIELD' : `N_Z3_G_${ix}_${iz}`;

for (let ix = 0; ix < z3Xs.length; ix++) {
  for (let iz = 0; iz < z3Zs.length; iz++) {
    const curr = getZ3Id(ix, iz);
    if (ix < z3Xs.length - 1) {
      addEdge(`E_Z3_H_${ix}_${iz}`, `Greenfield Ave ${iz}`, curr, getZ3Id(ix + 1, iz), iz === 1 ? 'ARTERIAL' : 'TERTIARY');
    }
    if (iz < z3Zs.length - 1) {
      addEdge(`E_Z3_V_${ix}_${iz}`, `Greenfield Rd ${ix}`, curr, getZ3Id(ix, iz + 1), ix === 1 ? 'SECONDARY' : 'TERTIARY');
    }
  }
}

// Z5 East Urban 3x3 grid + Madhavpur coastal connectors
const z5Xs = [18, 22, 26];
const z5Zs = [6, 12, 17];
for (let ix = 0; ix < z5Xs.length; ix++) {
  for (let iz = 0; iz < z5Zs.length; iz++) {
    if (ix === 1 && iz === 1) continue; // N_NH48_EAST_URBAN
    addNode(`N_Z5_G_${ix}_${iz}`, `East Urban St ${ix}-${iz}`, z5Xs[ix], z5Zs[iz], 'INTERSECTION');
  }
}
const getZ5Id = (ix: number, iz: number) =>
  ix === 1 && iz === 1 ? 'N_NH48_EAST_URBAN' : `N_Z5_G_${ix}_${iz}`;

for (let ix = 0; ix < z5Xs.length; ix++) {
  for (let iz = 0; iz < z5Zs.length; iz++) {
    const curr = getZ5Id(ix, iz);
    if (ix < z5Xs.length - 1) {
      addEdge(`E_Z5_H_${ix}_${iz}`, `East Urban Ave ${iz}`, curr, getZ5Id(ix + 1, iz), iz === 1 ? 'ARTERIAL' : 'TERTIARY');
    }
    if (iz < z5Zs.length - 1) {
      addEdge(`E_Z5_V_${ix}_${iz}`, `East Urban Rd ${ix}`, curr, getZ5Id(ix, iz + 1), ix === 1 ? 'SECONDARY' : 'TERTIARY');
    }
  }
}
addEdge('E_Z5_LINK_JCT', 'East Logistics Link', 'N_NH48_EAST_JCT', getZ5Id(1, 0), 'SECONDARY');

// ============================================================
// 3. RURAL VILLAGE ROADS & BRIDGE B1, B3
// ============================================================
addNode('N_Z1_PINE', 'Pine Valley Junction', -48, -34, 'INTERSECTION');
addNode('N_Z1_RIDGE', 'Ridgeview Junction', -38, -21, 'INTERSECTION');
addNode('N_Z1_MALLEI', 'Mallei Junction', -46, -14, 'INTERSECTION');
addNode('N_Z1_DAM', 'Varuna Dam Crest', 2, -26, 'INTERSECTION');
addNode('N_Z2_YASAVALE', 'Yasavale Village Jct', 12, -31, 'INTERSECTION');
addNode('N_Z2_RAMANAHALLI', 'Ramanahalli B1 West', -10, -17, 'BRIDGE_ENTRY');

addEdge('E_Z1_1', 'Pine Valley Mountain Rd', 'N_Z1_PINE', 'N_Z1_RIDGE', 'RURAL');
addEdge('E_Z1_2', 'Ridgeview-Mallei Rd', 'N_Z1_RIDGE', 'N_Z1_MALLEI', 'RURAL');
addEdge('E_Z1_3', 'Mallei-Greenfield Descent', 'N_Z1_MALLEI', getZ3Id(0, 0), 'SECONDARY');
addEdge('E_Z1_4', 'Ridgeview-Ramanahalli Ridge', 'N_Z1_RIDGE', 'N_Z2_RAMANAHALLI', 'RURAL');
addEdge('E_Z1_5', 'Dam Access Road', 'N_Z2_RAMANAHALLI', 'N_Z1_DAM', 'SECONDARY');
addEdge('E_Z1_6', 'Dam-Yasavale Crest', 'N_Z1_DAM', 'N_Z2_YASAVALE', 'RURAL');
addEdge('E_Z2_1', 'Yasavale-NH48 Link', 'N_Z2_YASAVALE', 'N_NH48_YASAVALE', 'RURAL');
addEdge('E_UPPER_B1', 'Bridge B1 Crossing', 'N_Z2_RAMANAHALLI', 'N_NH48_SRIRAMPUR', 'SECONDARY', { bridgeId: 'B1' });
addEdge('E_Z2_2', 'Ramanahalli-Varunapur Rd', 'N_Z2_RAMANAHALLI', getZ4Id(0, 0), 'SECONDARY');

// Southern Floodplain & Bridge B3
addNode('N_Z3_PATTIPALLI', 'Pattipalli Village Jct', -24, 22, 'INTERSECTION');
addNode('N_Z4_ANANTHAPUR', 'Ananthapur Village Jct', -12, 28, 'INTERSECTION');
addNode('N_Z4_SOUTH_DEPOT', 'South Depot B3 West', -2, 31, 'BRIDGE_ENTRY');
addNode('N_Z5_SUNDARPUR', 'Sundarpur Coastal End', 15, 41, 'ROAD_ENDPOINT');

addEdge('E_Z3_1', 'Greenfield-Pattipalli Rd', getZ3Id(1, 2), 'N_Z3_PATTIPALLI', 'RURAL');
addEdge('E_Z3_2', 'Pattipalli-Ananthapur Bund', 'N_Z3_PATTIPALLI', 'N_Z4_ANANTHAPUR', 'RURAL');
addEdge('E_Z4_1', 'Varunapur-Ananthapur Rd', getZ4Id(0, 3), 'N_Z4_ANANTHAPUR', 'SECONDARY');
addEdge('E_Z4_2', 'Ananthapur-Depot Link', 'N_Z4_ANANTHAPUR', 'N_Z4_SOUTH_DEPOT', 'RURAL');
addEdge('E_SOUTH_B3', 'Bridge B3 Crossing', 'N_Z4_SOUTH_DEPOT', 'N_NH48_SOUTH_DELTA', 'SECONDARY', { bridgeId: 'B3' });
addEdge('E_Z5_1', 'Sundarpur Coastal Spur', 'N_NH48_SOUTH_DELTA', 'N_Z5_SUNDARPUR', 'RURAL');

// ============================================================
// 4. FACILITY ACCESS NODES & SERVICE ROADS (Every Facility Connected)
// ============================================================
for (const fac of infraData.facilities) {
  if (fac.type === 'RESERVOIR' || fac.type === 'WETLAND_COAST') continue;
  const fx = fac.position[0];
  const fz = fac.position[2];
  const accNodeId = `N_ACC_${fac.id}`;

  // Find nearest non-facility road node
  let nearest = nodes[0];
  let bestD = Infinity;
  for (const n of nodes) {
    if (n.nodeType === 'FACILITY_ACCESS') continue;
    const d = Math.hypot(n.position.x - fx, n.position.z - fz);
    if (d < bestD) {
      bestD = d;
      nearest = n;
    }
  }

  addNode(accNodeId, `${fac.id} Access`, fx, fz, 'FACILITY_ACCESS', fac.id);
  addEdge(`E_SVC_${fac.id}`, `${fac.id} Service Road`, nearest.id, accNodeId, 'SERVICE');
}

// ============================================================
// 5. BRIDGES DATASET (B1, B2, B3)
// ============================================================
const bridges: InfraBridgeAsset[] = [
  { id: 'B1', name: 'Bridge B1 (Upper River Crossing)', edgeId: 'E_UPPER_B1', entryNodeId: 'N_Z2_RAMANAHALLI', exitNodeId: 'N_NH48_SRIRAMPUR', floodThresholdY: 7.4, piersCount: 3 },
  { id: 'B2', name: 'Bridge B2 (Central-East SH-27 Crossing)', edgeId: 'E_SH27_B2', entryNodeId: 'N_SH27_VARUNAPUR_E', exitNodeId: 'N_SH27_EAST_B2', floodThresholdY: 3.65, piersCount: 4 },
  { id: 'B3', name: 'Bridge B3 (Southern Floodplain Crossing)', edgeId: 'E_SOUTH_B3', entryNodeId: 'N_Z4_SOUTH_DEPOT', exitNodeId: 'N_NH48_SOUTH_DELTA', floodThresholdY: 1.75, piersCount: 3 }
].map((b) => {
  const entry = nodeMap.get(b.entryNodeId)!;
  const exit = nodeMap.get(b.exitNodeId)!;
  const hit = intersectSegmentWithRiver(entry.position.x, entry.position.z, exit.position.x, exit.position.z);
  const ix = hit ? hit.x : (entry.position.x + exit.position.x) * 0.5;
  const iz = hit ? hit.z : (entry.position.z + exit.position.z) * 0.5;
  const deckY = hit ? Number((hit.bedY + 0.65).toFixed(3)) : getElevation(ix, iz) + 0.65;
  const { macroZoneId } = getZoneAt(ix, iz);
  const angleRad = Number(Math.atan2(exit.position.z - entry.position.z, exit.position.x - entry.position.x).toFixed(4));

  return {
    id: b.id,
    name: b.name,
    zoneId: macroZoneId,
    edgeId: b.edgeId,
    entryNodeId: b.entryNodeId,
    exitNodeId: b.exitNodeId,
    position: [ix, deckY, iz],
    widthMeters: hit ? Number((hit.width + 1.4).toFixed(2)) : 4.5,
    lengthMeters: Math.round(Math.hypot(exit.position.x - entry.position.x, exit.position.z - entry.position.z) * 45),
    angleRad,
    floodThresholdY: b.floodThresholdY,
    piersCount: b.piersCount,
    status: 'OPEN'
  };
});

// ============================================================
// 6. INDIVIDUAL BUILDING FOOTPRINTS (~380 buildings)
// ============================================================
function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const buildings: BuildingAsset[] = [];
let bCount = 0;

function pushBuilding(
  cx: number,
  cz: number,
  w: number,
  d: number,
  rotY: number,
  buildingType: BuildingType,
  floors: number,
  criticality: number
) {
  bCount++;
  const y = getElevation(cx, cz);
  const { macroZoneId } = getZoneAt(cx, cz);
  const heightMeters = Number((floors * 3.2).toFixed(1));
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd]
  ].map(([lx, lz]) => [
    Number((cx + lx * cos - lz * sin).toFixed(2)),
    Number((cz + lx * sin + lz * cos).toFixed(2))
  ]);

  buildings.push({
    id: `BLD_${String(bCount).padStart(4, '0')}`,
    zoneId: macroZoneId,
    footprint: corners,
    center: [Number(cx.toFixed(2)), y, Number(cz.toFixed(2))],
    width: Number(w.toFixed(2)),
    depth: Number(d.toFixed(2)),
    rotY: Number(rotY.toFixed(3)),
    buildingType,
    floors,
    heightMeters,
    occupancyEstimate: floors * Math.round(w * d * 12),
    floodExposure: macroZoneId === 'Z4' || macroZoneId === 'Z5' ? 0.72 : 0.35,
    structuralStatus: 'NORMAL',
    criticality
  });
}

// Urban block buildings aligned to Z4, Z3, Z5 grids
const urbanZones: Array<{
  xs: number[];
  zs: number[];
  types: BuildingType[];
  minFloors: number;
  maxFloors: number;
  perBlock: number;
}> = [
  { xs: z4Xs, zs: z4Zs, types: ['COMMERCIAL', 'ADMINISTRATIVE', 'RESIDENTIAL', 'HEALTHCARE'], minFloors: 2, maxFloors: 6, perBlock: 14 },
  { xs: z3Xs, zs: z3Zs, types: ['INDUSTRIAL', 'RESIDENTIAL', 'COMMERCIAL'], minFloors: 1, maxFloors: 4, perBlock: 16 },
  { xs: z5Xs, zs: z5Zs, types: ['RESIDENTIAL', 'COMMERCIAL', 'EDUCATIONAL'], minFloors: 1, maxFloors: 4, perBlock: 14 }
];

urbanZones.forEach((uz, zIdx) => {
  for (let ix = 0; ix < uz.xs.length - 1; ix++) {
    for (let iz = 0; iz < uz.zs.length - 1; iz++) {
      const bx0 = uz.xs[ix] + 0.8;
      const bx1 = uz.xs[ix + 1] - 0.8;
      const bz0 = uz.zs[iz] + 0.8;
      const bz1 = uz.zs[iz + 1] - 0.8;

      for (let k = 0; k < uz.perBlock; k++) {
        const s = zIdx * 1000 + ix * 100 + iz * 20 + k;
        const rx = seededRand(s + 1);
        const rz = seededRand(s + 2);
        const rt = seededRand(s + 3);
        const cx = bx0 + rx * (bx1 - bx0);
        const cz = bz0 + rz * (bz1 - bz0);
        if (getDistanceToRiver(cx, cz) < 2.6) continue;
        const floors = Math.round(uz.minFloors + rt * (uz.maxFloors - uz.minFloors));
        const bType = uz.types[Math.floor(rt * uz.types.length) % uz.types.length];
        pushBuilding(cx, cz, 0.75 + rx * 0.65, 0.75 + rz * 0.65, 0, bType, floors, bType === 'ADMINISTRATIVE' ? 0.8 : 0.4);
      }
    }
  }
});

// Rural settlement buildings for all 10 villages
settlementsData.settlements.forEach((s, sIdx) => {
  const count = s.densityTier === 'URBAN_COASTAL' ? 24 : 14;
  const spread = s.densityTier === 'URBAN_COASTAL' ? 3.8 : 2.8;
  for (let i = 0; i < count; i++) {
    const r1 = seededRand(8000 + sIdx * 100 + i * 3 + 1);
    const r2 = seededRand(8000 + sIdx * 100 + i * 3 + 2);
    const r3 = seededRand(8000 + sIdx * 100 + i * 3 + 3);
    const angle = r1 * Math.PI * 2;
    const dist = (0.45 + r2 * 0.75) * spread;
    const cx = s.position[0] + Math.cos(angle) * dist;
    const cz = s.position[2] + Math.sin(angle) * dist;
    if (getDistanceToRiver(cx, cz) < 2.4) continue;
    pushBuilding(cx, cz, 0.6 + r1 * 0.4, 0.6 + r2 * 0.4, r1 * Math.PI, s.densityTier === 'URBAN_COASTAL' ? 'COMMERCIAL' : 'RESIDENTIAL', r3 > 0.75 ? 2 : 1, 0.3);
  }
});

// ============================================================
// 7. CONNECTED DRAINAGE & HYDROLOGICAL NETWORK
// ============================================================
const drainageNodes: DrainageNode[] = [
  // Z3 West Urban storm drain -> Lake 1
  { id: 'DN_Z3_1', name: 'Greenfield Storm Drain', assetType: 'STORM_DRAIN', zoneId: 'Z3', position: [-28, getElevation(-28, 10), 10], capacityM3s: 14, blockagePct: 25, status: 'OPERATIONAL' },
  { id: 'DN_Z3_PUMP', name: 'Greenfield Pump Station', assetType: 'PUMP_STATION', zoneId: 'Z3', position: [-20, getElevation(-20, 9), 9], capacityM3s: 18, blockagePct: 15, status: 'OPERATIONAL' },
  { id: 'DN_LAKE1', name: 'Lake 1 Retention Basin', assetType: 'RETENTION_POND', zoneId: 'Z4', position: [-13, getElevation(-13, 9), 9], capacityM3s: 45, blockagePct: 10, status: 'OPERATIONAL' },

  // Z4 Varunapur Core -> Lake 2 -> Varuna River
  { id: 'DN_Z4_1', name: 'Varunapur Core Storm Drain', assetType: 'STORM_DRAIN', zoneId: 'Z4', position: [-3, getElevation(-3, 5), 5], capacityM3s: 22, blockagePct: 35, status: 'DEGRADED' },
  { id: 'DN_Z4_CUL', name: 'Central Arterial Culvert', assetType: 'CULVERT', zoneId: 'Z4', position: [1, getElevation(1, 8), 8], capacityM3s: 20, blockagePct: 30, status: 'DEGRADED' },
  { id: 'DN_Z4_PUMP', name: 'Varunapur Outfall Pump', assetType: 'PUMP_STATION', zoneId: 'Z4', position: [5, getElevation(5, 11), 11], capacityM3s: 28, blockagePct: 20, status: 'OPERATIONAL' },
  { id: 'DN_LAKE2', name: 'Lake 2 Outfall Basin', assetType: 'RETENTION_POND', zoneId: 'Z4', position: [10, getElevation(10, 11), 11], capacityM3s: 42, blockagePct: 15, status: 'OPERATIONAL' },
  { id: 'DN_RIVER_OUTFALL', name: 'Varuna River Main Outfall', assetType: 'PRIMARY_CHANNEL', zoneId: 'Z4', position: [7.5, getElevation(7.5, 12.5), 12.5], capacityM3s: 80, blockagePct: 0, status: 'OPERATIONAL' },

  // Z5 East-Coastal -> Lake 3 -> Estuary
  { id: 'DN_Z5_1', name: 'East Urban Storm Drain', assetType: 'STORM_DRAIN', zoneId: 'Z5', position: [22, getElevation(22, 11), 11], capacityM3s: 16, blockagePct: 20, status: 'OPERATIONAL' },
  { id: 'DN_LAKE3', name: 'Lake 3 Wetland Basin', assetType: 'RETENTION_POND', zoneId: 'Z5', position: [24, getElevation(24, 17), 17], capacityM3s: 55, blockagePct: 10, status: 'OPERATIONAL' },
  { id: 'DN_Z5_PUMP', name: 'Madhavpur Coastal Pump', assetType: 'PUMP_STATION', zoneId: 'Z5', position: [29, getElevation(29, 23), 23], capacityM3s: 24, blockagePct: 25, status: 'OPERATIONAL' },
  { id: 'DN_ESTUARY_OUT', name: 'Estuary Tidal Outfall', assetType: 'PRIMARY_CHANNEL', zoneId: 'Z5', position: [17, getElevation(17, 41), 41], capacityM3s: 110, blockagePct: 0, status: 'OPERATIONAL' }
];

const dNodeMap = new Map(drainageNodes.map((d) => [d.id, d]));

function makeDrainEdge(
  id: string,
  name: string,
  fromNodeId: string,
  toNodeId: string,
  channelType: DrainageEdge['channelType'],
  widthMeters: number,
  capacityM3s: number
): DrainageEdge {
  const a = dNodeMap.get(fromNodeId)!;
  const b = dNodeMap.get(toNodeId)!;
  const geometry = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const x = Number((a.position[0] + (b.position[0] - a.position[0]) * t).toFixed(2));
    const z = Number((a.position[2] + (b.position[2] - a.position[2]) * t).toFixed(2));
    return { x, y: getElevation(x, z), z };
  });
  return { id, name, fromNodeId, toNodeId, channelType, widthMeters, capacityM3s, geometry, zoneId: a.zoneId };
}

const drainageEdges: DrainageEdge[] = [
  makeDrainEdge('DE_1', 'Greenfield-Pump Drain', 'DN_Z3_1', 'DN_Z3_PUMP', 'STORM_DRAIN', 0.45, 14),
  makeDrainEdge('DE_2', 'Greenfield-Lake 1 Channel', 'DN_Z3_PUMP', 'DN_LAKE1', 'SECONDARY_CHANNEL', 0.65, 22),
  makeDrainEdge('DE_3', 'Lake 1-Varunapur Link', 'DN_LAKE1', 'DN_Z4_1', 'SECONDARY_CHANNEL', 0.65, 24),
  makeDrainEdge('DE_4', 'Varunapur Core-Culvert Drain', 'DN_Z4_1', 'DN_Z4_CUL', 'STORM_DRAIN', 0.5, 20),
  makeDrainEdge('DE_5', 'Culvert-Outfall Pump Channel', 'DN_Z4_CUL', 'DN_Z4_PUMP', 'SECONDARY_CHANNEL', 0.7, 28),
  makeDrainEdge('DE_6', 'Outfall Pump-Varuna River', 'DN_Z4_PUMP', 'DN_RIVER_OUTFALL', 'PRIMARY_CHANNEL', 0.9, 45),
  makeDrainEdge('DE_7', 'Lake 2-Varuna River Spill', 'DN_LAKE2', 'DN_RIVER_OUTFALL', 'PRIMARY_CHANNEL', 0.85, 38),
  makeDrainEdge('DE_8', 'East Urban-Lake 3 Drain', 'DN_Z5_1', 'DN_LAKE3', 'STORM_DRAIN', 0.5, 18),
  makeDrainEdge('DE_9', 'Lake 3-Madhavpur Channel', 'DN_LAKE3', 'DN_Z5_PUMP', 'SECONDARY_CHANNEL', 0.75, 26),
  makeDrainEdge('DE_10', 'Madhavpur-Estuary Outfall', 'DN_Z5_PUMP', 'DN_ESTUARY_OUT', 'PRIMARY_CHANNEL', 0.95, 42)
];

// Write all files
fs.writeFileSync(path.join(OUT_DIR, 'road_nodes.json'), JSON.stringify(nodes, null, 2));
fs.writeFileSync(path.join(OUT_DIR, 'road_edges.json'), JSON.stringify(edges, null, 2));
fs.writeFileSync(path.join(OUT_DIR, 'bridges.json'), JSON.stringify(bridges, null, 2));
fs.writeFileSync(path.join(OUT_DIR, 'building_footprints.json'), JSON.stringify(buildings, null, 2));
fs.writeFileSync(
  path.join(OUT_DIR, 'drainage_network.json'),
  JSON.stringify({ nodes: drainageNodes, edges: drainageEdges }, null, 2)
);

console.log(
  `Generated dense infrastructure dataset: ${nodes.length} road nodes, ${edges.length} road edges, ${bridges.length} bridges, ${buildings.length} buildings, ${drainageNodes.length} drainage nodes, ${drainageEdges.length} drainage edges.`
);
