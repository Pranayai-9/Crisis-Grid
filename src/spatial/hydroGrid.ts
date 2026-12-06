import { WORLD_CONFIG } from './worldConfig';
import { getElevation } from './elevation';
import {
  getDistanceToRiver,
  RIVER_SPINE_SAMPLES,
  ESTUARY_WEST_SAMPLES,
  ESTUARY_SOUTH_SAMPLES
} from './riverSpline';

export const HYDRO_COLS = 160;
export const HYDRO_ROWS = 128;
export const HYDRO_CELL_COUNT = HYDRO_COLS * HYDRO_ROWS;

export interface HydroSimParams {
  damReleaseCusecs: number;      // 0 .. 120,000
  damGatesOpen: number;          // 0 .. 6
  reservoirStoragePct: number;   // 0 .. 100
  rainfallMmHr: number;          // 0 .. 150
  coastalTideSurgeM: number;     // 0.0 .. 3.0
  drainageEffectiveness: number; // 0 .. 100
  floodStageOffsetY: number;     // 0.0 .. 2.5
  forecastStepMin: number;       // 0 .. 720
}

export interface HydroSample {
  wse: number;
  depthM: number;
  vx: number;
  vz: number;
  speedMs: number;
  arrivalMin: number;
  isPermanent: boolean;
}

export interface StaticTerrainGrid {
  demY: Float32Array;
  permanentMask: Uint8Array; // 1 = reservoir, 2 = river/estuary, 3 = lake, 4 = sea
  riverDist: Float32Array;
  riverBaseY: Float32Array;
}

let cachedStaticGrid: StaticTerrainGrid | null = null;

function gridToWorld(col: number, row: number): { x: number; z: number } {
  const u = col / (HYDRO_COLS - 1);
  const v = row / (HYDRO_ROWS - 1);
  return {
    x: WORLD_CONFIG.X_MIN + u * WORLD_CONFIG.WIDTH,
    z: WORLD_CONFIG.Z_MIN + v * WORLD_CONFIG.DEPTH
  };
}

function closestRiverY(x: number, z: number): { dist: number; riverY: number } {
  let minSq = Infinity;
  let bestY = getElevation(x, z);
  const lists = [RIVER_SPINE_SAMPLES, ESTUARY_WEST_SAMPLES, ESTUARY_SOUTH_SAMPLES];
  for (let l = 0; l < lists.length; l++) {
    const arr = lists[l];
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const dSq = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (dSq < minSq) {
        minSq = dSq;
        bestY = p.y;
      }
    }
  }
  return { dist: Math.sqrt(minSq), riverY: bestY };
}

export function getStaticTerrainGrid(): StaticTerrainGrid {
  if (cachedStaticGrid) return cachedStaticGrid;

  const demY = new Float32Array(HYDRO_CELL_COUNT);
  const permanentMask = new Uint8Array(HYDRO_CELL_COUNT);
  const riverDist = new Float32Array(HYDRO_CELL_COUNT);
  const riverBaseY = new Float32Array(HYDRO_CELL_COUNT);

  const rc = WORLD_CONFIG.RESERVOIR_CENTER;

  for (let row = 0; row < HYDRO_ROWS; row++) {
    for (let col = 0; col < HYDRO_COLS; col++) {
      const idx = row * HYDRO_COLS + col;
      const { x, z } = gridToWorld(col, row);
      const elev = getElevation(x, z);
      demY[idx] = elev;

      const { dist, riverY } = closestRiverY(x, z);
      riverDist[idx] = dist;
      riverBaseY[idx] = riverY;

      // Classify permanent hydrography (Copernicus EMS compliant base water)
      if (z >= WORLD_CONFIG.COASTLINE_Z - 0.5) {
        permanentMask[idx] = 4; // Sea / coastal shelf
      } else {
        const rx = (x - rc.x) / (WORLD_CONFIG.RESERVOIR_RADIUS_X * 0.96);
        const rz = (z - rc.z) / (WORLD_CONFIG.RESERVOIR_RADIUS_Z * 0.96);
        if (rx * rx + rz * rz <= 1.0 && z <= WORLD_CONFIG.DAM_POSITION.z + 0.1) {
          permanentMask[idx] = 1; // Varuna Reservoir
        } else if (z >= WORLD_CONFIG.DAM_POSITION.z && dist < 2.15) {
          permanentMask[idx] = 2; // Permanent river / estuary channel
        } else {
          for (let li = 0; li < WORLD_CONFIG.LAKES.length; li++) {
            const lake = WORLD_CONFIG.LAKES[li];
            const lx = (x - lake.x) / (lake.rx * 0.9);
            const lz = (z - lake.z) / (lake.rz * 0.9);
            if (lx * lx + lz * lz <= 1.0) {
              permanentMask[idx] = 3; // Retention Lakes 1-3
              break;
            }
          }
        }
      }
    }
  }

  cachedStaticGrid = { demY, permanentMask, riverDist, riverBaseY };
  return cachedStaticGrid;
}

/**
 * Computes a physically consistent, terrain-hugging hydrodynamic field:
 * Output Float32Array has 5 channels per cell (stride = 5):
 * [0] WSE (world Y)
 * [1] depthM (water depth in meters, calibrated to 0.0..3.5m empirical thresholds)
 * [2] vx (m/s)
 * [3] vz (m/s)
 * [4] arrivalMin (estimated flood-wave arrival time in minutes, -1 if dry)
 */
export function computeHydroField(params: HydroSimParams): Float32Array {
  const staticGrid = getStaticTerrainGrid();
  const out = new Float32Array(HYDRO_CELL_COUNT * 5);

  const {
    damReleaseCusecs,
    reservoirStoragePct,
    rainfallMmHr,
    coastalTideSurgeM,
    drainageEffectiveness,
    floodStageOffsetY,
    forecastStepMin
  } = params;

  const releaseFactor = Math.min(1.6, Math.max(0.05, damReleaseCusecs / 45000));
  const rainFactor = Math.min(1.5, rainfallMmHr / 85);
  const drainagePenalty = 1 - Math.min(0.95, Math.max(0.05, drainageEffectiveness / 100));
  const timeProgress = Math.min(1.0, Math.max(0.15, (forecastStepMin + 45) / 240));
  const surgeStage = Math.max(0.05, floodStageOffsetY * 0.85 + releaseFactor * 0.35);

  const reservoirSurfaceY =
    WORLD_CONFIG.RESERVOIR_BED_Y + 0.9 + (reservoirStoragePct / 100) * 1.85;

  // Sea level with coastal storm-surge tide (+0.0m to +3.0m -> world Y boost)
  const seaWseY = WORLD_CONFIG.SEA_LEVEL_Y + 0.08 + coastalTideSurgeM * 0.16;

  for (let row = 0; row < HYDRO_ROWS; row++) {
    for (let col = 0; col < HYDRO_COLS; col++) {
      const idx = row * HYDRO_COLS + col;
      const outIdx = idx * 5;
      const { x, z } = gridToWorld(col, row);
      const groundY = staticGrid.demY[idx];
      const perm = staticGrid.permanentMask[idx];
      const rDist = staticGrid.riverDist[idx];
      const rBaseY = staticGrid.riverBaseY[idx];

      let wse = groundY - 0.5;
      let depthM = 0;
      let vx = 0;
      let vz = 0;
      let arrivalMin = -1;

      if (perm === 1) {
        // Varuna Reservoir
        wse = Math.max(groundY + 0.06, reservoirSurfaceY);
        depthM = Math.max(0.8, (wse - groundY) * 2.2);
        vx = 0.12 * releaseFactor;
        vz = 0.55 * releaseFactor;
        arrivalMin = 0;
      } else if (perm === 4) {
        // Coastal sea
        wse = Math.max(groundY + 0.08, seaWseY);
        depthM = Math.max(1.2, (wse - groundY) * 2.5);
        vx = -0.15;
        vz = -0.35 * (coastalTideSurgeM / 1.5);
        arrivalMin = 0;
      } else if (perm === 3) {
        // Lakes 1, 2, 3
        const lake = WORLD_CONFIG.LAKES.find(
          (l) =>
            Math.pow((x - l.x) / l.rx, 2) + Math.pow((z - l.z) / l.rz, 2) <= 1.15
        );
        const baseSurf = lake ? lake.surfaceY : groundY + 0.35;
        wse = Math.max(groundY + 0.05, baseSurf + rainFactor * 0.25 + drainagePenalty * 0.25);
        depthM = Math.max(0.45, (wse - groundY) * 2.8);
        vx = 0.1;
        vz = 0.15;
        arrivalMin = 15;
      } else if (z >= WORLD_CONFIG.DAM_POSITION.z) {
        // River corridor + overbank floodplain + urban drainage + coastal backwater
        const distFromDam = Math.max(0, z - WORLD_CONFIG.DAM_POSITION.z);
        const waveFrontZ = WORLD_CONFIG.DAM_POSITION.z + timeProgress * 88 * (0.65 + releaseFactor * 0.55);
        const waveAttenuation = z <= waveFrontZ ? 1.0 : Math.max(0, 1 - (z - waveFrontZ) / 14);

        // Flood width expands downstream in flat Z4/Z5/Delta
        const valleySpread = z < 0 ? 4.8 : z < 22 ? 8.5 : 14.5;
        const effectiveRadius = valleySpread * (0.75 + surgeStage * 0.55) * waveAttenuation;

        // River overbank WSE
        const overbankRise = (0.28 + surgeStage * 0.62) * waveAttenuation;
        const riverWse = rBaseY + overbankRise;

        if (rDist < effectiveRadius && riverWse > groundY + 0.015) {
          const edgeFade = Math.max(0, 1 - Math.pow(rDist / Math.max(0.5, effectiveRadius), 1.7));
          const localDepthY = (riverWse - groundY) * edgeFade;
          if (localDepthY > 0.012) {
            wse = groundY + localDepthY;
            depthM = Math.min(3.2, localDepthY * 2.6);
            // Flow mostly southward along river gradient
            const speed = 0.8 + releaseFactor * 1.45 * edgeFade;
            vx = (x < 0 ? 0.22 : -0.14) * speed;
            vz = 0.92 * speed;
            arrivalMin = Math.round(12 + distFromDam * 2.1 * (1.2 - releaseFactor * 0.3));
          }
        }

        // Urban stormwater surcharge in Z4 (Varunapur) & Z5 (Madhavpur)
        const inZ4Core = x > -16 && x < 14 && z > -2 && z < 16;
        const inZ5Lowland = x > 14 && x < 42 && z > 10 && z < 34;
        if ((inZ4Core || inZ5Lowland) && (drainagePenalty > 0.28 || rainFactor > 0.45)) {
          const centerDist = inZ4Core
            ? Math.hypot(x + 2, z - 7) / 15
            : Math.hypot(x - 27, z - 22) / 15;
          const urbanPondingM =
            Math.max(0, 1 - centerDist * centerDist) *
            (drainagePenalty * 0.72 + rainFactor * 0.52) *
            Math.min(1, timeProgress * 1.2);
          if (urbanPondingM > 0.08 && urbanPondingM > depthM) {
            depthM = Math.min(2.2, urbanPondingM);
            wse = Math.max(wse, groundY + depthM / 2.6);
            vx = 0.15;
            vz = 0.25;
            if (arrivalMin < 0) arrivalMin = Math.round(25 + centerDist * 40);
          }
        }

        // Coastal tidal backwater surge in southern delta / Sundarpur / Kalkilavi
        if (z > 30 && seaWseY > groundY + 0.02) {
          const tideDepthY = seaWseY - groundY;
          const tideDepthM = Math.min(2.6, tideDepthY * 2.5);
          if (tideDepthM > depthM) {
            depthM = tideDepthM;
            wse = Math.max(wse, seaWseY);
            vx = -0.18;
            vz = -0.32 * (coastalTideSurgeM / 1.5);
            if (arrivalMin < 0) arrivalMin = Math.round(20 + (46 - z) * 3.2);
          }
        }

        // Permanent river channel always has minimum water
        if (perm === 2 && depthM < 0.35) {
          depthM = 0.45 + releaseFactor * 0.35;
          wse = Math.max(groundY + 0.14, rBaseY + 0.16);
          vz = 0.9 + releaseFactor * 0.8;
          if (arrivalMin < 0) arrivalMin = 0;
        }
      }

      out[outIdx] = wse;
      out[outIdx + 1] = depthM;
      out[outIdx + 2] = vx;
      out[outIdx + 3] = vz;
      out[outIdx + 4] = arrivalMin;
    }
  }

  return out;
}

/**
 * Bilinear sample of the 5-channel hydro field at world (x, z).
 */
export function sampleHydroAt(field: Float32Array | null, x: number, z: number): HydroSample {
  if (!field || field.length < HYDRO_CELL_COUNT * 5) {
    return {
      wse: getElevation(x, z),
      depthM: 0,
      vx: 0,
      vz: 0,
      speedMs: 0,
      arrivalMin: -1,
      isPermanent: false
    };
  }

  const u = Math.max(0, Math.min(1, (x - WORLD_CONFIG.X_MIN) / WORLD_CONFIG.WIDTH));
  const v = Math.max(0, Math.min(1, (z - WORLD_CONFIG.Z_MIN) / WORLD_CONFIG.DEPTH));

  const fc = u * (HYDRO_COLS - 1);
  const fr = v * (HYDRO_ROWS - 1);
  const c0 = Math.floor(fc);
  const r0 = Math.floor(fr);
  const c1 = Math.min(HYDRO_COLS - 1, c0 + 1);
  const r1 = Math.min(HYDRO_ROWS - 1, r0 + 1);
  const tx = fc - c0;
  const tz = fr - r0;

  const i00 = (r0 * HYDRO_COLS + c0) * 5;
  const i10 = (r0 * HYDRO_COLS + c1) * 5;
  const i01 = (r1 * HYDRO_COLS + c0) * 5;
  const i11 = (r1 * HYDRO_COLS + c1) * 5;

  const bilerp = (offset: number) => {
    const a = field[i00 + offset] * (1 - tx) + field[i10 + offset] * tx;
    const b = field[i01 + offset] * (1 - tx) + field[i11 + offset] * tx;
    return a * (1 - tz) + b * tz;
  };

  const wse = bilerp(0);
  const depthM = bilerp(1);
  const vx = bilerp(2);
  const vz = bilerp(3);
  const arrivalMin = field[i00 + 4];
  const staticGrid = getStaticTerrainGrid();
  const isPermanent = staticGrid.permanentMask[r0 * HYDRO_COLS + c0] > 0;

  return {
    wse,
    depthM,
    vx,
    vz,
    speedMs: Math.hypot(vx, vz),
    arrivalMin,
    isPermanent
  };
}

export function getDistanceToRiverFast(x: number, z: number): number {
  return getDistanceToRiver(x, z);
}
