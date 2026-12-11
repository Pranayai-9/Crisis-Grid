import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { INITIAL_INCIDENTS, INITIAL_RESOURCES, INITIAL_ROADS, INITIAL_ZONES } from '../src/data/mockData';
import { stepSimulation, TWIN_SCENARIOS, type TwinSimulationState } from '../src/simulation/stepSimulation';
import { planDetail } from '../backend/varuna/planning';
import { buildDemoIncidentsForStage, buildDemoZonesForStage, SYNTHETIC_DEMO_STAGES } from '../src/dradi/syntheticDemoDataset';

for (const scenario of TWIN_SCENARIOS) {
  const state: TwinSimulationState = {
    scenarioId:scenario.id, simulationTime:0, isRunning:false, speed:1, rainfallIntensity:scenario.initialRainfallMmHr,
    damRelease:scenario.initialDamReleasePct, drainageEffectiveness:scenario.initialDrainageEffPct,
    riverLevelOffset:scenario.initialRiverOffsetPct, reservoirLevel:scenario.initialReservoirPct, riverLevel:2.4,
    zones:INITIAL_ZONES.slice(0,5), incidents:INITIAL_INCIDENTS, roads:INITIAL_ROADS, resources:INITIAL_RESOURCES,
    selectedEntityId:null, eventHistory:[]
  };
  const expected = stepSimulation(state, 15);
  const output = execFileSync(process.execPath, ['--import', 'tsx', 'backend/varuna/worker.ts', 'step'], {
    input:JSON.stringify({state, minutes:15}), encoding:'utf8'
  });
  assert.deepEqual(JSON.parse(output), JSON.parse(JSON.stringify(expected)), scenario.id);
}

for (const stage of SYNTHETIC_DEMO_STAGES) {
  const state = {zones:buildDemoZonesForStage(stage), incidents:buildDemoIncidentsForStage(stage),
    simulationTime:stage.simTime, rainfall:stage.rainfallMmHr, version:stage.stageIndex+1,
    failedBridges:stage.failedBridges, unavailable:stage.unavailableWarehouses,
    highwayClosed:stage.nh27Blocked, southAtRisk:stage.stageIndex >= 2};
  const result = planDetail(state);
  assert.equal(result.plan.validationPassed, true);
  assert.equal(result.baselines.length, 4);
  assert.ok(result.demands.every(d => d.fulfilledQuantity + d.outstandingQuantity === d.requestedQuantity));
  const dynamic = result.baselines.at(-1)!;
  const staticRow = result.baselines[2];
  if (stage.stageIndex === 0) {
    assert.equal(staticRow.weightedUnmetDemand, dynamic.weightedUnmetDemand);
    assert.equal(staticRow.avgResponseTimeMin, dynamic.avgResponseTimeMin);
  }
  if (stage.failedBridges.includes('B2')) {
    assert.equal(dynamic.routeFeasibilityPct, 100);
    assert.ok(staticRow.routeFeasibilityPct < 100);
  }
}
console.log('Passed four Varuna twin worker parity checks and five DRADI scenario stages.');
