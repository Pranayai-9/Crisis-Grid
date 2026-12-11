import settlements from '../../src/data/varuna_settlements.json';
import { readFileSync } from 'node:fs';
import { stepSimulation } from '../../src/simulation/stepSimulation';
import { planDetail } from './planning';
import { evaluateTacticalNetwork, computeZonalUrgency, runOptimizedAllocationAndRouting } from '../../src/engine/tacticalOperationsEngine';
import { computeLiveEmergencyRoutes, analyzeSettlementNetwork, type LiveEdgeState } from '../../src/digital-twin/network/routingEngine';

const request = JSON.parse(readFileSync(0, 'utf8'));
function evaluate() {
  if (process.argv[2] === 'step') return stepSimulation(request.state, request.minutes, request.weights);
  if (process.argv[2] === 'dradi') return planDetail(request.state, request.previous, request.event, request.previousAssignments);
  if (process.argv[2] === 'routes') {
    const edges = new Map<string, LiveEdgeState>(request.edges);
    const failed = new Set<string>(request.failedBridges);
    const site = settlements.settlements.find(s => s.id === request.settlementId);
    const report = site ? analyzeSettlementNetwork(site.id, site.name, site.nearestRoadNodeId, edges, failed) : null;
    return {report, routes:report ? [report.nearestHospital, report.nearestShelter, report.nearestWarehouse].filter(Boolean) : computeLiveEmergencyRoutes(edges, failed)};
  }
  const adversity = {...request.adversity, blockedBridges:new Set<string>(request.adversity.blockedBridges)};
  const {edgeTelemetry, liveEdgeStates} = evaluateTacticalNetwork(adversity);
  const urgencyReports = computeZonalUrgency(adversity, edgeTelemetry);
  const plan = runOptimizedAllocationAndRouting(request.skus, urgencyReports, liveEdgeStates, adversity.blockedBridges, adversity);
  return {...plan, urgencyReports, edgeTelemetry:[...edgeTelemetry]};
}
process.stdout.write(JSON.stringify(evaluate()));
