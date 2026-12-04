import { EmergencyResource, WarehouseInventory } from './types';

export const ZONE_TARGET_NODES: Record<string, string> = {
  Z1: 'N_Z1_PINE',
  Z2: 'N_NH48_SRIRAMPUR',
  Z3: 'N_SH27_GREENFIELD',
  Z4: 'N_SH27_VARUNAPUR_C',
  Z5: 'N_NH48_MADHAVPUR'
};

export const INITIAL_DRADI_WAREHOUSES: WarehouseInventory[] = [
  {
    warehouseId: 'W1',
    name: 'W1 West Supply Hub (Greenfield)',
    zoneId: 'Z3',
    nodeId: 'N_ACC_W1',
    commodities: [
      { commodityId: 'WATER_L', label: 'Drinking Water', availableQuantity: 2200, reservedQuantity: 0, unit: 'L' },
      { commodityId: 'FOOD_KITS', label: 'Food Kits', availableQuantity: 550, reservedQuantity: 0, unit: 'kits' },
      { commodityId: 'MEDICAL_KITS', label: 'Medical Kits', availableQuantity: 220, reservedQuantity: 0, unit: 'kits' }
    ]
  },
  {
    warehouseId: 'W2',
    name: 'W2 South Floodplain Resource Depot',
    zoneId: 'Z4',
    nodeId: 'N_ACC_W2',
    commodities: [
      { commodityId: 'WATER_L', label: 'Drinking Water', availableQuantity: 1600, reservedQuantity: 0, unit: 'L' },
      { commodityId: 'FOOD_KITS', label: 'Food Kits', availableQuantity: 360, reservedQuantity: 0, unit: 'kits' },
      { commodityId: 'MEDICAL_KITS', label: 'Medical Kits', availableQuantity: 160, reservedQuantity: 0, unit: 'kits' }
    ]
  },
  {
    warehouseId: 'W3',
    name: 'W3 East Logistics Hub (NH-48)',
    zoneId: 'Z5',
    nodeId: 'N_ACC_W3',
    commodities: [
      { commodityId: 'WATER_L', label: 'Drinking Water', availableQuantity: 1400, reservedQuantity: 0, unit: 'L' },
      { commodityId: 'FOOD_KITS', label: 'Food Kits', availableQuantity: 420, reservedQuantity: 0, unit: 'kits' },
      { commodityId: 'MEDICAL_KITS', label: 'Medical Kits', availableQuantity: 140, reservedQuantity: 0, unit: 'kits' }
    ]
  }
];

export const INITIAL_DRADI_RESOURCES: EmergencyResource[] = [
  {
    resourceId: 'R01',
    callsign: 'BOAT-ALPHA-01',
    resourceType: 'RESCUE_BOAT',
    capabilities: ['WATER_RESCUE', 'EVACUATION'],
    currentLocation: 'W1 West Supply Hub',
    currentNodeId: 'N_ACC_W1',
    zoneId: 'Z3',
    capacity: 12,
    capacityUnit: 'persons',
    status: 'AVAILABLE',
    fuelPercent: 94,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R02',
    callsign: 'BOAT-BRAVO-02',
    resourceType: 'RESCUE_BOAT',
    capabilities: ['WATER_RESCUE', 'EVACUATION'],
    currentLocation: 'W3 East Logistics Hub',
    currentNodeId: 'N_ACC_W3',
    zoneId: 'Z5',
    capacity: 12,
    capacityUnit: 'persons',
    status: 'AVAILABLE',
    fuelPercent: 91,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R03',
    callsign: 'BOAT-CHARLIE-03',
    resourceType: 'RESCUE_BOAT',
    capabilities: ['WATER_RESCUE', 'EVACUATION'],
    currentLocation: 'W2 South Floodplain Depot',
    currentNodeId: 'N_ACC_W2',
    zoneId: 'Z4',
    capacity: 10,
    capacityUnit: 'persons',
    status: 'AVAILABLE',
    fuelPercent: 88,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R04',
    callsign: 'AMB-MED-01',
    resourceType: 'AMBULANCE',
    capabilities: ['MEDICAL_EVAC', 'TRAUMA_CARE'],
    currentLocation: 'H1 Central Hospital',
    currentNodeId: 'N_ACC_H1',
    zoneId: 'Z4',
    capacity: 4,
    capacityUnit: 'patients',
    status: 'AVAILABLE',
    fuelPercent: 96,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R05',
    callsign: 'AMB-MED-02',
    resourceType: 'AMBULANCE',
    capabilities: ['MEDICAL_EVAC', 'TRAUMA_CARE'],
    currentLocation: 'H2 Greenfield Hospital',
    currentNodeId: 'N_ACC_H2',
    zoneId: 'Z3',
    capacity: 4,
    capacityUnit: 'patients',
    status: 'AVAILABLE',
    fuelPercent: 90,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R06',
    callsign: 'AMB-MED-03',
    resourceType: 'AMBULANCE',
    capabilities: ['MEDICAL_EVAC', 'TRAUMA_CARE'],
    currentLocation: 'H5 Madhavpur Hospital',
    currentNodeId: 'N_ACC_H5',
    zoneId: 'Z5',
    capacity: 4,
    capacityUnit: 'patients',
    status: 'AVAILABLE',
    fuelPercent: 89,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R07',
    callsign: 'RESCUE-NDRF-01',
    resourceType: 'RESCUE_TEAM',
    capabilities: ['URBAN_RESCUE', 'EVACUATION', 'WATER_RESCUE'],
    currentLocation: 'FRS_1 Fire & Rescue HQ',
    currentNodeId: 'N_ACC_FRS_1',
    zoneId: 'Z4',
    capacity: 15,
    capacityUnit: 'personnel',
    status: 'AVAILABLE',
    fuelPercent: 95,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R08',
    callsign: 'RESCUE-NDRF-02',
    resourceType: 'RESCUE_TEAM',
    capabilities: ['URBAN_RESCUE', 'EVACUATION'],
    currentLocation: 'W1 West Supply Hub',
    currentNodeId: 'N_ACC_W1',
    zoneId: 'Z3',
    capacity: 15,
    capacityUnit: 'personnel',
    status: 'AVAILABLE',
    fuelPercent: 92,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R09',
    callsign: 'MED-TEAM-01',
    resourceType: 'MEDICAL_TEAM',
    capabilities: ['TRAUMA_CARE', 'MEDICAL_EVAC'],
    currentLocation: 'H1 Central Hospital',
    currentNodeId: 'N_ACC_H1',
    zoneId: 'Z4',
    capacity: 8,
    capacityUnit: 'medics',
    status: 'AVAILABLE',
    fuelPercent: 100,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R10',
    callsign: 'MED-TEAM-02',
    resourceType: 'MEDICAL_TEAM',
    capabilities: ['TRAUMA_CARE', 'MEDICAL_EVAC'],
    currentLocation: 'H3 Srirampur Health Center',
    currentNodeId: 'N_ACC_H3',
    zoneId: 'Z2',
    capacity: 6,
    capacityUnit: 'medics',
    status: 'AVAILABLE',
    fuelPercent: 100,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'R11',
    callsign: 'FIRE-ENG-01',
    resourceType: 'FIRE_ENGINE',
    capabilities: ['URBAN_RESCUE', 'DEWATERING'],
    currentLocation: 'FRS_1 Fire & Rescue HQ',
    currentNodeId: 'N_ACC_FRS_1',
    zoneId: 'Z4',
    capacity: 6,
    capacityUnit: 'crew',
    status: 'AVAILABLE',
    fuelPercent: 97,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'V01',
    callsign: 'TRUCK-LOG-W1',
    resourceType: 'SUPPLY_VEHICLE',
    capabilities: ['CARGO_DELIVERY'],
    currentLocation: 'W1 West Supply Hub',
    currentNodeId: 'N_ACC_W1',
    zoneId: 'Z3',
    capacity: 1200,
    capacityUnit: 'kg-eq',
    status: 'AVAILABLE',
    fuelPercent: 93,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'V02',
    callsign: 'TRUCK-LOG-W2',
    resourceType: 'SUPPLY_VEHICLE',
    capabilities: ['CARGO_DELIVERY'],
    currentLocation: 'W2 South Floodplain Depot',
    currentNodeId: 'N_ACC_W2',
    zoneId: 'Z4',
    capacity: 1000,
    capacityUnit: 'kg-eq',
    status: 'AVAILABLE',
    fuelPercent: 89,
    lastUpdated: 'T+00:00'
  },
  {
    resourceId: 'V03',
    callsign: 'TRUCK-LOG-W3',
    resourceType: 'SUPPLY_VEHICLE',
    capabilities: ['CARGO_DELIVERY'],
    currentLocation: 'W3 East Logistics Hub',
    currentNodeId: 'N_ACC_W3',
    zoneId: 'Z5',
    capacity: 1200,
    capacityUnit: 'kg-eq',
    status: 'AVAILABLE',
    fuelPercent: 95,
    lastUpdated: 'T+00:00'
  }
];
