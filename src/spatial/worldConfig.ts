/**
 * Single Source of Truth (SSOT) spatial constants for the Varuna District 3D Digital Twin.
 * Schematic coordinate system centered at (0, 0, 0) ≈ Varunapur City (Z4).
 * X: West (-60) ↔ East (+60)
 * Z: North (-50) ↔ South (+50)
 * Y: Elevation (0.0m sea level → 25.0m Stonepeak, ~50m per Y-unit)
 */
export const WORLD_CONFIG = {
  WIDTH: 120,
  DEPTH: 100,
  MAX_ELEVATION: 25,
  METERS_PER_Y_UNIT: 50,

  X_MIN: -60,
  X_MAX: 60,
  Z_MIN: -50,
  Z_MAX: 50,

  SEA_LEVEL_Y: 0.0,
  COASTLINE_Z: 46.5,

  // Upstream Reservoir & Dam (Z1)
  RESERVOIR_CENTER: { x: 2, z: -38.5 },
  RESERVOIR_RADIUS_X: 11.5,
  RESERVOIR_RADIUS_Z: 9.5,
  RESERVOIR_BED_Y: 10.2,
  RESERVOIR_SURFACE_Y: 12.4,

  DAM_POSITION: { x: 2, z: -28 },

  // Highest peak in Z1 Mountain-Reservoir
  STONEPEAK: { x: -24, z: -38, radius: 14, peakY: 25.0 },

  // Named lakes in Z4 / Z5
  LAKES: [
    { id: 'LAKE_1', name: 'Lake 1 (Varunapur West)', x: -13, z: 9, rx: 5.0, rz: 3.6, surfaceY: 2.35 },
    { id: 'LAKE_2', name: 'Lake 2 (Varunapur East)', x: 10, z: 11, rx: 4.2, rz: 3.2, surfaceY: 2.25 },
    { id: 'LAKE_3', name: 'Lake 3 (East Wetland)', x: 24, z: 17, rx: 5.2, rz: 3.8, surfaceY: 1.75 }
  ]
} as const;

export type MacroZoneId = 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';

export type BaselineFloodRisk = 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH' | 'EXTREME';

export type SettlementDensityTier =
  | 'RURAL_HIGHLAND'
  | 'RURAL_HAMLET'
  | 'RURAL_VALLEY'
  | 'RURAL_AGRI'
  | 'RURAL_FOOTHILL'
  | 'RURAL_FLOODPLAIN'
  | 'RURAL_COASTAL'
  | 'URBAN_COASTAL'
  | 'URBAN_CORE'
  | 'URBAN_INDUSTRIAL';
