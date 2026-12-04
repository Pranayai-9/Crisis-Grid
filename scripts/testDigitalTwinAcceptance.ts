import assert from 'node:assert/strict';
import { WORLD_CONFIG } from '../src/spatial/worldConfig';
import { getRiverElevationAt, RIVER_SPINE_SAMPLES } from '../src/spatial/riverSpline';
import { getElevation } from '../src/spatial/elevation';
import { stepSimulation, TwinSimulationState, TWIN_SCENARIOS } from '../src/simulation/stepSimulation';
import { calculateHydrologicalTelemetry, calculateDynamicBridgeStates } from '../src/simulation/hydrology';
import { INITIAL_ZONES, INITIAL_ROADS, INITIAL_INCIDENTS, INITIAL_RESOURCES, INITIAL_BRIDGES } from '../src/data/mockData';
import infraData from '../src/data/varuna_infrastructure.json';
import settlementsData from '../src/data/varuna_settlements.json';

function createInitialState(scenarioId: TwinSimulationState['scenarioId'] = 'SCENARIO_A'): TwinSimulationState {
  const sc = TWIN_SCENARIOS.find((s) => s.id === scenarioId)!;
  return {
    scenarioId: sc.id,
    isRunning: false,
    simulationTime: 0,
    speed: 1,
    rainfallIntensity: sc.initialRainfallMmHr,
    damRelease: sc.initialDamReleasePct,
    drainageEffectiveness: sc.initialDrainageEffPct,
    riverLevelOffset: sc.initialRiverOffsetPct,
    reservoirLevel: sc.initialReservoirPct,
    riverLevel: 2.4,
    zones: INITIAL_ZONES.slice(0, 5),
    roads: INITIAL_ROADS,
    incidents: INITIAL_INCIDENTS,
    resources: INITIAL_RESOURCES,
    selectedEntityId: null,
    eventHistory: []
  };
}

// TEST 2: Geographical Integrity
{
  assert(WORLD_CONFIG.RESERVOIR_CENTER.z < WORLD_CONFIG.DAM_POSITION.z, 'Reservoir must be north/upstream of Dam');
  assert(getElevation(WORLD_CONFIG.RESERVOIR_CENTER.x, WORLD_CONFIG.RESERVOIR_CENTER.z) > getElevation(0, 4), 'Reservoir must be higher than Varunapur urban core');
  for (let i = 1; i < RIVER_SPINE_SAMPLES.length; i++) {
    assert(
      RIVER_SPINE_SAMPLES[i].y <= RIVER_SPINE_SAMPLES[i - 1].y,
      `River must flow downhill at sample ${i}`
    );
  }
  assert.equal(getRiverElevationAt(1), 0, 'River mouth reaches sea level Y=0');
  assert.equal(settlementsData.settlements.length, 10, '10 settlements present');
  assert(infraData.bridges.length === 3, '3 bridges present');
  console.log('TEST 2 PASSED: Geographical integrity verified');
}

// TEST 3: Simulation Control (Step Forward & Speed Scaling)
{
  const s0 = createInitialState('SCENARIO_A');
  const s1 = stepSimulation(s0, 5 * 1);
  const s2 = stepSimulation(s0, 5 * 2);
  const s5 = stepSimulation(s0, 5 * 5);
  const s10 = stepSimulation(s0, 5 * 10);
  assert.equal(s1.simulationTime, 5);
  assert.equal(s2.simulationTime, 10);
  assert.equal(s5.simulationTime, 25);
  assert.equal(s10.simulationTime, 50);
  console.log('TEST 3 PASSED: Simulation step & speed progression verified');
}

// TEST 4: Environmental Interaction (Rainfall, Dam Release, Drainage)
{
  const base = createInitialState('SCENARIO_A');

  const lowRain = stepSimulation({ ...base, rainfallIntensity: 30 }, 5);
  const highRain = stepSimulation({ ...base, rainfallIntensity: 120 }, 5);
  assert(highRain.riverLevel > lowRain.riverLevel, 'Rainfall 30->120 mm/hr must raise riverLevel');
  assert(highRain.reservoirLevel > lowRain.reservoirLevel, 'Rainfall 30->120 mm/hr must raise reservoirLevel');

  const lowDam = stepSimulation({ ...base, damRelease: 15 }, 5);
  const highDam = stepSimulation({ ...base, damRelease: 90 }, 5);
  assert(highDam.riverLevel > lowDam.riverLevel, 'Increasing dam release must raise downstream riverLevel');

  const goodDrain = stepSimulation({ ...base, drainageEffectiveness: 90 }, 5);
  const poorDrain = stepSimulation({ ...base, drainageEffectiveness: 10 }, 5);
  const z4Good = goodDrain.zones.find((z) => z.code === 'Z4')!;
  const z4Poor = poorDrain.zones.find((z) => z.code === 'Z4')!;
  assert(z4Poor.waterLevelMeters > z4Good.waterLevelMeters, 'Reducing drainage effectiveness must worsen Z4 water level');
  assert(z4Poor.hospitalCapacityStress > z4Good.hospitalCapacityStress, 'Reducing drainage effectiveness must worsen Z4 stress');
  console.log('TEST 4 PASSED: Environmental controls drive simulation model');
}

// TEST 5: Infrastructure Disruption (Bridge B2 failure under surge)
{
  const surgeTelemetry = calculateHydrologicalTelemetry({
    heavyRainfallMmHr: 180,
    damReleaseCusecs: 75000,
    reservoirStoragePercent: 104,
    drainageLeakPercent: 60
  });
  const updatedBridges = calculateDynamicBridgeStates(INITIAL_BRIDGES, surgeTelemetry);
  const b2 = updatedBridges.find((b) => b.code === 'B2')!;
  assert(b2.status === 'SUBMERGED' || b2.status === 'CAUTION', `Bridge B2 must degrade under surge, got ${b2.status}`);
  console.log('TEST 5 PASSED: Bridge B2 disruption verified ->', b2.status);
}

// TEST 6: Zone Inspection (Z5 / zone-e)
{
  const st = stepSimulation(createInitialState('SCENARIO_A'), 15);
  const z5 = st.zones.find((z) => z.code === 'Z5')!;
  assert(z5 && z5.name.includes('East'), 'Z5 present');
  assert(z5.populationExposed > 0, 'Z5 exposed population > 0');
  assert(z5.activeIncidents > 0, 'Z5 active incidents > 0');
  assert(z5.priorityScore > 0, 'Z5 priority score > 0');
  assert(z5.reasoning.length > 0, 'Z5 contributing factors present');
  console.log('TEST 6 PASSED: Zone Z5 inspection fields verified');
}

// TEST 7: Reproducibility
{
  const runScenario = () => {
    let s = createInitialState('SCENARIO_B');
    for (let i = 0; i < 6; i++) {
      s = stepSimulation(s, 5);
    }
    return s;
  };
  const run1 = runScenario();
  const run2 = runScenario();
  assert.deepEqual(run1, run2, 'Repeated runs from identical initial state must match byte-for-byte');
  console.log('TEST 7 PASSED: Exact reproducibility verified');
}
