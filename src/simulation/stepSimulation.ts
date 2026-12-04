import {
  Zone,
  RoadSegment,
  Incident,
  Resource,
  PriorityWeights,
  SeverityLevel
} from '../types';
import { updateZonePriorities } from './engine';

export type TwinScenarioId =
  | 'SCENARIO_A'
  | 'SCENARIO_B'
  | 'SCENARIO_C'
  | 'SCENARIO_D';

export interface TwinScenarioConfig {
  id: TwinScenarioId;
  name: string;
  description: string;
  initialRainfallMmHr: number;
  initialDamReleasePct: number;
  initialDrainageEffPct: number;
  initialRiverOffsetPct: number;
  initialReservoirPct: number;
  landslideActive?: boolean;
}

export const TWIN_SCENARIOS: TwinScenarioConfig[] = [
  {
    id: 'SCENARIO_A',
    name: 'Scenario A: Compound Flood',
    description:
      'Heavy rainfall, rising reservoir levels, downstream flooding and urban drainage failure.',
    initialRainfallMmHr: 112,
    initialDamReleasePct: 45,
    initialDrainageEffPct: 55,
    initialRiverOffsetPct: 35,
    initialReservoirPct: 91
  },
  {
    id: 'SCENARIO_B',
    name: 'Scenario B: Dam Release',
    description:
      'Sudden release of reservoir water, rising downstream river levels and potential settlement isolation.',
    initialRainfallMmHr: 65,
    initialDamReleasePct: 82,
    initialDrainageEffPct: 80,
    initialRiverOffsetPct: 55,
    initialReservoirPct: 102
  },
  {
    id: 'SCENARIO_C',
    name: 'Scenario C: Urban Flash Flood',
    description:
      'Intense rainfall, overwhelmed drainage, urban flooding, medical emergencies and road closures.',
    initialRainfallMmHr: 142,
    initialDamReleasePct: 30,
    initialDrainageEffPct: 20,
    initialRiverOffsetPct: 40,
    initialReservoirPct: 86
  },
  {
    id: 'SCENARIO_D',
    name: 'Scenario D: Landslide and Flood Cascade',
    description:
      'Mountain slope failure, road disruption, river obstruction and downstream flood impact.',
    initialRainfallMmHr: 128,
    initialDamReleasePct: 60,
    initialDrainageEffPct: 65,
    initialRiverOffsetPct: 48,
    initialReservoirPct: 95,
    landslideActive: true
  }
];

export type AlarmCategory =
  | 'ZONAL'
  | 'GEOGRAPHICAL'
  | 'INFRASTRUCTURAL'
  | 'ROAD_NETWORK';

export interface TwinAlarm {
  id: string;
  category: AlarmCategory;
  severity: 'WARNING' | 'CRITICAL';
  zoneId: string;
  title: string;
  detail: string;
  position?: [number, number, number];
}

export interface SimulationEvent {
  id: string;
  timeMinutes: number;
  title: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
}

export interface TwinSimulationState {
  scenarioId: TwinScenarioId;
  isRunning: boolean;
  simulationTime: number; // elapsed simulated minutes
  speed: 1 | 2 | 5 | 10;

  rainfallIntensity: number;      // 0 - 150 mm/hr
  damRelease: number;             // 0 - 100 %
  drainageEffectiveness: number;  // 0 - 100 %
  riverLevelOffset: number;       // 0 - 100 %

  reservoirLevel: number;         // % storage (50 - 110)
  riverLevel: number;             // meters (1.8 - 7.9)

  zones: Zone[];
  roads: RoadSegment[];
  incidents: Incident[];
  resources: Resource[];

  selectedEntityId: string | null;
  eventHistory: SimulationEvent[];
  activeAlarms?: TwinAlarm[];
}

function classifySeverity(waterM: number, roadAccess: number, stress: number): SeverityLevel {
  if (waterM >= 5.0 || roadAccess <= 45 || stress >= 82) return 'CRITICAL';
  if (waterM >= 4.0 || roadAccess <= 65 || stress >= 68) return 'HIGH';
  if (waterM >= 2.9 || roadAccess <= 80 || stress >= 50) return 'MODERATE';
  return 'LOW';
}

/**
 * Pure, deterministic simulation step function.
 * Identical starting conditions and inputs always produce identical outputs.
 */
export function stepSimulation(
  currentState: TwinSimulationState,
  deltaMinutes: number,
  weights: PriorityWeights = {
    exposure: 25,
    incidentGrowth: 25,
    hazardSeverity: 20,
    capacityStress: 20,
    infrastructureRisk: 10
  }
): TwinSimulationState {
  const prevTime = currentState.simulationTime;
  const nextTime = prevTime + Math.max(0, deltaMinutes);
  const newEvents: SimulationEvent[] = [...currentState.eventHistory];

  const pushEventOnce = (id: string, title: string, severity: SimulationEvent['severity']) => {
    if (!newEvents.some((e) => e.id === id)) {
      newEvents.unshift({ id, timeMinutes: nextTime, title, severity });
    }
  };

  // 1. Scheduled scenario events (deterministic by elapsed time)
  let effectiveRain = currentState.rainfallIntensity;
  let effectiveDam = currentState.damRelease;
  let effectiveDrainage = currentState.drainageEffectiveness;

  if (nextTime >= 10 && prevTime < 10) {
    pushEventOnce('EVT_T10', 'T+10m: Upstream catchment runoff surges into Varuna River', 'WARNING');
  }
  if (nextTime >= 20 && prevTime < 20) {
    pushEventOnce('EVT_T20', 'T+20m: Low-lying floodplain settlements (Z3/Z4) report rising water', 'WARNING');
  }
  if (nextTime >= 30 && prevTime < 30) {
    pushEventOnce('EVT_T30', 'T+30m: Urban storm drainage capacity overwhelmed in Varunapur', 'CRITICAL');
    if (currentState.scenarioId === 'SCENARIO_C') {
      effectiveDrainage = Math.max(10, effectiveDrainage - 10);
    }
  }
  if (nextTime >= 45 && prevTime < 45) {
    pushEventOnce('EVT_T45', 'T+45m: Downstream delta & Bridge B2/B3 approaches threatened', 'CRITICAL');
    if (currentState.scenarioId === 'SCENARIO_B') {
      effectiveDam = Math.min(100, effectiveDam + 8);
    }
  }
  if (nextTime >= 55 && prevTime < 55) {
    pushEventOnce('EVT_T55', 'T+55m: Coastal & wetland waterlogging intensifies in Z5', 'CRITICAL');
  }

  // 2. Reservoir & River hydrology (deterministic)
  const inflowFactor = (effectiveRain / 150) * 0.45;
  const outflowFactor = (effectiveDam / 100) * 0.35;
  const deltaStorage = deltaMinutes * (inflowFactor - outflowFactor) * 0.35;
  const nextReservoir = Number(
    Math.max(55, Math.min(108, currentState.reservoirLevel + deltaStorage)).toFixed(1)
  );

  const damContribution = (effectiveDam / 100) * 3.6;
  const rainContribution = (effectiveRain / 150) * 1.9;
  const offsetContribution = (currentState.riverLevelOffset / 100) * 1.1;
  const timeProgression = Math.min(0.9, (nextTime / 60) * 0.55);

  const nextRiverLevel = Number(
    Math.min(7.9, Math.max(1.8, 1.8 + damContribution + rainContribution + offsetContribution + timeProgression)).toFixed(2)
  );

  const drainageLoss = (100 - effectiveDrainage) / 100;

  // 3. Update Zone-level flood conditions
  const updatedZonesRaw = currentState.zones.map((z) => {
    const isUrban = z.code === 'Z3' || z.code === 'Z4' || z.code === 'Z5';
    const isMountain = z.code === 'Z1';
    const isDownstream = z.code === 'Z4' || z.code === 'Z5';

    const zoneRain = Math.round(effectiveRain * (isMountain ? 1.25 : 0.95));
    const localWater = Number(
      Math.min(
        7.8,
        Math.max(
          1.2,
          nextRiverLevel * (isMountain ? 0.55 : isDownstream ? 1.04 : 0.88) +
            (isUrban ? drainageLoss * 1.45 : 0)
        )
      ).toFixed(2)
    );

    const roadPenalty =
      (localWater > 3.6 ? (localWater - 3.6) * 16 : 0) +
      (isUrban ? drainageLoss * 22 : 0) +
      (currentState.scenarioId === 'SCENARIO_D' && isMountain ? 28 : 0);

    const roadAccess = Math.round(Math.max(12, Math.min(98, 95 - roadPenalty)));
    const popExposed = Math.round(
      z.totalPopulation * Math.min(0.96, Math.max(0.08, (localWater - 1.5) / 5.8 + (isUrban ? drainageLoss * 0.25 : 0)))
    );
    const activeIncidents = Math.max(
      2,
      Math.round(4 + (localWater - 1.8) * 3.2 + (isUrban ? drainageLoss * 8 : 0))
    );
    const hospitalStress = Math.round(Math.min(99, Math.max(25, 35 + activeIncidents * 2.4 + drainageLoss * 18)));
    const shelterOcc = Math.round(Math.min(100, Math.max(20, 30 + (popExposed / Math.max(1, z.totalPopulation)) * 75)));
    const severity = classifySeverity(localWater, roadAccess, hospitalStress);

    return {
      ...z,
      rainfallMm6h: zoneRain,
      waterLevelMeters: localWater,
      roadAccessibilityPercent: roadAccess,
      populationExposed: popExposed,
      activeIncidents,
      hospitalCapacityStress: hospitalStress,
      shelterOccupancy: shelterOcc,
      severity
    };
  });

  // 4. Recalculate zone priorities using existing CrisisGrid engine
  const prioritizedZones = updateZonePriorities(updatedZonesRaw, weights);

  // 5. Update Road Accessibility deterministically
  const updatedRoads = currentState.roads.map((road) => {
    const fromZone = prioritizedZones.find((z) => z.id === road.fromZoneId);
    const toZone = prioritizedZones.find((z) => z.id === road.toZoneId);
    const maxWater = Math.max(fromZone?.waterLevelMeters ?? 2.0, toZone?.waterLevelMeters ?? 2.0);
    const depthCm = Math.max(0, Math.round((maxWater - 3.4) * 28));

    let status: RoadSegment['status'] = 'CLEAR';
    if (depthCm >= 45 || (currentState.scenarioId === 'SCENARIO_D' && road.fromZoneId === 'zone-a')) {
      status = 'BLOCKED';
    } else if (depthCm >= 20) {
      status = 'FLOODED';
    } else if (depthCm >= 8) {
      status = 'CAUTION';
    }

    return {
      ...road,
      inundationDepthCm: depthCm,
      status,
      accessibilityPercent: status === 'BLOCKED' ? 0 : status === 'FLOODED' ? 35 : status === 'CAUTION' ? 70 : 100
    };
  });

  // 6. Escalate incident urgency deterministically
  const updatedIncidents = currentState.incidents.map((inc) => {
    const z = prioritizedZones.find((zn) => zn.id === inc.zoneId);
    if (!z || inc.status === 'RESOLVED') return inc;
    const sev: SeverityLevel =
      z.waterLevelMeters >= 5.2 ? 'CRITICAL' : z.waterLevelMeters >= 4.0 ? 'HIGH' : inc.severity;
    return {
      ...inc,
      severity: sev,
      urgencyScore: Math.min(100, Math.round(50 + z.waterLevelMeters * 8))
    };
  });

  // 7. Generate multi-level alarms (Zonal, Geographical, Infrastructural, Road Network)
  const activeAlarms: TwinAlarm[] = [];

  for (const z of prioritizedZones) {
    if (z.severity === 'CRITICAL' || z.severity === 'HIGH') {
      activeAlarms.push({
        id: `ALM_ZONE_${z.code}`,
        category: 'ZONAL',
        severity: z.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
        zoneId: z.code,
        title: `${z.code} ${z.severity} FLOOD ALERT`,
        detail: `${z.populationExposed.toLocaleString()} exposed · ${z.waterLevelMeters}m stage`
      });
    }
  }

  if (nextReservoir >= 98 || effectiveDam >= 75) {
    activeAlarms.push({
      id: 'ALM_GEO_DAM',
      category: 'GEOGRAPHICAL',
      severity: nextReservoir >= 102 ? 'CRITICAL' : 'WARNING',
      zoneId: 'Z1',
      title: 'DAM SURGE / OVERTOPPING RISK',
      detail: `Reservoir ${nextReservoir}% · Spillway ${effectiveDam}%`,
      position: [2, 13.5, -28]
    });
  }

  if (currentState.scenarioId === 'SCENARIO_D' || (effectiveRain >= 115 && nextTime >= 15)) {
    activeAlarms.push({
      id: 'ALM_GEO_LANDSLIDE',
      category: 'GEOGRAPHICAL',
      severity: 'CRITICAL',
      zoneId: 'Z1',
      title: 'LANDSLIDE HAZARD (PINE VALLEY)',
      detail: 'Slope instability threatening Z1 highland access',
      position: [-46, 17.5, -30]
    });
  }

  if (nextRiverLevel >= 4.8) {
    activeAlarms.push({
      id: 'ALM_GEO_COAST',
      category: 'GEOGRAPHICAL',
      severity: nextRiverLevel >= 5.6 ? 'CRITICAL' : 'WARNING',
      zoneId: 'Z5',
      title: 'ESTUARY & COASTAL WATERLOGGING',
      detail: `Sundarpur & Delta Fields inundation rising (${nextRiverLevel}m)`,
      position: [16, 2.5, 40]
    });
  }

  if (effectiveDrainage <= 50) {
    activeAlarms.push({
      id: 'ALM_INFRA_DRAIN',
      category: 'INFRASTRUCTURAL',
      severity: effectiveDrainage <= 30 ? 'CRITICAL' : 'WARNING',
      zoneId: 'Z4',
      title: 'URBAN DRAINAGE PUMP OVERWHELMED',
      detail: `Drainage effectiveness at ${effectiveDrainage}% · Backflow active`,
      position: [5, 4.5, 11]
    });
  }

  const stressedZone = prioritizedZones.find((z) => z.hospitalCapacityStress >= 80);
  if (stressedZone) {
    activeAlarms.push({
      id: `ALM_INFRA_HOSP_${stressedZone.code}`,
      category: 'INFRASTRUCTURAL',
      severity: 'CRITICAL',
      zoneId: stressedZone.code,
      title: `HOSPITAL CAPACITY STRESS (${stressedZone.code})`,
      detail: `Hospital load ${stressedZone.hospitalCapacityStress}% · Divert trauma`,
      position: [-6, 5.5, 5]
    });
  }

  const blockedRoadsCount = updatedRoads.filter((r) => r.status === 'BLOCKED').length;
  if (blockedRoadsCount > 0) {
    activeAlarms.push({
      id: 'ALM_NET_ROADS',
      category: 'ROAD_NETWORK',
      severity: 'CRITICAL',
      zoneId: 'Z4',
      title: `${blockedRoadsCount} CORRIDOR(S) BLOCKED`,
      detail: 'Dijkstra routing avoiding inundated / disrupted segments'
    });
  }

  return {
    ...currentState,
    simulationTime: nextTime,
    rainfallIntensity: effectiveRain,
    damRelease: effectiveDam,
    drainageEffectiveness: effectiveDrainage,
    reservoirLevel: nextReservoir,
    riverLevel: nextRiverLevel,
    zones: prioritizedZones,
    roads: updatedRoads,
    incidents: updatedIncidents,
    eventHistory: newEvents.slice(0, 25),
    activeAlarms
  };
}

export function formatSimTime(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = Math.floor(totalMinutes % 60);
  return `T+${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
