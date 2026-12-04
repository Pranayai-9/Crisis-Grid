import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import roadNodes from '../src/data/varuna-infrastructure/road_nodes.json';
import roadEdges from '../src/data/varuna-infrastructure/road_edges.json';
import bridges from '../src/data/varuna-infrastructure/bridges.json';
import buildings from '../src/data/varuna-infrastructure/building_footprints.json';
import drainage from '../src/data/varuna-infrastructure/drainage_network.json';
import infraData from '../src/data/varuna_infrastructure.json';
import { computeLiveEmergencyRoutes, LiveEdgeState } from '../src/digital-twin/network/routingEngine';

const nodeIds = new Set(roadNodes.map((n) => n.id));
const edgeIds = new Set(roadEdges.map((e) => e.id));
const validZones = new Set(['Z1', 'Z2', 'Z3', 'Z4', 'Z5']);

// 1. Road endpoints
for (const e of roadEdges) {
  assert(nodeIds.has(e.startNodeId), `Missing startNodeId ${e.startNodeId} on ${e.id}`);
  assert(nodeIds.has(e.endNodeId), `Missing endNodeId ${e.endNodeId} on ${e.id}`);
  assert(e.geometry.length >= 2, `Invalid geometry on ${e.id}`);
}

// 2. Graph connectivity (BFS from Varunapur Core)
const adj = new Map<string, string[]>();
for (const e of roadEdges) {
  if (!adj.has(e.startNodeId)) adj.set(e.startNodeId, []);
  if (!adj.has(e.endNodeId)) adj.set(e.endNodeId, []);
  adj.get(e.startNodeId)!.push(e.endNodeId);
  adj.get(e.endNodeId)!.push(e.startNodeId);
}
const visited = new Set<string>(['N_SH27_VARUNAPUR_C']);
const queue = ['N_SH27_VARUNAPUR_C'];
while (queue.length > 0) {
  const curr = queue.shift()!;
  for (const nxt of adj.get(curr) ?? []) {
    if (!visited.has(nxt)) {
      visited.add(nxt);
      queue.push(nxt);
    }
  }
}
assert.equal(visited.size, roadNodes.length, `Disconnected nodes: ${roadNodes.length - visited.size}`);

// 3. Bridges
for (const b of bridges) {
  assert(edgeIds.has(b.edgeId), `Missing bridge edge ${b.edgeId}`);
  assert(nodeIds.has(b.entryNodeId) && nodeIds.has(b.exitNodeId), `Missing bridge nodes on ${b.id}`);
}

// 4. Facility access
for (const f of infraData.facilities) {
  if (f.type === 'RESERVOIR' || f.type === 'WETLAND_COAST') continue;
  assert(nodeIds.has(`N_ACC_${f.id}`), `Missing facility access node for ${f.id}`);
}

// 5. Buildings
for (const b of buildings) {
  assert(validZones.has(b.zoneId), `Invalid zone ${b.zoneId} on building ${b.id}`);
}

// 6. Drainage
const dNodeIds = new Set(drainage.nodes.map((d) => d.id));
for (const de of drainage.edges) {
  assert(dNodeIds.has(de.fromNodeId) && dNodeIds.has(de.toNodeId), `Invalid drainage edge ${de.id}`);
}

// 7. Dijkstra Routing + Bridge B2 Failure Rerouting
const emptyStates = new Map<string, LiveEdgeState>();
const normalRoutes = computeLiveEmergencyRoutes(emptyStates, new Set());
const b2FailedRoutes = computeLiveEmergencyRoutes(emptyStates, new Set(['B2']));

const normalW3H1 = normalRoutes.find((r) => r.id === 'RT_W3_H1')!;
const reroutedW3H1 = b2FailedRoutes.find((r) => r.id === 'RT_W3_H1')!;
assert(normalW3H1.reachable && normalW3H1.pathEdgeIds.includes('E_SH27_B2'), 'Normal W3->H1 should use Bridge B2');
assert(reroutedW3H1.reachable && !reroutedW3H1.pathEdgeIds.includes('E_SH27_B2'), 'Rerouted W3->H1 must bypass failed Bridge B2');
assert(reroutedW3H1.estimatedMinutes > normalW3H1.estimatedMinutes, 'Rerouted path should take longer');

const report = {
  passed: true,
  timestamp: new Date().toISOString(),
  counts: {
    roadNodes: roadNodes.length,
    roadEdges: roadEdges.length,
    connectedNodes: visited.size,
    bridges: bridges.length,
    buildings: buildings.length,
    drainageNodes: drainage.nodes.length,
    drainageEdges: drainage.edges.length
  },
  routingVerification: {
    normalW3ToH1Minutes: normalW3H1.estimatedMinutes,
    normalUsesB2: true,
    b2FailedW3ToH1Minutes: reroutedW3H1.estimatedMinutes,
    b2BypassedViaB1: reroutedW3H1.pathEdgeIds.includes('E_UPPER_B1')
  }
};

fs.writeFileSync(
  path.resolve(process.cwd(), 'src/data/varuna-infrastructure/validation_report.json'),
  JSON.stringify(report, null, 2)
);

console.log('INFRASTRUCTURE VALIDATION PASSED:', JSON.stringify(report, null, 2));
