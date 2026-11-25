import {
  FloodSimulationInputs,
  HydrologicalTelemetry,
  RoadSegment,
  BridgeInfrastructure,
  DrainageInfrastructure,
  FloodSimulationPreset
} from '../types';

export const DEFAULT_FLOOD_INPUTS: FloodSimulationInputs = {
  heavyRainfallMmHr: 112, // mm/hr (Heavy monsoon intensity)
  damReleaseCusecs: 28000, // cusecs (Active radial gate discharge)
  reservoirStoragePercent: 91, // % (Approaching Full Reservoir Level FRL)
  drainageLeakPercent: 35 // % (Sub-surface storm sewer backflow & culvert seepage)
};

export const FLOOD_SIMULATION_PRESETS: FloodSimulationPreset[] = [
  {
    id: 'preset-controlled-spillway',
    name: 'Controlled Spillway Discharge',
    tagline: 'Moderate rainfall • Safe urban drainage • Regular floodway release',
    description:
      'Varuna Dam releases 18,000 cusecs under controlled sluice operation. Reservoir at 82% safe storage. Drainage pump stations at 100% capacity with 0% urban backflow leak.',
    inputs: {
      heavyRainfallMmHr: 45,
      damReleaseCusecs: 18000,
      reservoirStoragePercent: 82,
      drainageLeakPercent: 0
    }
  },
  {
    id: 'preset-monsoon-cloudburst',
    name: 'Monsoon Cloudburst + Urban Sluice Failure',
    tagline: 'Extreme 165 mm/hr downpour • Flap-valve backflow into Varunapur core',
    description:
      'Intense cloudburst over Varunapur city coinciding with 34,000 cusecs dam release. Outfall non-return flap valves malfunction at 65% leak, causing river surge to backflow into urban storm lines.',
    inputs: {
      heavyRainfallMmHr: 165,
      damReleaseCusecs: 34000,
      reservoirStoragePercent: 94,
      drainageLeakPercent: 65
    }
  },
  {
    id: 'preset-dam-inflow-surge',
    name: 'Emergency Dam Inflow Surge',
    tagline: 'Upstream catchment surge • 68,000 cusecs emergency release • Bridge B2 deck risk',
    description:
      'Massive inflow from Western Ghats mountain headwaters pushes Varuna Reservoir to 102% super-storage. All 6 spillway radial gates opened to discharge 68,000 cusecs down Varuna River.',
    inputs: {
      heavyRainfallMmHr: 130,
      damReleaseCusecs: 68000,
      reservoirStoragePercent: 102,
      drainageLeakPercent: 25
    }
  },
  {
    id: 'preset-catastrophic-confluence',
    name: 'Catastrophic Multi-Hazard Confluence',
    tagline: 'Cloudburst 225 mm/hr + 82,000 cusecs Dam surge + 90% urban drainage breach',
    description:
      'Worst-case compound disaster: extreme cloudburst, full emergency spillway release at maximum discharge, 106% reservoir overtopping danger, and complete trunk drain failure with severe urban backflow.',
    inputs: {
      heavyRainfallMmHr: 225,
      damReleaseCusecs: 82000,
      reservoirStoragePercent: 106,
      drainageLeakPercent: 90
    }
  }
];

/**
 * Computes live hydrological telemetry and impacts based on the 4 primary inputs:
 * 1. Heavy Rainfall (mm/hr)
 * 2. Dam Release (cusecs)
 * 3. Reservoir Condition (% storage)
 * 4. Drainage Leak / Sluice failure (%)
 */
export function calculateHydrologicalTelemetry(inputs: FloodSimulationInputs): HydrologicalTelemetry {
  const { heavyRainfallMmHr, damReleaseCusecs, reservoirStoragePercent, drainageLeakPercent } = inputs;

  // 1. Reservoir calculations
  const reservoirInflowCusecs = Math.round(
    14000 + (heavyRainfallMmHr / 250) * 72000 + (reservoirStoragePercent > 95 ? 8000 : 0)
  );
  const reservoirOutflowCusecs = damReleaseCusecs;
  const reservoirLevelM = Number(
    (480.0 + (reservoirStoragePercent / 100) * 22.5).toFixed(1)
  ); // Full Reservoir Level ~500m MSL
  const damGatesOpen = Math.min(6, Math.max(1, Math.ceil((damReleaseCusecs / 85000) * 6)));

  // 2. River Stage at Varunapur Gauging Station
  // Baseline dry stage is 1.8m. Warning is 4.2m. Danger is 5.0m. Overtopping is 6.2m+
  const damContribution = (damReleaseCusecs / 85000) * 4.4;
  const rainContribution = (heavyRainfallMmHr / 250) * 1.6;
  const rawRiverStage = 1.8 + damContribution + rainContribution;
  const riverStageMeters = Number(Math.min(7.9, rawRiverStage).toFixed(2));

  // River flow velocity (m/s)
  const riverVelocityMs = Number((1.2 + (damReleaseCusecs / 85000) * 3.8).toFixed(1));

  // 3. Drainage pump vs backflow leak balance
  // Normal pumping discharge
  const drainagePumpDischargeM3s = Number(
    Math.max(2.0, (1.0 - drainageLeakPercent / 100) * 28.5).toFixed(1)
  );

  // If river stage > 3.8m, head difference drives backflow when drainage leak occurs
  let drainageBackflowM3s = 0;
  if (riverStageMeters > 3.8 && drainageLeakPercent > 0) {
    const headDiff = riverStageMeters - 3.8;
    drainageBackflowM3s = Number(
      ((drainageLeakPercent / 100) * headDiff * 14.2 + (heavyRainfallMmHr / 250) * 6.5).toFixed(1)
    );
  }

  // 4. Inundated Area (km²) across Varuna District
  const baseArea = (riverStageMeters / 7.5) * 38;
  const rainArea = (heavyRainfallMmHr / 250) * 26;
  const leakArea = (drainageLeakPercent / 100) * 15;
  const totalInundatedSqKm = Number(Math.min(84.0, Math.max(8.5, baseArea + rainArea + leakArea)).toFixed(1));

  // 5. Population at Severe Risk
  const populationAtSevereRisk = Math.round(
    14000 + (totalInundatedSqKm / 84) * 46000 + (drainageLeakPercent > 50 ? 8500 : 0)
  );

  // 6. Submerged roads & threatened facilities count
  let inundatedRoadsCount = 0;
  if (heavyRainfallMmHr > 90 || drainageLeakPercent > 25) inundatedRoadsCount += 1; // SH-27 km 6.8
  if (riverStageMeters > 4.8) inundatedRoadsCount += 1; // River Bund road
  if (riverStageMeters > 5.5) inundatedRoadsCount += 1; // Bridge B2 approach
  if (heavyRainfallMmHr > 160 || drainageLeakPercent > 60) inundatedRoadsCount += 1; // Old market link
  if (damReleaseCusecs > 65000) inundatedRoadsCount += 1; // Lowland delta bypass

  let criticalFacilitiesAtRisk = 0;
  if (riverStageMeters >= 4.8 || drainageLeakPercent >= 50) criticalFacilitiesAtRisk += 1; // Central Hospital H1
  if (heavyRainfallMmHr >= 130 || drainageLeakPercent >= 45) criticalFacilitiesAtRisk += 1; // Greenfield Trauma Center H2
  if (riverStageMeters >= 5.2) criticalFacilitiesAtRisk += 1; // Shelter S4 / Stadium
  if (damReleaseCusecs >= 55000) criticalFacilitiesAtRisk += 1; // Bridge B2 / Warehouse Depot
  if (totalInundatedSqKm >= 50) criticalFacilitiesAtRisk += 1; // Madhavpur Clinic H5

  // 7. Composite status label
  let statusLabel: HydrologicalTelemetry['statusLabel'] = 'NORMAL';
  if (riverStageMeters >= 6.2 || totalInundatedSqKm >= 60 || drainageLeakPercent >= 75) {
    statusLabel = 'EXTREME_DISASTER';
  } else if (riverStageMeters >= 5.0 || totalInundatedSqKm >= 40) {
    statusLabel = 'HIGH_FLOOD';
  } else if (riverStageMeters >= 4.2 || totalInundatedSqKm >= 25) {
    statusLabel = 'WARNING';
  }

  return {
    reservoirLevelM,
    reservoirInflowCusecs,
    reservoirOutflowCusecs,
    damGatesOpen,
    riverStageMeters,
    riverVelocityMs,
    drainagePumpDischargeM3s,
    drainageBackflowM3s,
    totalInundatedSqKm,
    populationAtSevereRisk,
    inundatedRoadsCount,
    criticalFacilitiesAtRisk,
    statusLabel
  };
}

/**
 * Updates road statuses and water depth dynamically based on flood simulation inputs
 */
export function calculateDynamicRoadStates(
  roads: RoadSegment[],
  inputs: FloodSimulationInputs,
  telemetry: HydrologicalTelemetry
): RoadSegment[] {
  return roads.map((road) => {
    let status = road.status;
    let inundationDepthCm = road.inundationDepthCm;
    let accessibilityPercent = road.accessibilityPercent;

    if (road.id === 'road-sh27-main') {
      // SH-27 Lifeline corridor - sensitive to rainfall and drainage backflow at km 6.8 culvert
      const waterDepth = Math.round(
        (inputs.heavyRainfallMmHr / 250) * 80 +
        (inputs.drainageLeakPercent / 100) * 45 +
        (telemetry.riverStageMeters > 5.0 ? 25 : 0)
      );
      inundationDepthCm = Math.max(8, waterDepth);

      if (inundationDepthCm >= 85) {
        status = 'BLOCKED';
        accessibilityPercent = 0;
      } else if (inundationDepthCm >= 35) {
        status = 'FLOODED';
        accessibilityPercent = 35;
      } else if (inundationDepthCm >= 15) {
        status = 'CAUTION';
        accessibilityPercent = 75;
      } else {
        status = 'CLEAR';
        accessibilityPercent = 95;
      }
    } else if (road.id === 'road-bridge-b2' || road.name.includes('Central River Bridge')) {
      // Bridge B2 deck clearance above water
      if (telemetry.riverStageMeters >= 5.6) {
        status = 'BLOCKED';
        inundationDepthCm = Math.round((telemetry.riverStageMeters - 5.6) * 100);
        accessibilityPercent = 0;
      } else if (telemetry.riverStageMeters >= 4.8) {
        status = 'CAUTION';
        inundationDepthCm = 15;
        accessibilityPercent = 65;
      } else {
        status = 'CLEAR';
        inundationDepthCm = 0;
        accessibilityPercent = 100;
      }
    } else if (road.id === 'road-river-bund') {
      // River bund embankment
      if (telemetry.riverStageMeters >= 4.6) {
        status = 'BLOCKED';
        inundationDepthCm = Math.round((telemetry.riverStageMeters - 4.2) * 100);
        accessibilityPercent = 10;
      } else if (telemetry.riverStageMeters >= 3.8) {
        status = 'FLOODED';
        inundationDepthCm = 45;
        accessibilityPercent = 40;
      }
    } else if (road.id === 'road-nh48-main' || road.name.includes('NH-48')) {
      // NH-48 arterial primary
      if (telemetry.riverStageMeters >= 6.4 || inputs.damReleaseCusecs >= 70000) {
        status = 'FLOODED';
        inundationDepthCm = 50;
        accessibilityPercent = 45;
      } else if (telemetry.riverStageMeters >= 5.4) {
        status = 'CAUTION';
        inundationDepthCm = 20;
        accessibilityPercent = 80;
      } else {
        status = 'CLEAR';
        inundationDepthCm = 5;
        accessibilityPercent = 95;
      }
    }

    return {
      ...road,
      status,
      inundationDepthCm,
      accessibilityPercent
    };
  });
}

/**
 * Updates bridge clearances and statuses dynamically based on river stage
 */
export function calculateDynamicBridgeStates(
  bridges: BridgeInfrastructure[],
  telemetry: HydrologicalTelemetry
): BridgeInfrastructure[] {
  return bridges.map((bridge) => {
    let status: BridgeInfrastructure['status'] = 'OPEN';
    let deckInundationCm = 0;
    let clearanceAboveWaterM = 3.5;

    if (bridge.code === 'B1') {
      // Ramanahalli Upper River Bridge - High clearance (4.5m baseline)
      clearanceAboveWaterM = Math.max(0, Number((4.5 - (telemetry.riverStageMeters - 1.8)).toFixed(2)));
      if (clearanceAboveWaterM <= 0) {
        status = 'SUBMERGED';
        deckInundationCm = Math.round(Math.abs(clearanceAboveWaterM) * 100);
      } else if (clearanceAboveWaterM < 1.0) {
        status = 'CAUTION';
      }
    } else if (bridge.code === 'B2') {
      // Varunapur Central River Bridge - Medium clearance (3.2m baseline)
      clearanceAboveWaterM = Math.max(0, Number((3.2 - (telemetry.riverStageMeters - 1.8)).toFixed(2)));
      if (telemetry.riverStageMeters >= 5.5 || clearanceAboveWaterM <= 0) {
        status = 'SUBMERGED';
        deckInundationCm = Math.round(Math.max(10, (telemetry.riverStageMeters - 5.5) * 100));
      } else if (telemetry.riverStageMeters >= 4.6) {
        status = 'CAUTION';
      }
    } else if (bridge.code === 'B3') {
      // Estuary Delta Bridge - Tidal buffer
      clearanceAboveWaterM = Math.max(0, Number((3.8 - (telemetry.riverStageMeters - 1.8) * 0.75).toFixed(2)));
      if (telemetry.riverStageMeters >= 6.2) {
        status = 'CAUTION';
      }
    }

    return {
      ...bridge,
      status,
      clearanceAboveWaterM,
      deckInundationCm
    };
  });
}
