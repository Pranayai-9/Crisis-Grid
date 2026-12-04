import zones from '../src/data/varuna_zones.json';
import settlementsData from '../src/data/varuna_settlements.json';
import roadGraph from '../src/data/varuna_road_graph.json';
import infraData from '../src/data/varuna_infrastructure.json';
import { getElevation } from '../src/spatial/elevation';
import { getZoneAt } from '../src/spatial/zoneUtils';

const errors: string[] = [];

// 1. Verify 5 macro-zones & all 12 legacy sub-zones
if (zones.length !== 5) {
  errors.push(`Expected 5 macro-zones, found ${zones.length}`);
}
const mappedSubZones = zones.flatMap((z) => z.subZoneIds);
const uniqueSubZones = new Set(mappedSubZones);
if (mappedSubZones.length !== 12 || uniqueSubZones.size !== 12) {
  errors.push(`Expected 12 unique mapped subZoneIds, got ${mappedSubZones.length} (${uniqueSubZones.size} unique)`);
}

// 2. Verify 10 settlements, 0 duplicate IDs, valid zones, valid road nodes
const { settlements, urbanCores } = settlementsData;
if (settlements.length !== 10) {
  errors.push(`Expected 10 settlements, found ${settlements.length}`);
}
const nodeIds = new Set(roadGraph.nodes.map((n) => n.id));
const seenIds = new Set<string>();

for (const s of settlements) {
  if (seenIds.has(s.id)) errors.push(`Duplicate ID: ${s.id}`);
  seenIds.add(s.id);
  if (!nodeIds.has(s.nearestRoadNodeId)) {
    errors.push(`Orphan road node on settlement ${s.id}: ${s.nearestRoadNodeId}`);
  }
  const resolved = getZoneAt(s.position[0], s.position[2]);
  if (resolved.macroZoneId !== s.zoneId) {
    errors.push(`Zone mismatch on settlement ${s.id}: expected ${s.zoneId}, resolved ${resolved.macroZoneId}`);
  }
  const expectedY = getElevation(s.position[0], s.position[2]);
  if (Math.abs(expectedY - s.position[1]) > 0.01) {
    errors.push(`Elevation mismatch on ${s.id}: ${s.position[1]} vs ${expectedY}`);
  }
}

// 3. Verify Infrastructure inventory counts & 0 orphan nodes / duplicates
const { facilities, bridges } = infraData;
const countByType = (t: string) => facilities.filter((f) => f.type === t).length;

const expectedCounts: Record<string, number> = {
  HOSPITAL: 5,
  SHELTER: 7,
  WAREHOUSE: 3,
  EOC: 1,
  FIRE_STATION: 1,
  DAM: 1,
  RESERVOIR: 1,
  WETLAND_COAST: 1
};

for (const [type, expected] of Object.entries(expectedCounts)) {
  const actual = countByType(type);
  if (actual !== expected) {
    errors.push(`Expected ${expected} ${type}, found ${actual}`);
  }
}

if (bridges.length !== 3) {
  errors.push(`Expected 3 bridges, found ${bridges.length}`);
}

for (const f of [...facilities, ...bridges]) {
  if (seenIds.has(f.id)) errors.push(`Duplicate ID: ${f.id}`);
  seenIds.add(f.id);
  if (!nodeIds.has(f.nearestRoadNodeId)) {
    errors.push(`Orphan road node on facility ${f.id}: ${f.nearestRoadNodeId}`);
  }
  const resolved = getZoneAt(f.position[0], f.position[2]);
  if (resolved.macroZoneId !== f.zoneId) {
    errors.push(`Zone mismatch on facility ${f.id}: expected ${f.zoneId}, resolved ${resolved.macroZoneId}`);
  }
}

if (errors.length > 0) {
  console.error('VALIDATION FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log('VALIDATION PASSED:');
console.log(` - Macro-zones: ${zones.length} (covering ${uniqueSubZones.size} legacy sub-zones)`);
console.log(` - Settlements: ${settlements.length} + ${urbanCores.length} urban cores`);
console.log(` - Road Graph: ${roadGraph.nodes.length} nodes, ${roadGraph.edges.length} edges`);
console.log(` - Infrastructure: 5 Hospitals, 7 Shelters, 3 Warehouses, 1 EOC, 1 Fire Station, 1 Dam, 1 Reservoir, 1 Wetland/Coast, ${bridges.length} Bridges`);
console.log(' - 0 orphan nodes, 0 duplicate IDs, 100% zone & elevation consistency.');
