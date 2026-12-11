import {
  INITIAL_VARUNA_SKUS,
  ResourceSKU,
  VarunaZoneCode,
  VehicleCompatibility
} from '../data/varunaResourceInventory';
import {
  INFRA_ROAD_EDGES,
  INFRA_ROAD_NODES,
  LiveEdgeState,
  findShortestRoute
} from '../digital-twin/network/routingEngine';
import { computeHydroField, sampleHydroAt } from '../spatial/hydroGrid';

export interface AdversityConfig {
  rainfallMmHr: number;
  damReleasePct: number;
  coastalTideSurgeM: number;
  blockedBridges: Set<string>;
  landslideNh48North: boolean;
  evacuationCongestionMult: number; // 1.0 .. 4.0
  z4SignalOutage: boolean;
}

export interface ZonalUrgencyReport {
  zoneId: VarunaZoneCode;
  label: string;
  adversityIndex: number;
  incidentGrowthRate: number;
  predicted30mRisk: number;
  vulnerablePopDensity: number;
  urgencyScore: number;
  incidentCount: number;
  isolatedFacilities: string[];
}

export interface TacticalEdgeTelemetry {
  edgeId: string;
  name: string;
  zoneId: string;
  status: 'OPEN' | 'AT_RISK' | 'BLOCKED';
  depthM: number;
  congestionMult: number;
  mlImpassableProb30m: number;
  effectiveTravelMin: number;
  bridgeId?: string;
}

export interface OptimizedDispatchRoute {
  id: string;
  callsign: string;
  vehicleType: VehicleCompatibility;
  skuId: string;
  skuName: string;
  quantity: number;
  fromWarehouse: 'W1' | 'W2' | 'W3' | 'F1';
  toZone: VarunaZoneCode;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  etaMin: number | null;
  detourDeltaMin: number | null;
  rerouted: boolean;
  reachable: boolean;
}

export interface AutomatedAlert {
  id: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  zoneId: VarunaZoneCode;
  title: string;
  message: string;
  timestampIso: string;
}

export interface BackupPlan {
  planId: string;
  triggerReason: string;
  affectedZone: VarunaZoneCode;
  urgencyLevel: 'WARNING' | 'CRITICAL';
  generatedAtIso: string;
  strategyType:
    | 'CROSS_ZONE_REALLOCATION'
    | 'AMPHIBIOUS_HANDOFF'
    | 'SAFETY_BUFFER_RELEASE'
    | 'MUTUAL_AID_EXTERNAL_REQUEST';
  summary: string;
  skuId: string;
  skuName: string;
  sourceWarehouse: 'W1' | 'W2' | 'W3' | 'F1';
  targetZone: VarunaZoneCode;
  proposedQuantity: number;
  primaryEtaLabel: string;
  backupEtaLabel: string;
  previewEdgeIds: string[];
  status: 'PENDING' | 'APPROVED' | 'MODIFIED' | 'REJECTED';
  operatorId?: string;
  operatorNotes?: string;
}

export interface HitlAuditEntry {
  id: string;
  timestampIso: string;
  planId: string;
  action: 'APPROVED' | 'MODIFIED' | 'REJECTED';
  operatorId: string;
  notes: string;
  affectedZone: VarunaZoneCode;
  summary: string;
  quantity: number;
}

const WAREHOUSE_NODE_MAP: Record<'W1' | 'W2' | 'W3' | 'F1', string> = {
  W1: 'N_SH27_GREENFIELD',
  W2: 'N_Z4_SOUTH_DEPOT',
  W3: 'N_NH48_EAST_JCT',
  F1: 'N_SH27_VARUNAPUR_C'
};

const ZONE_TARGET_NODE: Record<VarunaZoneCode, string> = {
  Z1: 'N_Z1_DAM',
  Z2: 'N_NH48_SRIRAMPUR',
  Z3: 'N_SH27_GREENFIELD',
  Z4: 'N_SH27_VARUNAPUR_C',
  Z5: 'N_NH48_MADHAVPUR',
  DELTA: 'N_Z5_SUNDARPUR'
};

export const ZONE_METADATA: Record<
  VarunaZoneCode,
  { name: string; bounds: { xMin: number; xMax: number; zMin: number; zMax: number }; popWeight: number }
> = {
  Z1: { name: 'Z1 · Mountain–Reservoir', bounds: { xMin: -60, xMax: 60, zMin: -50, zMax: -24 }, popWeight: 0.25 },
  Z2: { name: 'Z2 · Upper River–Agri', bounds: { xMin: -45, xMax: 55, zMin: -28, zMax: -2 }, popWeight: 0.48 },
  Z3: { name: 'Z3 · West Industrial', bounds: { xMin: -60, xMax: -10, zMin: -6, zMax: 24 }, popWeight: 0.68 },
  Z4: { name: 'Z4 · Central Urban (Varunapur)', bounds: { xMin: -16, xMax: 16, zMin: -6, zMax: 24 }, popWeight: 0.95 },
  Z5: { name: 'Z5 · East-Coastal Urban', bounds: { xMin: 12, xMax: 60, zMin: -4, zMax: 38 }, popWeight: 0.82 },
  DELTA: { name: 'Delta · Floodplain & Estuary', bounds: { xMin: -45, xMax: 45, zMin: 20, zMax: 50 }, popWeight: 0.62 }
};

export function evaluateTacticalNetwork(adversity: AdversityConfig) {
  const damCusecs = Math.round((adversity.damReleasePct / 100) * 85000);
  const hydroField = computeHydroField({
    damReleaseCusecs: damCusecs,
    damGatesOpen: Math.max(1, Math.round((adversity.damReleasePct / 100) * 6)),
    reservoirStoragePct: Math.min(100, 65 + adversity.damReleasePct * 0.35),
    rainfallMmHr: adversity.rainfallMmHr,
    coastalTideSurgeM: adversity.coastalTideSurgeM,
    drainageEffectiveness: adversity.z4SignalOutage ? 42 : 64,
    floodStageOffsetY: Math.max(0.1, (adversity.rainfallMmHr / 120) * 0.7 + (adversity.damReleasePct / 100) * 0.6),
    forecastStepMin: 60
  });

  const edgeTelemetry = new Map<string, TacticalEdgeTelemetry>();
  const liveEdgeStates = new Map<string, LiveEdgeState>();
  const nodeMap = new Map(INFRA_ROAD_NODES.map((n) => [n.id, n]));

  for (const edge of INFRA_ROAD_EDGES) {
    const mid = edge.geometry[Math.floor(edge.geometry.length / 2)] ?? { x: 0, y: 2, z: 0 };
    const sample = sampleHydroAt(hydroField, mid.x, mid.z);
    const depthM = sample.depthM;

    let status: 'OPEN' | 'AT_RISK' | 'BLOCKED' = 'OPEN';
    if (edge.bridgeId && adversity.blockedBridges.has(edge.bridgeId)) {
      status = 'BLOCKED';
    } else if (adversity.landslideNh48North && (edge.zoneId === 'Z1' || (edge.zoneId === 'Z2' && mid.z < -16))) {
      status = 'BLOCKED';
    } else if (depthM >= 0.50) {
      status = 'BLOCKED';
    } else if (depthM >= 0.15) {
      status = 'AT_RISK';
    }

    const isZ4Urban = edge.zoneId === 'Z4';
    const signalMult = isZ4Urban && adversity.z4SignalOutage ? 1.45 : 1.0;
    const congMult =
      status === 'OPEN'
        ? Number((adversity.evacuationCongestionMult * signalMult).toFixed(2))
        : status === 'AT_RISK'
        ? Number((1.8 * adversity.evacuationCongestionMult * signalMult).toFixed(2))
        : 99.0;

    const mlProb = Math.min(
      0.99,
      Math.max(
        0.02,
        Number(((depthM / 0.50) * 0.68 + (adversity.rainfallMmHr / 150) * 0.22 + (status === 'BLOCKED' ? 0.35 : 0)).toFixed(2))
      )
    );

    const a = nodeMap.get(edge.startNodeId);
    const b = nodeMap.get(edge.endNodeId);
    const distKm = a && b ? Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) * 0.25 : 2.5;
    const baseMin = Math.max(2, (distKm / Math.max(20, edge.baseSpeedKmh)) * 60);
    const effectiveTravelMin = status === 'BLOCKED' ? 999 : Number((baseMin * congMult).toFixed(1));

    edgeTelemetry.set(edge.id, {
      edgeId: edge.id,
      name: edge.name,
      zoneId: edge.zoneId,
      status,
      depthM: Number(depthM.toFixed(2)),
      congestionMult: congMult,
      mlImpassableProb30m: mlProb,
      effectiveTravelMin,
      bridgeId: edge.bridgeId
    });

    liveEdgeStates.set(edge.id, {
      status,
      floodDepth: Number(depthM.toFixed(2))
    });
  }

  return { hydroField, edgeTelemetry, liveEdgeStates };
}

export function computeZonalUrgency(
  adversity: AdversityConfig,
  edgeTelemetry: Map<string, TacticalEdgeTelemetry>
): ZonalUrgencyReport[] {
  const zones: VarunaZoneCode[] = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'DELTA'];
  return zones.map((zoneId) => {
    const meta = ZONE_METADATA[zoneId];
    const zoneEdges = Array.from(edgeTelemetry.values()).filter((e) => e.zoneId === zoneId);
    const blockedCount = zoneEdges.filter((e) => e.status === 'BLOCKED').length;
    const riskCount = zoneEdges.filter((e) => e.status === 'AT_RISK').length;
    const ratio = zoneEdges.length > 0 ? (blockedCount * 1.0 + riskCount * 0.5) / zoneEdges.length : 0.2;

    const tideBoost = (zoneId === 'Z5' || zoneId === 'DELTA') ? adversity.coastalTideSurgeM * 0.16 : 0;
    const damBoost = (zoneId === 'Z1' || zoneId === 'Z2' || zoneId === 'Z4') ? (adversity.damReleasePct / 100) * 0.35 : 0;
    const adversityIndex = Math.min(1, Number((0.25 + ratio * 0.55 + tideBoost + damBoost).toFixed(2)));
    const incidentGrowthRate = Math.min(1, Number((0.22 + (adversity.rainfallMmHr / 150) * 0.45 + blockedCount * 0.08).toFixed(2)));
    const predicted30mRisk = Math.min(1, Number((adversityIndex * 0.65 + incidentGrowthRate * 0.35).toFixed(2)));

    const urgencyScore = Number(
      (
        0.35 * adversityIndex +
        0.30 * incidentGrowthRate +
        0.20 * predicted30mRisk +
        0.15 * meta.popWeight
      ).toFixed(3)
    );

    const isolatedFacilities: string[] = [];
    if (adversity.blockedBridges.has('B1') && zoneId === 'Z2') isolatedFacilities.push('H3 Srirampur');
    if (adversity.blockedBridges.has('B2') && zoneId === 'Z4') isolatedFacilities.push('H1 Trauma / S4');
    if (adversity.blockedBridges.has('B3') && zoneId === 'DELTA') isolatedFacilities.push('W2 South Depot');
    if (adversity.coastalTideSurgeM >= 1.8 && (zoneId === 'Z5' || zoneId === 'DELTA')) {
      isolatedFacilities.push('S7 / Sundarpur');
    }

    return {
      zoneId,
      label: meta.name,
      adversityIndex,
      incidentGrowthRate,
      predicted30mRisk,
      vulnerablePopDensity: meta.popWeight,
      urgencyScore,
      incidentCount: Math.round(4 + urgencyScore * 18),
      isolatedFacilities
    };
  });
}

export function runOptimizedAllocationAndRouting(
  skus: ResourceSKU[],
  urgencyReports: ZonalUrgencyReport[],
  liveEdgeStates: Map<string, LiveEdgeState>,
  failedBridges: Set<string>,
  adversity: AdversityConfig
): {
  routes: OptimizedDispatchRoute[];
  alerts: AutomatedAlert[];
  backupPlans: BackupPlan[];
} {
  const nowIso = new Date().toISOString();
  const sortedZones = [...urgencyReports].sort((a, b) => b.urgencyScore - a.urgencyScore);
  const routes: OptimizedDispatchRoute[] = [];
  const alerts: AutomatedAlert[] = [];
  const backupPlans: BackupPlan[] = [];

  // 1. Allocate top-priority SKUs to the highest-urgency zones via Dijkstra / A*
  const dispatchTargets: Array<{ toZone: VarunaZoneCode; skuFilter: (s: ResourceSKU) => boolean; callsign: string; vehicle: VehicleCompatibility }> = [
    { toZone: sortedZones[0]?.zoneId ?? 'Z4', skuFilter: (s) => s.category === 'medical', callsign: 'AMB-ALPHA-1', vehicle: 'ambulance' },
    { toZone: sortedZones[1]?.zoneId ?? 'Z5', skuFilter: (s) => s.category === 'rescue_fleet', callsign: 'NDRF-BOAT-2', vehicle: 'ndrf_boat' },
    { toZone: 'DELTA', skuFilter: (s) => s.sku_id === 'SKU-W2-BOAT' || s.category === 'water_food', callsign: 'RELIEF-TRUCK-3', vehicle: 'rescue_truck' },
    { toZone: 'Z3', skuFilter: (s) => s.category === 'hazmat_engineering', callsign: 'HAZMAT-ENG-4', vehicle: 'fire_tender' },
    { toZone: 'Z2', skuFilter: (s) => s.category === 'rescue_fleet' || s.category === 'medical', callsign: 'RESCUE-UNIT-5', vehicle: 'rescue_truck' }
  ];

  dispatchTargets.forEach((dt, idx) => {
    const candidateSku =
      skus.find((s) => dt.skuFilter(s) && s.available_stock > 0) ?? skus[idx % skus.length];
    if (!candidateSku) return;

    const fromNode = WAREHOUSE_NODE_MAP[candidateSku.warehouse_id];
    const toNode = ZONE_TARGET_NODE[dt.toZone];
    const pathRes = findShortestRoute(fromNode, toNode, liveEdgeStates, failedBridges, `OPT_RT_${idx + 1}`, dt.callsign);

    const dry = findShortestRoute(fromNode, toNode, new Map(), new Set());
    const congEta = pathRes.reachable ? Math.round(pathRes.estimatedMinutes * adversity.evacuationCongestionMult) : null;
    const dryEta = dry.reachable ? Math.round(dry.estimatedMinutes * adversity.evacuationCongestionMult) : null;
    const rerouted = dry.reachable && pathRes.reachable && dry.pathEdgeIds.join(',') !== pathRes.pathEdgeIds.join(',');

    routes.push({
      id: `OPT_RT_${idx + 1}`,
      callsign: dt.callsign,
      vehicleType: dt.vehicle,
      skuId: candidateSku.sku_id,
      skuName: candidateSku.name,
      quantity: Math.min(candidateSku.available_stock, Math.max(2, Math.round(candidateSku.available_stock * 0.25))),
      fromWarehouse: candidateSku.warehouse_id,
      toZone: dt.toZone,
      pathNodeIds: pathRes.pathNodeIds,
      pathEdgeIds: pathRes.pathEdgeIds,
      etaMin: congEta,
      detourDeltaMin: congEta !== null && dryEta !== null ? congEta - dryEta : null,
      rerouted,
      reachable: pathRes.reachable
    });
  });

  // 2. Automated Shortage Detection + Dynamic Backup Plan Synthesis
  skus.forEach((sku) => {
    const pct = sku.total_stock > 0 ? (sku.available_stock / sku.total_stock) * 100 : 0;
    const ttsMin = sku.burn_rate_per_hour > 0 ? Math.round((sku.available_stock / sku.burn_rate_per_hour) * 60) : 999;

    if (pct <= 25) {
      const isCrit = pct <= 10;
      const altWh: 'W1' | 'W2' | 'W3' | 'F1' =
        sku.warehouse_id === 'W2' ? 'W1' : sku.warehouse_id === 'F1' ? 'W3' : 'W2';
      const altPath = findShortestRoute(
        WAREHOUSE_NODE_MAP[altWh],
        ZONE_TARGET_NODE[sku.zone_id],
        liveEdgeStates,
        failedBridges,
        `ALT_${sku.sku_id}`,
        `Backup ${altWh} -> ${sku.zone_id}`
      );

      alerts.push({
        id: `ALT_${sku.sku_id}`,
        severity: isCrit ? 'CRITICAL' : 'WARNING',
        zoneId: sku.zone_id,
        title: `${isCrit ? 'CRITICAL SHORTAGE' : 'LOW STOCK WARNING'}: ${sku.name}`,
        message: `${sku.warehouse_id} at ${pct.toFixed(0)}% (${sku.available_stock}/${sku.total_stock}). Est. stockout in ${ttsMin} min.`,
        timestampIso: nowIso
      });

      backupPlans.push({
        planId: `BP-${sku.sku_id}`,
        triggerReason: `${sku.name} at ${sku.warehouse_id} dropped to ${pct.toFixed(1)}% (stockout in ${ttsMin}m)`,
        affectedZone: sku.zone_id,
        urgencyLevel: isCrit ? 'CRITICAL' : 'WARNING',
        generatedAtIso: nowIso,
        strategyType: isCrit ? 'CROSS_ZONE_REALLOCATION' : 'SAFETY_BUFFER_RELEASE',
        summary: isCrit
          ? `Reallocate ${Math.max(2, Math.round(sku.total_stock * 0.2))} units from ${altWh} -> ${sku.zone_id} via Ring Corridor`
          : `Release ${sku.reserved_safety_buffer} reserved safety-buffer units at ${sku.warehouse_id}`,
        skuId: sku.sku_id,
        skuName: sku.name,
        sourceWarehouse: isCrit ? altWh : sku.warehouse_id,
        targetZone: sku.zone_id,
        proposedQuantity: isCrit ? Math.max(2, Math.round(sku.total_stock * 0.2)) : sku.reserved_safety_buffer,
        primaryEtaLabel: isCrit ? 'PRIMARY: CRITICAL (<10%)' : 'PRIMARY: BUFFER (<25%)',
        backupEtaLabel: altPath.reachable ? `Backup from ${altWh}: ${altPath.estimatedMinutes} min` : 'Backup route unreachable',

        previewEdgeIds: altPath.pathEdgeIds,
        status: 'PENDING'
      });
    }
  });

  // 3. Bridge / Corridor Isolation Backup Plans
  failedBridges.forEach((br) => {
    const targetZone: VarunaZoneCode = br === 'B1' ? 'Z2' : br === 'B2' ? 'Z4' : 'DELTA';
    const altPath = findShortestRoute(
      WAREHOUSE_NODE_MAP[br === 'B3' ? 'W3' : 'W1'],
      ZONE_TARGET_NODE[targetZone],
      liveEdgeStates,
      failedBridges,
      `ALT_BR_${br}`,
      `Detour bypassing ${br}`
    );

    alerts.push({
      id: `ALT_BR_${br}`,
      severity: 'CRITICAL',
      zoneId: targetZone,
      title: `BRIDGE ${br} SEVERED — REROUTING ACTIVE`,
      message: `Primary crossing ${br} impassable. Amphibious handoff & detour backup plan staged in HITL Brief Box.`,
      timestampIso: nowIso
    });

    backupPlans.push({
      planId: `BP-BRIDGE-${br}`,
      triggerReason: `Bridge ${br} structural/flood closure isolates ${targetZone} primary supply corridor`,
      affectedZone: targetZone,
      urgencyLevel: 'CRITICAL',
      generatedAtIso: nowIso,
      strategyType: 'AMPHIBIOUS_HANDOFF',
      summary: `Switch truck convoy to NDRF Boat + Ring Road East detour bypassing ${br}`,
      skuId: 'SKU-W2-BOAT',
      skuName: 'NDRF Inflatable Rescue Boats',
      sourceWarehouse: br === 'B3' ? 'W3' : 'W2',
      targetZone,
      proposedQuantity: 3,
      primaryEtaLabel: `PRIMARY (${br}): BLOCKED`,
      backupEtaLabel: altPath.reachable ? `Backup road route: ${altPath.estimatedMinutes} min` : 'Backup road route unreachable',

      previewEdgeIds: altPath.pathEdgeIds,
      status: 'PENDING'
    });
  });

  return { routes, alerts, backupPlans };
}

export function createInitialSkus(): ResourceSKU[] {
  return INITIAL_VARUNA_SKUS.map((s) => ({ ...s, vehicle_compatibility: [...s.vehicle_compatibility] }));
}
