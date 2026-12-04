/**
 * Deterministic Catmull-Rom 3D river spline for the Varuna River Network.
 * Connects Varuna Dam (Z = -28) through Upper River (Z2), Urban Bend (Z3/Z4/Z5),
 * Downstream Floodplain & Wetlands, and Varuna Estuary into the Coast (Z = +49).
 */

export interface RiverPoint {
  x: number;
  y: number;
  z: number;
  width: number;
  t: number; // normalized [0..1]
}

// Control points [x, z, width] from Dam spillway to Coast
const MAIN_SPINE_CONTROL: [number, number, number][] = [
  [2, -28.0, 2.4],   // Dam spillway outlet
  [3, -22.0, 2.5],   // Upper river gorge
  [5, -15.0, 2.7],   // Upper agricultural valley (near Bridge B1)
  [4, -7.5, 2.9],    // Entering urban corridor
  [1.5, -1.0, 3.1],  // North Varunapur
  [3.5, 5.5, 3.3],   // Varunapur East bend
  [7.5, 12.5, 3.6],  // Bridge B2 / Lake 2 confluence
  [3.0, 19.0, 3.8],  // South Varunapur bend
  [-5.0, 23.5, 4.0], // Downstream floodplain (near Pattipalli/Ananthapur)
  [-3.0, 29.0, 4.2], // Delta split
  [6.0, 35.0, 4.8],  // Wetland channel
  [17.0, 41.0, 5.6], // Varuna Estuary
  [26.0, 49.0, 7.2]  // Coast mouth
];

// Secondary estuary distributary branches for visual & wetland continuity
const ESTUARY_BRANCH_WEST_CONTROL: [number, number, number][] = [
  [-3.0, 29.0, 2.2],
  [1.0, 35.5, 2.6],
  [6.5, 42.5, 3.2],
  [10.0, 49.5, 4.0]
];

const ESTUARY_BRANCH_SOUTH_CONTROL: [number, number, number][] = [
  [6.0, 35.0, 2.0],
  [12.0, 41.0, 2.4],
  [15.5, 49.5, 3.2]
];

// Tributary 1: Kavadi Falls / Western Ghats stream joining Upper River in Z2
const TRIBUTARY_KAVADI_CONTROL: [number, number, number][] = [
  [-28.0, -33.0, 0.8],
  [-24.0, -25.0, 1.0],
  [-15.0, -20.0, 1.2],
  [-4.0, -17.0, 1.4],
  [4.8, -15.5, 1.6]
];

// Tributary 2: Eastern Foothill stream joining Upper River in Z2
const TRIBUTARY_EAST_CONTROL: [number, number, number][] = [
  [30.0, -38.0, 0.7],
  [23.0, -30.0, 0.9],
  [15.0, -21.0, 1.1],
  [5.0, -14.0, 1.4]
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Monotonic river bed elevation along normalized spline parameter t in [0..1].
 * Starts at Y=8.2 below Varuna Dam and descends smoothly to Y=0.0 at Coast.
 */
export function getRiverElevationAt(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  // Smooth concave profile: steeper in upper river, gentle in floodplain/estuary
  const bedY = 8.2 * Math.pow(1 - clamped, 1.55);
  return Number(bedY.toFixed(4));
}

function sampleSpline(controls: [number, number, number][], sampleCount: number): RiverPoint[] {
  const pts: RiverPoint[] = [];
  const n = controls.length;
  for (let i = 0; i <= sampleCount; i++) {
    const u = (i / sampleCount) * (n - 1);
    const seg = Math.min(n - 2, Math.floor(u));
    const localT = u - seg;

    const c0 = controls[Math.max(0, seg - 1)];
    const c1 = controls[seg];
    const c2 = controls[Math.min(n - 1, seg + 1)];
    const c3 = controls[Math.min(n - 1, seg + 2)];

    const x = catmullRom(c0[0], c1[0], c2[0], c3[0], localT);
    const z = catmullRom(c0[1], c1[1], c2[1], c3[1], localT);
    const width = catmullRom(c0[2], c1[2], c2[2], c3[2], localT);
    const t = i / sampleCount;

    pts.push({
      x,
      y: getRiverElevationAt(t),
      z,
      width,
      t
    });
  }
  return pts;
}

export const RIVER_SPINE_SAMPLES: RiverPoint[] = sampleSpline(MAIN_SPINE_CONTROL, 200);
export const ESTUARY_WEST_SAMPLES: RiverPoint[] = sampleSpline(ESTUARY_BRANCH_WEST_CONTROL, 48);
export const ESTUARY_SOUTH_SAMPLES: RiverPoint[] = sampleSpline(ESTUARY_BRANCH_SOUTH_CONTROL, 48);
export const TRIBUTARY_KAVADI_SAMPLES: RiverPoint[] = sampleSpline(TRIBUTARY_KAVADI_CONTROL, 56).map(
  (p, idx, arr) => ({
    ...p,
    y: Number((13.5 * (1 - idx / (arr.length - 1)) + getRiverElevationAt(0.18) * (idx / (arr.length - 1))).toFixed(4))
  })
);
export const TRIBUTARY_EAST_SAMPLES: RiverPoint[] = sampleSpline(TRIBUTARY_EAST_CONTROL, 48).map(
  (p, idx, arr) => ({
    ...p,
    y: Number((12.0 * (1 - idx / (arr.length - 1)) + getRiverElevationAt(0.21) * (idx / (arr.length - 1))).toFixed(4))
  })
);

function closestOnSamples(
  x: number,
  z: number,
  samples: RiverPoint[]
): { dist: number; point: RiverPoint } {
  let minDistSq = Infinity;
  let best = samples[0];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) {
      minDistSq = dSq;
      best = s;
    }
  }
  return { dist: Math.sqrt(minDistSq), point: best };
}

export function getRiverClosestT(x: number, z: number): number {
  return closestOnSamples(x, z, RIVER_SPINE_SAMPLES).point.t;
}

export function getDistanceToRiver(x: number, z: number): number {
  return closestOnSamples(x, z, RIVER_SPINE_SAMPLES).dist;
}

export function getRiverPointAt(t: number): RiverPoint {
  const clamped = Math.max(0, Math.min(1, t));
  const idx = Math.min(
    RIVER_SPINE_SAMPLES.length - 1,
    Math.round(clamped * (RIVER_SPINE_SAMPLES.length - 1))
  );
  return RIVER_SPINE_SAMPLES[idx];
}

export function getRiverWidthAt(t: number): number {
  return getRiverPointAt(t).width;
}

/**
 * Computes the exact 2D intersection between a road segment A(ax, az)->B(bx, bz)
 * and the main Varuna River spine. Returns null if no intersection exists.
 */
export function intersectSegmentWithRiver(
  ax: number,
  az: number,
  bx: number,
  bz: number
): { x: number; z: number; t: number; width: number; bedY: number } | null {
  for (let i = 0; i < RIVER_SPINE_SAMPLES.length - 1; i++) {
    const p1 = RIVER_SPINE_SAMPLES[i];
    const p2 = RIVER_SPINE_SAMPLES[i + 1];

    const rdx = bx - ax;
    const rdz = bz - az;
    const sdx = p2.x - p1.x;
    const sdz = p2.z - p1.z;

    const denom = rdx * sdz - rdz * sdx;
    if (Math.abs(denom) < 1e-8) continue;

    const qpx = p1.x - ax;
    const qpz = p1.z - az;

    const u = (qpx * sdz - qpz * sdx) / denom;
    const v = (qpx * rdz - qpz * rdx) / denom;

    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
      const ix = ax + u * rdx;
      const iz = az + u * rdz;
      const it = p1.t + v * (p2.t - p1.t);
      return {
        x: Number(ix.toFixed(3)),
        z: Number(iz.toFixed(3)),
        t: Number(it.toFixed(4)),
        width: Number((p1.width + v * (p2.width - p1.width)).toFixed(2)),
        bedY: getRiverElevationAt(it)
      };
    }
  }
  return null;
}
