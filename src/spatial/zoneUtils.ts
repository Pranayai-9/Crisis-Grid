import rawZones from '../data/varuna_zones.json';
import { MacroZoneId } from './worldConfig';

export interface VarunaMacroZone {
  id: MacroZoneId;
  legacyPrimaryZoneId: string;
  subZoneIds: string[];
  name: string;
  region: string;
  characteristics: string;
  color: string;
  elevationBounds: { min: number; max: number };
  floodVulnerabilityWeight: number;
  labelPosition: [number, number];
  polygon: [number, number][];
}

export const VARUNA_ZONES: VarunaMacroZone[] = rawZones as VarunaMacroZone[];

/**
 * Fast 2D ray-casting point-in-polygon test in (X, Z) space.
 */
export function isPointInPolygon(x: number, z: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const zi = polygon[i][1];
    const xj = polygon[j][0];
    const zj = polygon[j][1];

    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Resolves any (x, z) coordinate in the district to its macro-zone (Z1-Z5)
 * and primary legacy sub-zone ID.
 */
export function getZoneAt(x: number, z: number): { macroZoneId: MacroZoneId; subZoneId: string } {
  for (const zone of VARUNA_ZONES) {
    if (isPointInPolygon(x, z, zone.polygon)) {
      return {
        macroZoneId: zone.id,
        subZoneId: zone.legacyPrimaryZoneId
      };
    }
  }

  // Fallback to nearest zone centroid if exactly on an outer boundary
  let best = VARUNA_ZONES[0];
  let bestDistSq = Infinity;
  for (const zone of VARUNA_ZONES) {
    const dx = x - zone.labelPosition[0];
    const dz = z - zone.labelPosition[1];
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = zone;
    }
  }
  return {
    macroZoneId: best.id,
    subZoneId: best.legacyPrimaryZoneId
  };
}

/**
 * Non-destructive adapter: maps any of the 12 legacy zone IDs (zone-a .. zone-l)
 * to its parent 3D macro-zone (Z1 .. Z5).
 */
export function getMacroZoneByLegacyId(legacyZoneId: string): VarunaMacroZone {
  const found = VARUNA_ZONES.find(
    (z) => z.legacyPrimaryZoneId === legacyZoneId || z.subZoneIds.includes(legacyZoneId)
  );
  return found ?? VARUNA_ZONES[3]; // default Z4 Central Urban
}
