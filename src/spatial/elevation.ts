import { WORLD_CONFIG } from './worldConfig';
import {
  RIVER_SPINE_SAMPLES,
  ESTUARY_WEST_SAMPLES,
  ESTUARY_SOUTH_SAMPLES,
  RiverPoint
} from './riverSpline';

/**
 * Deterministic 2D hash + value noise for reproducible terrain relief.
 */
function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.5;
  }
  return value;
}

function closestRiverSample(x: number, z: number, samples: RiverPoint[]): { dist: number; point: RiverPoint } {
  let minSq = Infinity;
  let best = samples[0];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) {
      minSq = dSq;
      best = s;
    }
  }
  return { dist: Math.sqrt(minSq), point: best };
}

/**
 * Pure, deterministic elevation function for the entire Varuna District.
 * Every terrain vertex, settlement, road node, bridge, and facility queries this.
 */
export function getElevation(x: number, z: number): number {
  // 1. Base North-to-South regional slope
  let baseY = 0;
  if (z <= -25) {
    // Mountain / Hill region (Z: -50 to -25) -> Y ~ 9.5 to 17.5
    const t = (-25 - z) / 25;
    baseY = 9.0 + t * 7.8;
  } else if (z <= -5) {
    // Upper River & Agricultural belt (Z: -25 to -5) -> Y ~ 9.0 down to 4.2
    const t = (z + 25) / 20;
    baseY = 9.0 - t * 4.8;
  } else if (z <= 20) {
    // Urban belt Z3/Z4/Z5 (Z: -5 to +20) -> Y ~ 4.2 down to 1.6
    const t = (z + 5) / 25;
    baseY = 4.2 - t * 2.6;
  } else if (z <= 38) {
    // Downstream Floodplain & Wetlands (Z: +20 to +38) -> Y ~ 1.6 down to 0.35
    const t = (z - 20) / 18;
    baseY = 1.6 - t * 1.25;
  } else {
    // Estuary & Coastline (Z: +38 to +50) -> Y ~ 0.35 down to 0.0 (seabed beyond 47)
    const t = (z - 38) / 12;
    baseY = Math.max(0, 0.35 * (1 - t * 1.15));
  }

  // 2. Western mountain range & Stonepeak prominence in Z1
  const westRidge = x < -20 && z < 5
    ? Math.max(0, (-20 - x) / 40) * Math.max(0, (5 - z) / 55) * 6.5
    : 0;

  const sp = WORLD_CONFIG.STONEPEAK;
  const spDistSq = (x - sp.x) * (x - sp.x) + (z - sp.z) * (z - sp.z);
  const stonepeakBoost = 9.5 * Math.exp(-spDistSq / (sp.radius * sp.radius * 0.55));

  // Subtle eastern foothills in Z2 north-east
  const neHill = x > 25 && z < -20
    ? Math.max(0, (x - 25) / 35) * Math.max(0, (-20 - z) / 30) * 3.8
    : 0;

  // 3. Seeded FBM relief (stronger in mountains, gentle in plains/urban)
  const mountainWeight = z < -18 ? 1.0 : z < 5 ? 0.35 : z < 25 ? 0.15 : 0.06;
  const noise = fbm2D(x * 0.075 + 11.3, z * 0.075 - 5.7, 4) * 2.6 * mountainWeight;

  let y = baseY + westRidge + stonepeakBoost + neHill + noise;

  // 4. Carve Varuna Reservoir basin (north of dam z = -28)
  const rc = WORLD_CONFIG.RESERVOIR_CENTER;
  const rxNorm = (x - rc.x) / WORLD_CONFIG.RESERVOIR_RADIUS_X;
  const rzNorm = (z - rc.z) / WORLD_CONFIG.RESERVOIR_RADIUS_Z;
  const resR = Math.sqrt(rxNorm * rxNorm + rzNorm * rzNorm);
  if (resR < 1.35 && z <= WORLD_CONFIG.DAM_POSITION.z + 0.5) {
    const blend = Math.max(0, Math.min(1, (1.35 - resR) / 0.55));
    const smoothBlend = blend * blend * (3 - 2 * blend);
    y = y * (1 - smoothBlend) + WORLD_CONFIG.RESERVOIR_BED_Y * smoothBlend;
  }

  // 5. Carve Varuna River main channel + estuary distributaries
  if (z >= WORLD_CONFIG.DAM_POSITION.z - 0.5) {
    const main = closestRiverSample(x, z, RIVER_SPINE_SAMPLES);
    const halfW = main.point.width * 0.55;
    if (main.dist < halfW * 2.4) {
      const channelFactor = Math.max(0, 1 - main.dist / (halfW * 2.4));
      const smooth = channelFactor * channelFactor * (3 - 2 * channelFactor);
      const targetBed = Math.min(y, main.point.y);
      y = y * (1 - smooth) + targetBed * smooth;
    }

    if (z > 28) {
      const westB = closestRiverSample(x, z, ESTUARY_WEST_SAMPLES);
      const southB = closestRiverSample(x, z, ESTUARY_SOUTH_SAMPLES);
      for (const branch of [westB, southB]) {
        const bw = branch.point.width * 0.55;
        if (branch.dist < bw * 2.0) {
          const bf = Math.max(0, 1 - branch.dist / (bw * 2.0));
          const bs = bf * bf * (3 - 2 * bf);
          y = y * (1 - bs) + Math.min(y, branch.point.y * 0.5) * bs;
        }
      }
    }
  }

  // 6. Carve Lakes 1, 2, 3
  for (const lake of WORLD_CONFIG.LAKES) {
    const lx = (x - lake.x) / lake.rx;
    const lz = (z - lake.z) / lake.rz;
    const lr = Math.sqrt(lx * lx + lz * lz);
    if (lr < 1.25) {
      const lb = Math.max(0, Math.min(1, (1.25 - lr) / 0.45));
      const ls = lb * lb * (3 - 2 * lb);
      const lakeBed = lake.surfaceY - 0.45;
      y = y * (1 - ls) + Math.min(y, lakeBed) * ls;
    }
  }

  return Number(Math.max(0, Math.min(WORLD_CONFIG.MAX_ELEVATION, y)).toFixed(3));
}

/**
 * Decomposed terrain height breakdown matching:
 * Height(x,z) = MountainElevation(x,z) + HillsideVariation(x,z) + ValleyShape(x,z) + TerrainNoise(x,z)
 */
export function getTerrainHeightBreakdown(x: number, z: number) {
  const sp = WORLD_CONFIG.STONEPEAK;
  const spDistSq = (x - sp.x) * (x - sp.x) + (z - sp.z) * (z - sp.z);
  const mountainElevation = 9.5 * Math.exp(-spDistSq / (sp.radius * sp.radius * 0.55));
  const hillsideVariation =
    (x < -20 && z < 5 ? Math.max(0, (-20 - x) / 40) * Math.max(0, (5 - z) / 55) * 6.5 : 0) +
    (x > 25 && z < -20 ? Math.max(0, (x - 25) / 35) * Math.max(0, (-20 - z) / 30) * 3.8 : 0);
  const mountainWeight = z < -18 ? 1.0 : z < 5 ? 0.35 : z < 25 ? 0.15 : 0.06;
  const terrainNoise = fbm2D(x * 0.075 + 11.3, z * 0.075 - 5.7, 4) * 2.6 * mountainWeight;
  const total = getElevation(x, z);
  const valleyShape = total - mountainElevation - hillsideVariation - terrainNoise;
  return { mountainElevation, hillsideVariation, valleyShape, terrainNoise, total };
}
