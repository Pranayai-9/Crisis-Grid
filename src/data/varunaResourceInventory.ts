export type ResourceCategory =
  | 'medical'
  | 'rescue_fleet'
  | 'water_food'
  | 'power_comms'
  | 'hazmat_engineering';

export type VehicleCompatibility =
  | 'ambulance'
  | 'rescue_truck'
  | 'ndrf_boat'
  | 'fire_tender'
  | 'drone';

export type VarunaZoneCode = 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5' | 'DELTA';

export interface ResourceSKU {
  sku_id: string;
  category: ResourceCategory;
  name: string;
  warehouse_id: 'W1' | 'W2' | 'W3' | 'F1';
  zone_id: VarunaZoneCode;
  total_stock: number;
  available_stock: number;
  allocated_in_transit: number;
  reserved_safety_buffer: number;
  burn_rate_per_hour: number;
  shortage_threshold_pct: number; // 25 = Warning, 10 = Critical
  vehicle_compatibility: VehicleCompatibility[];
  last_verified_iso: string;
}

export interface HospitalInventoryStatus {
  id: string;
  name: string;
  zone_id: VarunaZoneCode;
  icu_beds_free: number;
  icu_beds_total: number;
  general_beds_free: number;
  general_beds_total: number;
  trauma_kits: number;
  blood_units: number;
  oxygen_hours: number;
  generator_fuel_hours: number;
}

export interface ShelterInventoryStatus {
  id: string;
  name: string;
  zone_id: VarunaZoneCode;
  occupancy: number;
  max_capacity: number;
  food_water_days: number;
  medical_officer: boolean;
}

export const INITIAL_VARUNA_SKUS: ResourceSKU[] = [
  {
    sku_id: 'SKU-W1-PUMP',
    category: 'hazmat_engineering',
    name: 'High-Capacity Dewatering Pumps',
    warehouse_id: 'W1',
    zone_id: 'Z3',
    total_stock: 24,
    available_stock: 14,
    allocated_in_transit: 6,
    reserved_safety_buffer: 4,
    burn_rate_per_hour: 2.4,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck'],
    last_verified_iso: '2026-12-05T12:38:00+05:30'
  },
  {
    sku_id: 'SKU-W1-HAZM',
    category: 'hazmat_engineering',
    name: 'Hazmat Containment Kits',
    warehouse_id: 'W1',
    zone_id: 'Z3',
    total_stock: 30,
    available_stock: 18,
    allocated_in_transit: 6,
    reserved_safety_buffer: 6,
    burn_rate_per_hour: 1.8,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck', 'fire_tender'],
    last_verified_iso: '2026-12-05T12:39:00+05:30'
  },
  {
    sku_id: 'SKU-W1-GEN',
    category: 'power_comms',
    name: 'Diesel Generators (50 kVA)',
    warehouse_id: 'W1',
    zone_id: 'Z3',
    total_stock: 16,
    available_stock: 9,
    allocated_in_transit: 4,
    reserved_safety_buffer: 3,
    burn_rate_per_hour: 1.2,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck'],
    last_verified_iso: '2026-12-05T12:37:00+05:30'
  },
  {
    sku_id: 'SKU-W1-SAND',
    category: 'hazmat_engineering',
    name: 'Flood Barrier Sandbag Pallets',
    warehouse_id: 'W1',
    zone_id: 'Z3',
    total_stock: 240,
    available_stock: 145,
    allocated_in_transit: 65,
    reserved_safety_buffer: 30,
    burn_rate_per_hour: 18.0,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck'],
    last_verified_iso: '2026-12-05T12:35:00+05:30'
  },
  {
    sku_id: 'SKU-W2-BOAT',
    category: 'rescue_fleet',
    name: 'NDRF Inflatable Rescue Boats',
    warehouse_id: 'W2',
    zone_id: 'DELTA',
    total_stock: 18,
    available_stock: 4,
    allocated_in_transit: 11,
    reserved_safety_buffer: 3,
    burn_rate_per_hour: 1.9,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['ndrf_boat', 'rescue_truck'],
    last_verified_iso: '2026-12-05T12:41:00+05:30'
  },
  {
    sku_id: 'SKU-W2-VEST',
    category: 'rescue_fleet',
    name: 'Swiftwater Life Jackets',
    warehouse_id: 'W2',
    zone_id: 'DELTA',
    total_stock: 420,
    available_stock: 110,
    allocated_in_transit: 250,
    reserved_safety_buffer: 60,
    burn_rate_per_hour: 32.0,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['ndrf_boat', 'rescue_truck'],
    last_verified_iso: '2026-12-05T12:40:00+05:30'
  },
  {
    sku_id: 'SKU-W2-RATION',
    category: 'water_food',
    name: 'Dry Ration Meal Packs (100-pack)',
    warehouse_id: 'W2',
    zone_id: 'DELTA',
    total_stock: 300,
    available_stock: 62,
    allocated_in_transit: 198,
    reserved_safety_buffer: 40,
    burn_rate_per_hour: 28.0,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck', 'ndrf_boat'],
    last_verified_iso: '2026-12-05T12:41:00+05:30'
  },
  {
    sku_id: 'SKU-W2-WATER',
    category: 'water_food',
    name: 'Potable Water Tankers & Purifiers',
    warehouse_id: 'W2',
    zone_id: 'DELTA',
    total_stock: 28,
    available_stock: 2,
    allocated_in_transit: 22,
    reserved_safety_buffer: 4,
    burn_rate_per_hour: 2.1,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck'],
    last_verified_iso: '2026-12-05T12:42:00+05:30'
  },
  {
    sku_id: 'SKU-W3-BUS',
    category: 'rescue_fleet',
    name: 'Coastal Evacuation Buses',
    warehouse_id: 'W3',
    zone_id: 'Z5',
    total_stock: 20,
    available_stock: 9,
    allocated_in_transit: 8,
    reserved_safety_buffer: 3,
    burn_rate_per_hour: 1.6,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['rescue_truck'],
    last_verified_iso: '2026-12-05T12:38:00+05:30'
  },
  {
    sku_id: 'SKU-W3-TRAUMA',
    category: 'medical',
    name: 'Trauma & Triage Medical Kits',
    warehouse_id: 'W3',
    zone_id: 'Z5',
    total_stock: 260,
    available_stock: 132,
    allocated_in_transit: 88,
    reserved_safety_buffer: 40,
    burn_rate_per_hour: 19.0,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['ambulance', 'rescue_truck', 'ndrf_boat'],
    last_verified_iso: '2026-12-05T12:40:00+05:30'
  },
  {
    sku_id: 'SKU-W3-OXY',
    category: 'medical',
    name: 'Medical Oxygen Cylinders',
    warehouse_id: 'W3',
    zone_id: 'Z5',
    total_stock: 140,
    available_stock: 28,
    allocated_in_transit: 92,
    reserved_safety_buffer: 20,
    burn_rate_per_hour: 11.5,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['ambulance', 'rescue_truck'],
    last_verified_iso: '2026-12-05T12:41:00+05:30'
  },
  {
    sku_id: 'SKU-W3-SAT',
    category: 'power_comms',
    name: 'Satellite Comms & Solar Micro-Grids',
    warehouse_id: 'W3',
    zone_id: 'Z5',
    total_stock: 22,
    available_stock: 12,
    allocated_in_transit: 6,
    reserved_safety_buffer: 4,
    burn_rate_per_hour: 1.1,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['ambulance', 'rescue_truck', 'drone'],
    last_verified_iso: '2026-12-05T12:36:00+05:30'
  },
  {
    sku_id: 'SKU-F1-TENDER',
    category: 'rescue_fleet',
    name: 'Heavy Fire & Hydraulic Cutters',
    warehouse_id: 'F1',
    zone_id: 'Z4',
    total_stock: 12,
    available_stock: 6,
    allocated_in_transit: 4,
    reserved_safety_buffer: 2,
    burn_rate_per_hour: 0.9,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['fire_tender'],
    last_verified_iso: '2026-12-05T12:41:00+05:30'
  },
  {
    sku_id: 'SKU-F1-SWIFT',
    category: 'rescue_fleet',
    name: 'Swift-Water Rescue Squads',
    warehouse_id: 'F1',
    zone_id: 'Z4',
    total_stock: 16,
    available_stock: 5,
    allocated_in_transit: 9,
    reserved_safety_buffer: 2,
    burn_rate_per_hour: 1.4,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['ndrf_boat', 'fire_tender', 'rescue_truck'],
    last_verified_iso: '2026-12-05T12:42:00+05:30'
  },
  {
    sku_id: 'SKU-F1-DRONE',
    category: 'power_comms',
    name: 'Thermal Recon Drones',
    warehouse_id: 'F1',
    zone_id: 'Z4',
    total_stock: 10,
    available_stock: 6,
    allocated_in_transit: 3,
    reserved_safety_buffer: 1,
    burn_rate_per_hour: 0.6,
    shortage_threshold_pct: 25,
    vehicle_compatibility: ['drone'],
    last_verified_iso: '2026-12-05T12:42:00+05:30'
  }
];

export const INITIAL_VARUNA_HOSPITALS: HospitalInventoryStatus[] = [
  { id: 'H1', name: 'H1 Central Trauma Hospital', zone_id: 'Z4', icu_beds_free: 3, icu_beds_total: 48, general_beds_free: 24, general_beds_total: 402, trauma_kits: 42, blood_units: 65, oxygen_hours: 14.5, generator_fuel_hours: 18.0 },
  { id: 'H2', name: 'H2 West Urban Hospital', zone_id: 'Z3', icu_beds_free: 9, icu_beds_total: 28, general_beds_free: 48, general_beds_total: 252, trauma_kits: 60, blood_units: 82, oxygen_hours: 24.0, generator_fuel_hours: 26.0 },
  { id: 'H3', name: 'H3 Srirampur Rural Health', zone_id: 'Z2', icu_beds_free: 4, icu_beds_total: 14, general_beds_free: 26, general_beds_total: 106, trauma_kits: 28, blood_units: 34, oxygen_hours: 16.0, generator_fuel_hours: 20.0 },
  { id: 'H4', name: 'H4 East-Coastal Clinic', zone_id: 'Z5', icu_beds_free: 2, icu_beds_total: 16, general_beds_free: 18, general_beds_total: 124, trauma_kits: 22, blood_units: 28, oxygen_hours: 11.0, generator_fuel_hours: 15.0 },
  { id: 'H5', name: 'H5 Madhavpur Coastal Hospital', zone_id: 'Z5', icu_beds_free: 3, icu_beds_total: 24, general_beds_free: 29, general_beds_total: 196, trauma_kits: 31, blood_units: 40, oxygen_hours: 12.5, generator_fuel_hours: 14.0 }
];

export const INITIAL_VARUNA_SHELTERS: ShelterInventoryStatus[] = [
  { id: 'S3', name: 'S3 Ramanahalli Community Shelter', zone_id: 'Z2', occupancy: 410, max_capacity: 800, food_water_days: 3.5, medical_officer: true },
  { id: 'S4', name: 'S4 Central Urban Stadium Shelter', zone_id: 'Z4', occupancy: 1480, max_capacity: 1800, food_water_days: 1.8, medical_officer: true },
  { id: 'S6', name: 'S6 East Urban Mid Shelter', zone_id: 'Z5', occupancy: 790, max_capacity: 1100, food_water_days: 2.2, medical_officer: true },
  { id: 'S7', name: 'S7 Madhavpur Coastal Shelter', zone_id: 'Z5', occupancy: 820, max_capacity: 950, food_water_days: 1.2, medical_officer: false }
];
