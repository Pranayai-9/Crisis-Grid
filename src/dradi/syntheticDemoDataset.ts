import { INITIAL_ZONES, INITIAL_INCIDENTS } from '../data/mockData';
import { Zone, Incident } from '../types';

export interface SyntheticDemoStage {
  stageIndex: number;
  simTime: number;
  timeCode: string;
  title: string;
  narrative: string;
  rainfallMmHr: number;
  unavailableWarehouses: string[];
  failedBridges: string[];
  nh27Blocked: boolean;
  triggerEvent: string;
}

export const SYNTHETIC_DEMO_STAGES: SyntheticDemoStage[] = [
  {
    stageIndex: 0,
    simTime: 0,
    timeCode: 'T+00',
    title: 'Initial Compound Flood (Baseline)',
    narrative:
      'Heavy monsoon rainfall (95 mm/hr) across Varuna District. All 3 warehouses (W1, W2, W3) and all bridges (B1, B2, B3) are operational.',
    rainfallMmHr: 95,
    unavailableWarehouses: [],
    failedBridges: [],
    nh27Blocked: false,
    triggerEvent: 'INITIAL_STATE'
  },
  {
    stageIndex: 1,
    simTime: 20,
    timeCode: 'T+20',
    title: 'First Optimal Allocation & Dispatch',
    narrative:
      'DRADI estimates zone demands, filters capable units, solves discrete unit dispatch + Min-Cost Flow from W1/W2/W3, and computes shortest Dijkstra routes.',
    rainfallMmHr: 118,
    unavailableWarehouses: [],
    failedBridges: [],
    nh27Blocked: false,
    triggerEvent: 'FIRST_OPTIMIZATION'
  },
  {
    stageIndex: 2,
    simTime: 35,
    timeCode: 'T+35',
    title: 'W1 Warehouse Inventory Unavailable',
    narrative:
      'Greenfield West Supply Hub (W1) is inundated and its inventory is marked UNAVAILABLE. DRADI redistributes water & food flows to W2 and W3 and reroutes supply trucks.',
    rainfallMmHr: 132,
    unavailableWarehouses: ['W1'],
    failedBridges: [],
    nh27Blocked: false,
    triggerEvent: 'W1_INVENTORY_UNAVAILABLE'
  },
  {
    stageIndex: 3,
    simTime: 50,
    timeCode: 'T+50',
    title: 'Bridge B2 Failure → Dynamic Rerouting',
    narrative:
      'Bridge B2 (Central–East SH-27 crossing) fails under river surge. Routes crossing B2 are invalidated; DRADI reroutes W3 & eastern units via Bridge B1 / NH-48.',
    rainfallMmHr: 145,
    unavailableWarehouses: ['W1'],
    failedBridges: ['B2'],
    nh27Blocked: false,
    triggerEvent: 'BRIDGE_B2_FAILURE'
  },
  {
    stageIndex: 4,
    simTime: 70,
    timeCode: 'T+70',
    title: 'Revised Optimal Dispatch & Recovery',
    narrative:
      'Revised plan stabilized with 0 hard-constraint violations. Critical demand prioritization and equity dispersion outperform static and greedy baselines.',
    rainfallMmHr: 110,
    unavailableWarehouses: ['W1'],
    failedBridges: ['B2'],
    nh27Blocked: false,
    triggerEvent: 'REVISED_DISPATCH_STABILIZED'
  }
];

export function buildDemoZonesForStage(stage: SyntheticDemoStage): Zone[] {
  const boost = stage.stageIndex * 0.45;
  return INITIAL_ZONES.slice(0, 5).map((z) => ({
    ...z,
    waterLevelMeters: Number((z.waterLevelMeters + boost).toFixed(2)),
    populationExposed: Math.round(z.populationExposed * (1 + stage.stageIndex * 0.06)),
    severity:
      stage.stageIndex >= 2 && (z.code === 'Z3' || z.code === 'Z4' || z.code === 'Z5')
        ? 'CRITICAL'
        : z.severity
  }));
}

export function buildDemoIncidentsForStage(stage: SyntheticDemoStage): Incident[] {
  return INITIAL_INCIDENTS.map((inc, idx) => ({
    ...inc,
    urgencyScore: Math.min(100, inc.urgencyScore + stage.stageIndex * 4 + (idx % 3))
  }));
}
