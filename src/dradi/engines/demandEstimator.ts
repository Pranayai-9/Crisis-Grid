import { Incident, Zone } from '../../types';
import { DemandType, ZoneDemand } from '../types';
import { ZONE_TARGET_NODES } from '../varunaDradiData';

/**
 * Engine 1: Demand Estimation Engine.
 * Estimates per-zone rescue, medical, water, and food requirements.
 * Strictly separates verified observedDemand from model forecastDemand.
 */
export function estimateZoneDemands(
  zones: Zone[],
  incidents: Incident[],
  simulationTime: number,
  rainfallMmHr: number
): ZoneDemand[] {
  const demands: ZoneDemand[] = [];
  const canonical = zones.slice(0, 5);

  for (const z of canonical) {
    const zoneIncidents = incidents.filter(
      (i) => i.zoneId === z.id && i.status !== 'RESOLVED'
    );
    const rescueInc = zoneIncidents.filter(
      (i) => i.type === 'Rescue' || i.type === 'Evacuation'
    ).length;
    const medicalInc = zoneIncidents.filter((i) => i.type === 'Medical').length;

    const rainFactor = 1 + (rainfallMmHr / 150) * 0.35;
    const priority: ZoneDemand['priority'] =
      z.severity === 'CRITICAL'
        ? 'CRITICAL'
        : z.severity === 'HIGH'
        ? 'HIGH'
        : z.severity === 'MODERATE'
        ? 'MODERATE'
        : 'LOW';

    const push = (
      demandType: DemandType,
      observed: number,
      forecast: number,
      deadlineMinutes: number
    ) => {
      demands.push({
        demandId: `DEM_${z.code}_${demandType}`,
        zoneId: z.id,
        zoneCode: z.code,
        zoneName: z.name,
        targetNodeId: ZONE_TARGET_NODES[z.code] ?? 'N_SH27_VARUNAPUR_C',
        demandType,
        observedDemand: observed,
        forecastDemand: forecast,
        requestedQuantity: observed, // Only verified observed demand reserves units
        fulfilledQuantity: 0,
        outstandingQuantity: observed,
        priority,
        confidence: Number(Math.max(0.65, 0.94 - (simulationTime / 180) * 0.15).toFixed(2)),
        deadlineMinutes,
        lastUpdated: `T+${String(Math.floor(simulationTime / 60)).padStart(2, '0')}:${String(
          simulationTime % 60
        ).padStart(2, '0')}`
      });
    };

    const obsRescue = Math.max(1, rescueInc + (z.waterLevelMeters >= 4.5 ? 2 : 1));
    const fcRescue = Math.round(obsRescue * rainFactor + (z.incidentGrowthRate > 25 ? 1 : 0));
    push('RESCUE', obsRescue, fcRescue, priority === 'CRITICAL' ? 20 : 35);

    const obsMed = Math.max(1, medicalInc + (z.hospitalCapacityStress >= 75 ? 2 : 1));
    const fcMed = Math.round(obsMed * rainFactor);
    push('MEDICAL', obsMed, fcMed, priority === 'CRITICAL' ? 25 : 40);

    const obsWater = Math.round(Math.max(400, (z.populationExposed / 1000) * 48));
    const fcWater = Math.round(obsWater * 1.2);
    push('WATER', obsWater, fcWater, 60);

    const obsFood = Math.round(Math.max(120, (z.populationExposed / 1000) * 14));
    const fcFood = Math.round(obsFood * 1.18);
    push('FOOD', obsFood, fcFood, 75);
  }

  return demands;
}
