import {
  Zone,
  Hospital,
  Shelter,
  Resource,
  Incident,
  RoadSegment,
  ScenarioPreset,
  DecisionLogEntry,
  WeatherSignal,
  ForecastPoint,
  HistoricalWeatherPoint,
  HistoricalWaterLevelPoint,
  SimulationTimelineEvent,
  Warehouse,
  BridgeInfrastructure,
  DrainageInfrastructure
} from '../types';

export const INITIAL_ZONES: Zone[] = [
  {
    id: 'zone-c',
    code: 'Z4',
    name: 'Central Urban (Varunapur Core)',
    subtext: 'Varunapur City Core, District EOC, Central Hospital H1, Fire HQ, Lake 1 & 2, Bridge B2',
    severity: 'CRITICAL',
    populationExposed: 32400,
    totalPopulation: 38500,
    activeIncidents: 19,
    incidentGrowthRate: 38,
    hospitalCapacityStress: 85,
    shelterOccupancy: 91,
    waterLevelMeters: 4.8,
    rainfallMm6h: 112,
    roadAccessibilityPercent: 58,
    predictedDemandLevel: 'CRITICAL',
    priorityScore: 94,
    priorityRank: 1,
    coordinates: {
      x: 465,
      y: 500,
      polygon: [
        [360, 380],
        [540, 395],
        [605, 440],
        [580, 635],
        [335, 630],
        [330, 500]
      ]
    },
    resourceGaps: {
      medicalTeams: -2,
      ambulances: -3,
      rescueTeams: -2,
      reliefUnits: -2
    },
    resourceDemand: {
      medicalTeams: 6,
      ambulances: 7,
      rescueTeams: 5,
      reliefUnits: 6
    },
    resourceAllocated: {
      medicalTeams: 4,
      ambulances: 4,
      rescueTeams: 3,
      reliefUnits: 4
    },
    recommendedAction: 'Deploy high-capacity urban dewatering units and secure Bridge B2 approach corridor.',
    reasoning: [
      '38% surge in emergency calls from Varunapur urban core over past 90 minutes',
      'Urban drainage outfall experiencing reverse backflow from rising river stage',
      'Central Hospital H1 trauma corridor inundated at km 6.8',
      'Shelter S4 capacity at 91% with incoming evacuees'
    ]
  },
  {
    id: 'zone-h',
    code: 'Z2',
    name: 'Upper River – Agricultural',
    subtext: 'Fertile river basin, Ramanahalli & Srirampur villages, Bridge B1, NH-48 north corridor',
    severity: 'CRITICAL',
    populationExposed: 24200,
    totalPopulation: 28400,
    activeIncidents: 14,
    incidentGrowthRate: 31,
    hospitalCapacityStress: 76,
    shelterOccupancy: 89,
    waterLevelMeters: 5.2,
    rainfallMm6h: 124,
    roadAccessibilityPercent: 54,
    predictedDemandLevel: 'CRITICAL',
    priorityScore: 88,
    priorityRank: 2,
    coordinates: {
      x: 600,
      y: 190,
      polygon: [
        [440, 20],
        [790, 20],
        [820, 240],
        [710, 310],
        [530, 340],
        [450, 160]
      ]
    },
    resourceGaps: {
      medicalTeams: -1,
      ambulances: -2,
      rescueTeams: -2,
      reliefUnits: -1
    },
    resourceDemand: {
      medicalTeams: 4,
      ambulances: 5,
      rescueTeams: 5,
      reliefUnits: 4
    },
    resourceAllocated: {
      medicalTeams: 3,
      ambulances: 3,
      rescueTeams: 3,
      reliefUnits: 3
    },
    recommendedAction: 'Stage swiftwater rescue boats near Bridge B1 and protect agricultural levee bunds.',
    reasoning: [
      'Dam spillway release surging downstream along upper Varuna River channel',
      'Bridge B1 pier clearance reduced under rapid water level rise',
      'Ramanahalli and Srirampur low-lying farm hamlets cut off'
    ]
  },
  {
    id: 'zone-a',
    code: 'Z1',
    name: 'Mountain – Reservoir (Non-Urban)',
    subtext: 'Western Ghats headwaters, Varuna Dam & Reservoir, Pine Valley, Kavadi Falls, Stonepeak',
    severity: 'HIGH',
    populationExposed: 12800,
    totalPopulation: 16500,
    activeIncidents: 8,
    incidentGrowthRate: 22,
    hospitalCapacityStress: 65,
    shelterOccupancy: 61,
    waterLevelMeters: 3.8,
    rainfallMm6h: 148,
    roadAccessibilityPercent: 72,
    predictedDemandLevel: 'HIGH',
    priorityScore: 78,
    priorityRank: 4,
    coordinates: {
      x: 220,
      y: 160,
      polygon: [
        [40, 20],
        [420, 20],
        [450, 160],
        [390, 260],
        [250, 320],
        [140, 380],
        [20, 370]
      ]
    },
    resourceGaps: {
      medicalTeams: -1,
      ambulances: -1,
      rescueTeams: -1,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 3,
      ambulances: 3,
      rescueTeams: 3,
      reliefUnits: 2
    },
    resourceAllocated: {
      medicalTeams: 2,
      ambulances: 2,
      rescueTeams: 2,
      reliefUnits: 2
    },
    recommendedAction: 'Monitor reservoir dam spillway radial gates and clear mountain flash-flood debris.',
    reasoning: [
      'Catchment inflow surging into Varuna Reservoir at 48,500 cusecs',
      'Pine Valley highland village access road experiencing rockfall seepage',
      'Kavadi Falls drainage culverts at near-burst threshold'
    ]
  },
  {
    id: 'zone-b',
    code: 'Z3',
    name: 'West Urban (Greenfield Industrial)',
    subtext: 'Greenfield Industrial Area, Trauma Center H2, Warehouse W1, SH-27 lifeline corridor',
    severity: 'HIGH',
    populationExposed: 21500,
    totalPopulation: 26000,
    activeIncidents: 11,
    incidentGrowthRate: 26,
    hospitalCapacityStress: 72,
    shelterOccupancy: 75,
    waterLevelMeters: 3.9,
    rainfallMm6h: 118,
    roadAccessibilityPercent: 62,
    predictedDemandLevel: 'HIGH',
    priorityScore: 82,
    priorityRank: 3,
    coordinates: {
      x: 260,
      y: 530,
      polygon: [
        [180, 360],
        [360, 380],
        [340, 520],
        [320, 640],
        [220, 660],
        [150, 540]
      ]
    },
    resourceGaps: {
      medicalTeams: -1,
      ambulances: -1,
      rescueTeams: -1,
      reliefUnits: -1
    },
    resourceDemand: {
      medicalTeams: 4,
      ambulances: 4,
      rescueTeams: 3,
      reliefUnits: 4
    },
    resourceAllocated: {
      medicalTeams: 3,
      ambulances: 3,
      rescueTeams: 2,
      reliefUnits: 3
    },
    recommendedAction: 'Protect Greenfield industrial sub-stations and reinforce SH-27 km 6.8 culvert.',
    reasoning: [
      'SH-27 lifeline artery under high threat of submergence from industrial runoff',
      'Greenfield Logistics Hub W1 staging critical relief supplies for district',
      'Trauma Center H2 operating with emergency diesel backup'
    ]
  },
  {
    id: 'zone-e',
    code: 'Z5',
    name: 'East – Coastal Urban',
    subtext: 'Madhavpur village, East Port Warehouse W3, Lake 3, Estuary Delta, Lighthouse & Coast',
    severity: 'HIGH',
    populationExposed: 26800,
    totalPopulation: 33000,
    activeIncidents: 12,
    incidentGrowthRate: 25,
    hospitalCapacityStress: 78,
    shelterOccupancy: 84,
    waterLevelMeters: 4.2,
    rainfallMm6h: 105,
    roadAccessibilityPercent: 68,
    predictedDemandLevel: 'HIGH',
    priorityScore: 80,
    priorityRank: 5,
    coordinates: {
      x: 740,
      y: 590,
      polygon: [
        [605, 440],
        [800, 420],
        [920, 530],
        [890, 750],
        [670, 730],
        [580, 635]
      ]
    },
    resourceGaps: {
      medicalTeams: -1,
      ambulances: -2,
      rescueTeams: -1,
      reliefUnits: -1
    },
    resourceDemand: {
      medicalTeams: 4,
      ambulances: 5,
      rescueTeams: 4,
      reliefUnits: 4
    },
    resourceAllocated: {
      medicalTeams: 3,
      ambulances: 3,
      rescueTeams: 3,
      reliefUnits: 3
    },
    recommendedAction: 'Activate tidal sluice barriers at estuary and support Madhavpur coastal clinic H5.',
    reasoning: [
      'High tide convergence in Varuna Estuary creating water discharge resistance',
      'Shelter S7 at 94% capacity with coastal evacuees',
      'Lake 3 retention basin water line rising toward East Port road'
    ]
  },
  {
    id: 'zone-k',
    code: 'ZONE K',
    name: 'Hospital Corridor',
    subtext: 'Major healthcare zone containing Varuna Civil Hospital and dialysis units',
    severity: 'HIGH',
    populationExposed: 14600,
    totalPopulation: 19500,
    activeIncidents: 8,
    incidentGrowthRate: 22,
    hospitalCapacityStress: 88,
    shelterOccupancy: 62,
    waterLevelMeters: 3.1,
    rainfallMm6h: 82,
    roadAccessibilityPercent: 79,
    predictedDemandLevel: 'HIGH',
    priorityScore: 72,
    priorityRank: 6,
    coordinates: {
      x: 520,
      y: 600,
      polygon: [
        [460, 560],
        [620, 540],
        [640, 680],
        [490, 710]
      ]
    },
    resourceGaps: {
      medicalTeams: -1,
      ambulances: -2,
      rescueTeams: 0,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 3,
      ambulances: 4,
      rescueTeams: 1,
      reliefUnits: 1
    },
    resourceAllocated: {
      medicalTeams: 2,
      ambulances: 2,
      rescueTeams: 1,
      reliefUnits: 1
    },
    recommendedAction: 'Coordinate ambulance diversion protocol to avoid ICU overcrowding.',
    reasoning: [
      'Civil Hospital ICU operating at 94% occupancy',
      'Oxygen supply tank access road requires sandbag fortification'
    ]
  },
  {
    id: 'zone-i',
    code: 'ZONE I',
    name: 'Bus Stand',
    subtext: 'Transit terminal, commuter concourse, and displaced passenger concentration',
    severity: 'MODERATE',
    populationExposed: 12400,
    totalPopulation: 16000,
    activeIncidents: 6,
    incidentGrowthRate: 15,
    hospitalCapacityStress: 52,
    shelterOccupancy: 84,
    waterLevelMeters: 2.8,
    rainfallMm6h: 76,
    roadAccessibilityPercent: 74,
    predictedDemandLevel: 'MODERATE',
    priorityScore: 61,
    priorityRank: 7,
    coordinates: {
      x: 340,
      y: 580,
      polygon: [
        [260, 510],
        [410, 500],
        [420, 660],
        [280, 670]
      ]
    },
    resourceGaps: {
      medicalTeams: 0,
      ambulances: -1,
      rescueTeams: 0,
      reliefUnits: -1
    },
    resourceDemand: {
      medicalTeams: 1,
      ambulances: 2,
      rescueTeams: 1,
      reliefUnits: 2
    },
    resourceAllocated: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    recommendedAction: 'Provide emergency transit buses for orderly relocation to South Colony shelter.',
    reasoning: [
      '650 stranded commuters in main concourse',
      'Restrooms flooded; sanitation kit distribution needed'
    ]
  },
  {
    id: 'zone-d',
    code: 'ZONE D',
    name: 'Industrial Area',
    subtext: 'Chemical depots, manufacturing sheds, and migrant worker settlements',
    severity: 'HIGH',
    populationExposed: 11900,
    totalPopulation: 14800,
    activeIncidents: 6,
    incidentGrowthRate: 18,
    hospitalCapacityStress: 48,
    shelterOccupancy: 67,
    waterLevelMeters: 3.4,
    rainfallMm6h: 92,
    roadAccessibilityPercent: 65,
    predictedDemandLevel: 'HIGH',
    priorityScore: 69,
    priorityRank: 8,
    coordinates: {
      x: 770,
      y: 500,
      polygon: [
        [710, 420],
        [880, 410],
        [890, 590],
        [740, 600]
      ]
    },
    resourceGaps: {
      medicalTeams: 0,
      ambulances: 0,
      rescueTeams: -1,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 1,
      ambulances: 2,
      rescueTeams: 2,
      reliefUnits: 2
    },
    resourceAllocated: {
      medicalTeams: 1,
      ambulances: 2,
      rescueTeams: 1,
      reliefUnits: 2
    },
    recommendedAction: 'Hazmat safety patrol around electroplating chemicals warehouse.',
    reasoning: [
      'Toxic runoff containment bund breached by 30cm flood layer',
      'Worker barracks require precautionary evacuation'
    ]
  },
  {
    id: 'zone-g',
    code: 'ZONE G',
    name: 'South Colony',
    subtext: 'Organized residential layouts with open grounds and school complexes',
    severity: 'MODERATE',
    populationExposed: 10800,
    totalPopulation: 18200,
    activeIncidents: 4,
    incidentGrowthRate: 8,
    hospitalCapacityStress: 55,
    shelterOccupancy: 68,
    waterLevelMeters: 1.9,
    rainfallMm6h: 65,
    roadAccessibilityPercent: 86,
    predictedDemandLevel: 'MODERATE',
    priorityScore: 54,
    priorityRank: 9,
    coordinates: {
      x: 370,
      y: 710,
      polygon: [
        [290, 680],
        [460, 670],
        [440, 770],
        [270, 760]
      ]
    },
    resourceGaps: {
      medicalTeams: 0,
      ambulances: 0,
      rescueTeams: 0,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    resourceAllocated: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    recommendedAction: 'Continue intake of secondary evacuees into Sector 4 Model School.',
    reasoning: [
      'Relatively high ground; minimal structural hazard',
      'Sufficient municipal tap water reserves'
    ]
  },
  {
    id: 'zone-l',
    code: 'ZONE L',
    name: 'Northern Settlement',
    subtext: 'Agricultural fringe villages and peri-urban poultry farms',
    severity: 'MODERATE',
    populationExposed: 9400,
    totalPopulation: 13200,
    activeIncidents: 4,
    incidentGrowthRate: 14,
    hospitalCapacityStress: 42,
    shelterOccupancy: 59,
    waterLevelMeters: 2.9,
    rainfallMm6h: 89,
    roadAccessibilityPercent: 61,
    predictedDemandLevel: 'MODERATE',
    priorityScore: 58,
    priorityRank: 10,
    coordinates: {
      x: 640,
      y: 180,
      polygon: [
        [570, 100],
        [750, 90],
        [780, 240],
        [610, 250]
      ]
    },
    resourceGaps: {
      medicalTeams: 0,
      ambulances: 0,
      rescueTeams: -1,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 2,
      reliefUnits: 2
    },
    resourceAllocated: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 2
    },
    recommendedAction: 'Inspect earthen feeder canal bund for potential breaches.',
    reasoning: [
      'Paddy fields submerged; livestock isolation reports incoming',
      'Tractor access limited along unpaved cart tracks'
    ]
  },
  {
    id: 'zone-f',
    code: 'ZONE F',
    name: 'Hill Road',
    subtext: 'Sloping terrace geography vulnerable to mudslides and debris blockages',
    severity: 'MODERATE',
    populationExposed: 8100,
    totalPopulation: 11500,
    activeIncidents: 3,
    incidentGrowthRate: 10,
    hospitalCapacityStress: 38,
    shelterOccupancy: 45,
    waterLevelMeters: 1.2,
    rainfallMm6h: 105,
    roadAccessibilityPercent: 52,
    predictedDemandLevel: 'LOW',
    priorityScore: 51,
    priorityRank: 11,
    coordinates: {
      x: 180,
      y: 350,
      polygon: [
        [90, 260],
        [220, 240],
        [220, 430],
        [100, 440]
      ]
    },
    resourceGaps: {
      medicalTeams: 0,
      ambulances: 0,
      rescueTeams: 0,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    resourceAllocated: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    recommendedAction: 'Clear localized boulder slide on km 4.2 using bulldozer squad.',
    reasoning: [
      'Steep slope prevents standing water, but rockfall risk remains',
      'Power transmission line snapped near water tower'
    ]
  },
  {
    id: 'zone-j',
    code: 'ZONE J',
    name: 'Rural West',
    subtext: 'Dispersed hamlets, grain silos, and seasonal irrigation canals',
    severity: 'LOW',
    populationExposed: 7200,
    totalPopulation: 15400,
    activeIncidents: 2,
    incidentGrowthRate: 5,
    hospitalCapacityStress: 30,
    shelterOccupancy: 41,
    waterLevelMeters: 1.4,
    rainfallMm6h: 62,
    roadAccessibilityPercent: 82,
    predictedDemandLevel: 'LOW',
    priorityScore: 42,
    priorityRank: 12,
    coordinates: {
      x: 180,
      y: 560,
      polygon: [
        [100, 480],
        [240, 470],
        [240, 660],
        [90, 640]
      ]
    },
    resourceGaps: {
      medicalTeams: 0,
      ambulances: 0,
      rescueTeams: 0,
      reliefUnits: 0
    },
    resourceDemand: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    resourceAllocated: {
      medicalTeams: 1,
      ambulances: 1,
      rescueTeams: 1,
      reliefUnits: 1
    },
    recommendedAction: 'Maintain monitoring of rural grain silo water barrier trenches.',
    reasoning: [
      'Minimal localized inundation',
      'Road connections to Central Town clear'
    ]
  }
];

export const INITIAL_HOSPITALS: Hospital[] = [
  {
    id: 'hosp-1',
    name: 'H1 Central Hospital',
    zoneId: 'zone-c',
    zoneName: 'Central Urban (Varunapur Core)',
    totalBeds: 480,
    occupiedBeds: 418,
    icuAvailable: 6,
    status: 'CRITICAL',
    floodRisk: 'HIGH',
    hasPowerBackup: true,
    coordinates: { x: 395, y: 445 }
  },
  {
    id: 'hosp-2',
    name: 'H2 Greenfield Trauma Center',
    zoneId: 'zone-b',
    zoneName: 'West Urban (Greenfield)',
    totalBeds: 240,
    occupiedBeds: 185,
    icuAvailable: 8,
    status: 'NORMAL',
    floodRisk: 'MODERATE',
    hasPowerBackup: true,
    coordinates: { x: 285, y: 565 }
  },
  {
    id: 'hosp-3',
    name: 'H3 Srirampur Community Health Center',
    zoneId: 'zone-h',
    zoneName: 'Upper River – Agricultural',
    totalBeds: 90,
    occupiedBeds: 72,
    icuAvailable: 2,
    status: 'ELEVATED',
    floodRisk: 'MODERATE',
    hasPowerBackup: true,
    coordinates: { x: 625, y: 315 }
  },
  {
    id: 'hosp-4',
    name: 'H4 Madhavpur Sub-District Hospital',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    totalBeds: 160,
    occupiedBeds: 138,
    icuAvailable: 4,
    status: 'ELEVATED',
    floodRisk: 'HIGH',
    hasPowerBackup: true,
    coordinates: { x: 758, y: 680 }
  },
  {
    id: 'hosp-5',
    name: 'H5 Coastal Emergency Clinic',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    totalBeds: 75,
    occupiedBeds: 68,
    icuAvailable: 1,
    status: 'CRITICAL',
    floodRisk: 'CRITICAL',
    hasPowerBackup: true,
    coordinates: { x: 825, y: 700 }
  }
];

export const INITIAL_SHELTERS: Shelter[] = [
  {
    id: 'sh-1',
    name: 'S1 Pine Valley Highland Shelter',
    zoneId: 'zone-a',
    zoneName: 'Mountain – Reservoir',
    capacity: 850,
    currentOccupants: 520,
    suppliesDaysRemaining: 5.5,
    medicalOfficerPresent: true,
    status: 'OPEN',
    coordinates: { x: 105, y: 215 }
  },
  {
    id: 'sh-2',
    name: 'S2 Talavadi Village Shelter',
    zoneId: 'zone-h',
    zoneName: 'Upper River – Agricultural',
    capacity: 700,
    currentOccupants: 580,
    suppliesDaysRemaining: 3.5,
    medicalOfficerPresent: true,
    status: 'OPEN',
    coordinates: { x: 610, y: 145 }
  },
  {
    id: 'sh-3',
    name: 'S3 Ramanahalli Community Hall',
    zoneId: 'zone-h',
    zoneName: 'Upper River – Agricultural',
    capacity: 1100,
    currentOccupants: 980,
    suppliesDaysRemaining: 2.0,
    medicalOfficerPresent: false,
    status: 'FULL',
    coordinates: { x: 430, y: 345 }
  },
  {
    id: 'sh-4',
    name: 'S4 Varunapur Central Stadium Shelter',
    zoneId: 'zone-c',
    zoneName: 'Central Urban (Varunapur Core)',
    capacity: 2500,
    currentOccupants: 2280,
    suppliesDaysRemaining: 2.2,
    medicalOfficerPresent: true,
    status: 'OPEN',
    coordinates: { x: 490, y: 565 }
  },
  {
    id: 'sh-5',
    name: 'S5 Greenfield Industrial Relief Camp',
    zoneId: 'zone-b',
    zoneName: 'West Urban (Greenfield)',
    capacity: 1400,
    currentOccupants: 1050,
    suppliesDaysRemaining: 4.0,
    medicalOfficerPresent: true,
    status: 'OPEN',
    coordinates: { x: 270, y: 630 }
  },
  {
    id: 'sh-6',
    name: 'S6 East Coastal Cyclone Shelter',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    capacity: 1800,
    currentOccupants: 1650,
    suppliesDaysRemaining: 2.8,
    medicalOfficerPresent: true,
    status: 'OPEN',
    coordinates: { x: 685, y: 555 }
  },
  {
    id: 'sh-7',
    name: 'S7 Madhavpur High School Shelter',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    capacity: 950,
    currentOccupants: 890,
    suppliesDaysRemaining: 1.5,
    medicalOfficerPresent: false,
    status: 'FULL',
    coordinates: { x: 810, y: 735 }
  }
];

export const INITIAL_WAREHOUSES: Warehouse[] = [
  {
    id: 'wh-1',
    code: 'W1',
    name: 'W1 Greenfield Logistics Hub',
    zoneId: 'zone-b',
    zoneName: 'West Urban (Greenfield)',
    capacityTons: 1500,
    currentStockTons: 1150,
    rationPacksAvailable: 14500,
    waterTanksAvailable: 420,
    status: 'OPERATIONAL',
    coordinates: { x: 265, y: 600 }
  },
  {
    id: 'wh-2',
    code: 'W2',
    name: 'W2 Warehouse & Resource Depot',
    zoneId: 'zone-g',
    zoneName: 'Downstream Floodplain',
    capacityTons: 2200,
    currentStockTons: 1840,
    rationPacksAvailable: 22000,
    waterTanksAvailable: 680,
    status: 'OPERATIONAL',
    coordinates: { x: 540, y: 725 }
  },
  {
    id: 'wh-3',
    code: 'W3',
    name: 'W3 East Industrial Port Warehouse',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    capacityTons: 1800,
    currentStockTons: 1280,
    rationPacksAvailable: 16200,
    waterTanksAvailable: 510,
    status: 'STANDBY',
    coordinates: { x: 685, y: 458 }
  }
];

export const INITIAL_BRIDGES: BridgeInfrastructure[] = [
  {
    id: 'bridge-1',
    code: 'B1',
    name: 'Bridge B1 (Upper River Bridge)',
    crossingFeature: 'Varuna River Upper Reach',
    fromZoneId: 'zone-h',
    toZoneId: 'zone-c',
    clearanceAboveWaterM: 3.2,
    status: 'OPEN',
    deckInundationCm: 0,
    coordinates: { x: 535, y: 348 }
  },
  {
    id: 'bridge-2',
    code: 'B2',
    name: 'Bridge B2 (Varunapur Central Bridge)',
    crossingFeature: 'Varuna River Urban Reach',
    fromZoneId: 'zone-c',
    toZoneId: 'zone-g',
    clearanceAboveWaterM: 1.8,
    status: 'OPEN',
    deckInundationCm: 0,
    coordinates: { x: 560, y: 625 }
  },
  {
    id: 'bridge-3',
    code: 'B3',
    name: 'Bridge B3 (Delta Estuary Bridge)',
    crossingFeature: 'Varuna Estuary Outflow',
    fromZoneId: 'zone-e',
    toZoneId: 'zone-g',
    clearanceAboveWaterM: 2.8,
    status: 'OPEN',
    deckInundationCm: 0,
    coordinates: { x: 700, y: 760 }
  }
];

export const INITIAL_DRAINAGE_NODES: DrainageInfrastructure[] = [
  {
    id: 'drain-dam',
    code: 'DAM',
    name: 'Varuna Dam & Spillway Gates',
    type: 'DAM',
    zoneId: 'zone-a',
    zoneName: 'Mountain – Reservoir',
    designCapacity: '85,000 cusecs maximum spillway discharge',
    currentDischarge: '28,000 cusecs (4 / 6 radial gates active)',
    status: 'ELEVATED',
    coordinates: { x: 495, y: 160 }
  },
  {
    id: 'drain-res',
    code: 'RES',
    name: 'Varuna Reservoir Catchment',
    type: 'RESERVOIR',
    zoneId: 'zone-a',
    zoneName: 'Mountain – Reservoir',
    designCapacity: '1,420 Million m³ (FRL: 502.5m MSL)',
    currentDischarge: 'Inflow: 48,500 cusecs | Storage: 91%',
    status: 'ELEVATED',
    coordinates: { x: 480, y: 110 }
  },
  {
    id: 'drain-lake1',
    code: 'LK-1',
    name: 'Lake 1 (Retention Basin - Flood Sink)',
    type: 'LAKE',
    zoneId: 'zone-c',
    zoneName: 'Central Urban (Varunapur Core)',
    designCapacity: '18.5 Million m³ storm buffer',
    currentDischarge: 'Capacity utilized: 86% | Backflow risk elevated',
    status: 'ELEVATED',
    coordinates: { x: 390, y: 575 }
  },
  {
    id: 'drain-lake2',
    code: 'LK-2',
    name: 'Lake 2 (Varunapur City Lake)',
    type: 'LAKE',
    zoneId: 'zone-c',
    zoneName: 'Central Urban (Varunapur Core)',
    designCapacity: '14.0 Million m³ city storage',
    currentDischarge: 'Capacity utilized: 79%',
    status: 'NORMAL',
    coordinates: { x: 540, y: 580 }
  },
  {
    id: 'drain-lake3',
    code: 'LK-3',
    name: 'Lake 3 (East Lowland Balancing Basin)',
    type: 'LAKE',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    designCapacity: '22.0 Million m³ coastal balancing',
    currentDischarge: 'Capacity utilized: 74%',
    status: 'NORMAL',
    coordinates: { x: 660, y: 620 }
  },
  {
    id: 'drain-dps1',
    code: 'DPS-1',
    name: 'DPS-1 North Mountain Runoff Station',
    type: 'PUMP_STATION',
    zoneId: 'zone-a',
    zoneName: 'Mountain – Reservoir',
    designCapacity: '12,000 m³/hr dual axial lift',
    currentDischarge: 'Operating at 100% capacity',
    status: 'NORMAL',
    coordinates: { x: 460, y: 280 }
  },
  {
    id: 'drain-dps2',
    code: 'DPS-2',
    name: 'DPS-2 Varunapur Core Dewatering Station',
    type: 'PUMP_STATION',
    zoneId: 'zone-c',
    zoneName: 'Central Urban (Varunapur Core)',
    designCapacity: '28,000 m³/hr urban dewatering',
    currentDischarge: 'Operating under severe head stress',
    status: 'CRITICAL',
    backflowRiskPercent: 65,
    coordinates: { x: 430, y: 550 }
  },
  {
    id: 'drain-dps3',
    code: 'DPS-3',
    name: 'DPS-3 East Canal Tidal Outfall Station',
    type: 'PUMP_STATION',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    designCapacity: '18,000 m³/hr coastal outfall',
    currentDischarge: 'Operating at 85% capacity',
    status: 'NORMAL',
    coordinates: { x: 670, y: 500 }
  },
  {
    id: 'drain-sg1',
    code: 'SG-1',
    name: 'SG-1 Varunapur Central Sluice Gate',
    type: 'SLUICE_GATE',
    zoneId: 'zone-c',
    zoneName: 'Central Urban (Varunapur Core)',
    designCapacity: 'Non-return flap gate to river trunk',
    currentDischarge: 'Backflow seepage detected during river surges',
    status: 'BACKFLOW_LEAK',
    backflowRiskPercent: 70,
    coordinates: { x: 470, y: 650 }
  },
  {
    id: 'drain-sg2',
    code: 'SG-2',
    name: 'SG-2 East Tidal Flap Gate',
    type: 'SLUICE_GATE',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    designCapacity: 'Estuary tidal surge barrier',
    currentDischarge: 'Holding against incoming high tide',
    status: 'NORMAL',
    coordinates: { x: 610, y: 630 }
  },
  {
    id: 'drain-estuary',
    code: 'ESTUARY',
    name: 'Varuna Estuary & Sea Outfall',
    type: 'ESTUARY',
    zoneId: 'zone-e',
    zoneName: 'East – Coastal Urban',
    designCapacity: 'Tidal discharge mouth into Ocean',
    currentDischarge: 'High water discharge with tidal resistance',
    status: 'NORMAL',
    coordinates: { x: 785, y: 795 }
  }
];


export const INITIAL_RESOURCES: Resource[] = [
  // 6 Rescue Teams
  {
    id: 'res-rt-1',
    callsign: 'NDRF Alpha-01',
    type: 'RESCUE_TEAM',
    baseLocation: 'Central Emergency Base',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: 'Inflatable Rafts, Heavy Cutters, Night Sonar',
    personnelCount: 18,
    assignedZoneId: 'zone-c',
    coordinates: { x: 660, y: 340 },
    fuelBatteryPercent: 82
  },
  {
    id: 'res-rt-2',
    callsign: 'SDRF Bravo-02',
    type: 'RESCUE_TEAM',
    baseLocation: 'Riverside Fire Station',
    currentZoneId: 'zone-h',
    status: 'DEPLOYED',
    capability: 'Swiftwater Rescue, Winch Vehicles',
    personnelCount: 14,
    assignedZoneId: 'zone-h',
    coordinates: { x: 510, y: 240 },
    fuelBatteryPercent: 74
  },
  {
    id: 'res-rt-3',
    callsign: 'Fire Rescue Unit-01',
    type: 'RESCUE_TEAM',
    baseLocation: 'Central Town Depot',
    currentZoneId: 'zone-a',
    status: 'DEPLOYED',
    capability: 'Structural Debris Clearing, Lifejackets',
    personnelCount: 12,
    assignedZoneId: 'zone-a',
    coordinates: { x: 310, y: 270 },
    fuelBatteryPercent: 68
  },
  {
    id: 'res-rt-4',
    callsign: 'NDRF Charlie-03',
    type: 'RESCUE_TEAM',
    baseLocation: 'Central Town Depot',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: 'High-clearance Unimog, Zodiac Rafts',
    personnelCount: 16,
    coordinates: { x: 490, y: 470 },
    fuelBatteryPercent: 95
  },
  {
    id: 'res-rt-5',
    callsign: 'Civil Defense Delta-04',
    type: 'RESCUE_TEAM',
    baseLocation: 'South Base',
    currentZoneId: 'zone-g',
    status: 'DEPLOYED',
    capability: 'Dewatering Pumps, Sandbagging Crews',
    personnelCount: 22,
    assignedZoneId: 'zone-b',
    coordinates: { x: 370, y: 440 },
    fuelBatteryPercent: 88
  },
  {
    id: 'res-rt-6',
    callsign: 'SDRF Echo-05',
    type: 'RESCUE_TEAM',
    baseLocation: 'Northern Outpost',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: 'Rope Access, Tree Clearance, Drone Recon',
    personnelCount: 10,
    coordinates: { x: 520, y: 430 },
    fuelBatteryPercent: 91
  },

  // 4 Medical Teams
  {
    id: 'res-mt-1',
    callsign: 'Mobile Medical Unit-01',
    type: 'MEDICAL_TEAM',
    baseLocation: 'District Civil Hospital',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: 'Emergency Triage, Anti-venom, Sepsis Kits',
    personnelCount: 6,
    assignedZoneId: 'zone-c',
    coordinates: { x: 690, y: 370 },
    fuelBatteryPercent: 77
  },
  {
    id: 'res-mt-2',
    callsign: 'Rapid Health Squad-02',
    type: 'MEDICAL_TEAM',
    baseLocation: 'Apex Trauma Center',
    currentZoneId: 'zone-h',
    status: 'DEPLOYED',
    capability: 'Waterborne Disease Kits, Trauma Stabilization',
    personnelCount: 5,
    assignedZoneId: 'zone-h',
    coordinates: { x: 470, y: 230 },
    fuelBatteryPercent: 80
  },
  {
    id: 'res-mt-3',
    callsign: 'Trauma Response Alpha-03',
    type: 'MEDICAL_TEAM',
    baseLocation: 'Apex Trauma Center',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: 'Advanced Life Support, Mobile Surgical Field Kit',
    personnelCount: 7,
    coordinates: { x: 460, y: 460 },
    fuelBatteryPercent: 98
  },
  {
    id: 'res-mt-4',
    callsign: 'Pediatric Care Unit-04',
    type: 'MEDICAL_TEAM',
    baseLocation: 'District Civil Hospital',
    currentZoneId: 'zone-k',
    status: 'DEPLOYED',
    capability: 'Pediatric ORS, Infant Warming Incubators',
    personnelCount: 4,
    assignedZoneId: 'zone-k',
    coordinates: { x: 540, y: 610 },
    fuelBatteryPercent: 85
  },

  // 8 Ambulances
  {
    id: 'res-amb-1',
    callsign: 'Ambulance 108-A',
    type: 'AMBULANCE',
    baseLocation: 'Central Emergency Base',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: 'Basic Life Support, Stretcher Lift',
    personnelCount: 2,
    assignedZoneId: 'zone-c',
    coordinates: { x: 675, y: 385 },
    fuelBatteryPercent: 62
  },
  {
    id: 'res-amb-2',
    callsign: 'Ambulance 108-B',
    type: 'AMBULANCE',
    baseLocation: 'District Civil Hospital',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: 'Advanced Life Support, Ventilator',
    personnelCount: 3,
    assignedZoneId: 'zone-c',
    coordinates: { x: 640, y: 395 },
    fuelBatteryPercent: 71
  },
  {
    id: 'res-amb-3',
    callsign: 'Ambulance 108-C',
    type: 'AMBULANCE',
    baseLocation: 'Riverside Clinic',
    currentZoneId: 'zone-a',
    status: 'DEPLOYED',
    capability: 'Basic Life Support, Defibrillator',
    personnelCount: 2,
    assignedZoneId: 'zone-a',
    coordinates: { x: 340, y: 290 },
    fuelBatteryPercent: 65
  },
  {
    id: 'res-amb-4',
    callsign: 'Ambulance 108-D',
    type: 'AMBULANCE',
    baseLocation: 'Old Market Depot',
    currentZoneId: 'zone-b',
    status: 'DEPLOYED',
    capability: 'Narrow-chassis Urban Transit',
    personnelCount: 2,
    assignedZoneId: 'zone-b',
    coordinates: { x: 380, y: 410 },
    fuelBatteryPercent: 78
  },
  {
    id: 'res-amb-5',
    callsign: 'Ambulance 108-E',
    type: 'AMBULANCE',
    baseLocation: 'District Civil Hospital',
    currentZoneId: 'zone-k',
    status: 'DEPLOYED',
    capability: 'Cardiac Monitor, Oxygen Bank',
    personnelCount: 2,
    assignedZoneId: 'zone-k',
    coordinates: { x: 560, y: 630 },
    fuelBatteryPercent: 84
  },
  {
    id: 'res-amb-6',
    callsign: 'Ambulance 108-F',
    type: 'AMBULANCE',
    baseLocation: 'River Junction Post',
    currentZoneId: 'zone-h',
    status: 'DEPLOYED',
    capability: 'Off-road 4WD Chassis',
    personnelCount: 2,
    assignedZoneId: 'zone-h',
    coordinates: { x: 500, y: 230 },
    fuelBatteryPercent: 58
  },
  {
    id: 'res-amb-7',
    callsign: 'Ambulance 108-G',
    type: 'AMBULANCE',
    baseLocation: 'Central Emergency Base',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: 'Advanced Life Support, Ventilator, Telemetry',
    personnelCount: 3,
    coordinates: { x: 470, y: 480 },
    fuelBatteryPercent: 96
  },
  {
    id: 'res-amb-8',
    callsign: 'Ambulance 108-H',
    type: 'AMBULANCE',
    baseLocation: 'South Colony Base',
    currentZoneId: 'zone-g',
    status: 'AVAILABLE',
    capability: 'Basic Life Support, Wheelchair Ramp',
    personnelCount: 2,
    coordinates: { x: 380, y: 730 },
    fuelBatteryPercent: 92
  },

  // 12 Relief Units
  {
    id: 'res-ru-1',
    callsign: 'Water Purification Truck 01',
    type: 'RELIEF_UNIT',
    baseLocation: 'Municipal Water Works',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: '10,000 L/hr RO Filtration, Chlorine Dispenser',
    personnelCount: 4,
    assignedZoneId: 'zone-c',
    coordinates: { x: 620, y: 370 },
    fuelBatteryPercent: 85
  },
  {
    id: 'res-ru-2',
    callsign: 'Dry Ration Carrier 02',
    type: 'RELIEF_UNIT',
    baseLocation: 'Food Corporation Godown',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: '5,000 Ready-to-eat Meals, Baby Food',
    personnelCount: 4,
    assignedZoneId: 'zone-c',
    coordinates: { x: 700, y: 360 },
    fuelBatteryPercent: 81
  },
  {
    id: 'res-ru-3',
    callsign: 'Power Gen Trailer 03',
    type: 'RELIEF_UNIT',
    baseLocation: 'Electricity Board Yard',
    currentZoneId: 'zone-c',
    status: 'DEPLOYED',
    capability: '125 kVA Diesel Generator, Floodlights',
    personnelCount: 3,
    assignedZoneId: 'zone-c',
    coordinates: { x: 660, y: 400 },
    fuelBatteryPercent: 73
  },
  {
    id: 'res-ru-4',
    callsign: 'Water Tanker 04',
    type: 'RELIEF_UNIT',
    baseLocation: 'Municipal Water Works',
    currentZoneId: 'zone-h',
    status: 'DEPLOYED',
    capability: '12,000 L Potable Water',
    personnelCount: 2,
    assignedZoneId: 'zone-h',
    coordinates: { x: 460, y: 240 },
    fuelBatteryPercent: 66
  },
  {
    id: 'res-ru-5',
    callsign: 'Tarpaulin & Blanket Convoy 05',
    type: 'RELIEF_UNIT',
    baseLocation: 'Red Cross Warehouse',
    currentZoneId: 'zone-a',
    status: 'DEPLOYED',
    capability: '2,500 Waterproof Tarps, Hygiene Kits',
    personnelCount: 4,
    assignedZoneId: 'zone-a',
    coordinates: { x: 300, y: 280 },
    fuelBatteryPercent: 75
  },
  {
    id: 'res-ru-6',
    callsign: 'Mobile Community Kitchen 06',
    type: 'RELIEF_UNIT',
    baseLocation: 'Central Town Depot',
    currentZoneId: 'zone-b',
    status: 'DEPLOYED',
    capability: 'Hot Meals for 3,000 people/day',
    personnelCount: 8,
    assignedZoneId: 'zone-b',
    coordinates: { x: 350, y: 450 },
    fuelBatteryPercent: 79
  },
  {
    id: 'res-ru-7',
    callsign: 'Sanitation Logistics Van 07',
    type: 'RELIEF_UNIT',
    baseLocation: 'Civic Health Depot',
    currentZoneId: 'zone-i',
    status: 'DEPLOYED',
    capability: 'Chemical Toilets, Lime Powder, Foggers',
    personnelCount: 4,
    assignedZoneId: 'zone-i',
    coordinates: { x: 360, y: 600 },
    fuelBatteryPercent: 82
  },
  {
    id: 'res-ru-8',
    callsign: 'Relief Ration Carrier 08',
    type: 'RELIEF_UNIT',
    baseLocation: 'Food Corporation Godown',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: '4,000 Dry Ration Packets, Water Pouches',
    personnelCount: 4,
    coordinates: { x: 500, y: 490 },
    fuelBatteryPercent: 94
  },
  {
    id: 'res-ru-9',
    callsign: 'High-Volume Dewatering Unit 09',
    type: 'RELIEF_UNIT',
    baseLocation: 'Irrigation Yard',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: '500 HP Diesel Pump, 2km Discharge Hose',
    personnelCount: 4,
    coordinates: { x: 510, y: 450 },
    fuelBatteryPercent: 97
  },
  {
    id: 'res-ru-10',
    callsign: 'Water Tanker 10',
    type: 'RELIEF_UNIT',
    baseLocation: 'South Municipal Yard',
    currentZoneId: 'zone-g',
    status: 'AVAILABLE',
    capability: '10,000 L Potable Water',
    personnelCount: 2,
    coordinates: { x: 360, y: 720 },
    fuelBatteryPercent: 91
  },
  {
    id: 'res-ru-11',
    callsign: 'Satellite Comms Trailer 11',
    type: 'RELIEF_UNIT',
    baseLocation: 'Central Emergency Base',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: 'VSAT Uplink, Mesh WiFi, VHF Repeater',
    personnelCount: 3,
    coordinates: { x: 480, y: 430 },
    fuelBatteryPercent: 99
  },
  {
    id: 'res-ru-12',
    callsign: 'Shelter Supply Carrier 12',
    type: 'RELIEF_UNIT',
    baseLocation: 'South Municipal Yard',
    currentZoneId: 'zone-g',
    status: 'AVAILABLE',
    capability: 'Folding Cots, Mosquito Nets, First Aid',
    personnelCount: 3,
    coordinates: { x: 400, y: 740 },
    fuelBatteryPercent: 88
  },
  {
    id: 'res-mt-5',
    callsign: 'Specialized Trauma Squad 05',
    type: 'MEDICAL_TEAM',
    baseLocation: 'Apex Trauma Center',
    currentZoneId: 'zone-e',
    status: 'AVAILABLE',
    capability: 'Surgical Resuscitation, Burn Care, Mobile Vent',
    personnelCount: 6,
    coordinates: { x: 475, y: 465 },
    fuelBatteryPercent: 96
  },
  {
    id: 'res-amb-9',
    callsign: 'All-Terrain 4x4 Ambulance 108-I',
    type: 'AMBULANCE',
    baseLocation: 'Northern Outpost',
    currentZoneId: 'zone-l',
    status: 'AVAILABLE',
    capability: 'High-Snorkel 4WD, Cardiac Monitor, Oxygen',
    personnelCount: 2,
    coordinates: { x: 650, y: 175 },
    fuelBatteryPercent: 93
  }
];

export const INITIAL_INCIDENTS: Incident[] = [
  {
    id: 'inc-01',
    reportedTime: '15:38',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Rescue',
    severity: 'CRITICAL',
    peopleAffected: 42,
    description: '14 families trapped on rooftop of Shiv Colony building after canal wall breach.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-rt-1',
    assignedResourceName: 'NDRF Alpha-01',
    coordinates: { x: 670, y: 350 },
    urgencyScore: 96
  },
  {
    id: 'inc-02',
    reportedTime: '15:34',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Medical',
    severity: 'CRITICAL',
    peopleAffected: 8,
    description: 'Diabetic and cardiac patients requiring emergency oxygen extraction near Sector 3 primary school.',
    status: 'NEW',
    coordinates: { x: 695, y: 365 },
    urgencyScore: 94
  },
  {
    id: 'inc-03',
    reportedTime: '15:28',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Evacuation',
    severity: 'HIGH',
    peopleAffected: 85,
    description: 'Rapidly rising backwaters in East Slum cluster; immediate raft transfer required.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-amb-1',
    assignedResourceName: 'Ambulance 108-A',
    coordinates: { x: 640, y: 410 },
    urgencyScore: 89
  },
  {
    id: 'inc-04',
    reportedTime: '15:22',
    zoneId: 'zone-h',
    zoneName: 'River Junction',
    type: 'Rescue',
    severity: 'CRITICAL',
    peopleAffected: 26,
    description: 'Bus partially submerged on River Bridge approach; 26 passengers aboard.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-rt-2',
    assignedResourceName: 'SDRF Bravo-02',
    coordinates: { x: 505, y: 225 },
    urgencyScore: 95
  },
  {
    id: 'inc-05',
    reportedTime: '15:15',
    zoneId: 'zone-h',
    zoneName: 'River Junction',
    type: 'Infrastructure',
    severity: 'HIGH',
    peopleAffected: 310,
    description: 'Embankment scour threatening North Drainage sluice gate #4.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-ru-4',
    assignedResourceName: 'Water Tanker 04',
    coordinates: { x: 470, y: 250 },
    urgencyScore: 85
  },
  {
    id: 'inc-06',
    reportedTime: '15:10',
    zoneId: 'zone-a',
    zoneName: 'Riverside',
    type: 'Medical',
    severity: 'HIGH',
    peopleAffected: 12,
    description: 'Acute gastroenteritis outbreak suspected in Riverside relief camp camp #2.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-amb-3',
    assignedResourceName: 'Ambulance 108-C',
    coordinates: { x: 335, y: 275 },
    urgencyScore: 81
  },
  {
    id: 'inc-07',
    reportedTime: '15:02',
    zoneId: 'zone-b',
    zoneName: 'Old Market',
    type: 'Infrastructure',
    severity: 'HIGH',
    peopleAffected: 650,
    description: 'Electrical transformer sparking with 60cm water logging at cloth market chowk.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-rt-5',
    assignedResourceName: 'Civil Defense Delta-04',
    coordinates: { x: 375, y: 435 },
    urgencyScore: 78
  },
  {
    id: 'inc-08',
    reportedTime: '14:55',
    zoneId: 'zone-d',
    zoneName: 'Industrial Area',
    type: 'Infrastructure',
    severity: 'CRITICAL',
    peopleAffected: 140,
    description: 'Chemical barrel buoyancy hazard at warehouse plot 24; caustic vapor risk.',
    status: 'ACKNOWLEDGED',
    coordinates: { x: 790, y: 520 },
    urgencyScore: 88
  },
  {
    id: 'inc-09',
    reportedTime: '14:48',
    zoneId: 'zone-k',
    zoneName: 'Hospital Corridor',
    type: 'Medical',
    severity: 'HIGH',
    peopleAffected: 18,
    description: 'Oxygen delivery truck halted due to water level on Hospital Link Road.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-amb-5',
    assignedResourceName: 'Ambulance 108-E',
    coordinates: { x: 535, y: 615 },
    urgencyScore: 84
  },
  {
    id: 'inc-10',
    reportedTime: '14:42',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Food',
    severity: 'MODERATE',
    peopleAffected: 210,
    description: 'Food distribution exhausted at Govt Boys School shelter; infant formula critical.',
    status: 'NEW',
    coordinates: { x: 655, y: 385 },
    urgencyScore: 76
  },
  {
    id: 'inc-11',
    reportedTime: '14:35',
    zoneId: 'zone-i',
    zoneName: 'Bus Stand',
    type: 'Water',
    severity: 'MODERATE',
    peopleAffected: 450,
    description: 'Drinking water pipeline ruptured; standing pool contaminating borewell.',
    status: 'ASSIGNED',
    assignedResourceId: 'res-ru-7',
    assignedResourceName: 'Sanitation Logistics Van 07',
    coordinates: { x: 350, y: 610 },
    urgencyScore: 72
  },
  {
    id: 'inc-12',
    reportedTime: '14:26',
    zoneId: 'zone-f',
    zoneName: 'Hill Road',
    type: 'Infrastructure',
    severity: 'MODERATE',
    peopleAffected: 95,
    description: 'Boulder fall blocking single-lane bypass connecting Hill Village.',
    status: 'ACKNOWLEDGED',
    coordinates: { x: 175, y: 360 },
    urgencyScore: 68
  },
  {
    id: 'inc-13',
    reportedTime: '14:18',
    zoneId: 'zone-l',
    zoneName: 'Northern Settlement',
    type: 'Rescue',
    severity: 'MODERATE',
    peopleAffected: 16,
    description: 'Dairy farm workers cut off across inundated seasonal nala.',
    status: 'ACKNOWLEDGED',
    coordinates: { x: 680, y: 170 },
    urgencyScore: 70
  },
  {
    id: 'inc-14',
    reportedTime: '14:10',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Rescue',
    severity: 'CRITICAL',
    peopleAffected: 34,
    description: 'Single-storey care home ground floor flooded; 18 elderly bed-ridden residents.',
    status: 'NEW',
    coordinates: { x: 710, y: 340 },
    urgencyScore: 97
  },
  {
    id: 'inc-15',
    reportedTime: '13:58',
    zoneId: 'zone-g',
    zoneName: 'South Colony',
    type: 'Evacuation',
    severity: 'LOW',
    peopleAffected: 40,
    description: 'Precautionary relocation of pregnant women to Community Hall medical ward.',
    status: 'RESOLVED',
    coordinates: { x: 380, y: 730 },
    urgencyScore: 45
  },
  {
    id: 'inc-16',
    reportedTime: '13:45',
    zoneId: 'zone-j',
    zoneName: 'Rural West',
    type: 'Food',
    severity: 'LOW',
    peopleAffected: 80,
    description: 'Ration delivery request for isolated hamlet near western canal bridge.',
    status: 'ACKNOWLEDGED',
    coordinates: { x: 170, y: 580 },
    urgencyScore: 48
  },
  {
    id: 'inc-17',
    reportedTime: '13:30',
    zoneId: 'zone-e',
    zoneName: 'Central Town',
    type: 'Medical',
    severity: 'MODERATE',
    peopleAffected: 6,
    description: 'Minor injuries from ceiling plaster collapse at local dispensary.',
    status: 'RESOLVED',
    coordinates: { x: 495, y: 470 },
    urgencyScore: 52
  },
  {
    id: 'inc-18',
    reportedTime: '13:15',
    zoneId: 'zone-b',
    zoneName: 'Old Market',
    type: 'Rescue',
    severity: 'HIGH',
    peopleAffected: 19,
    description: 'Family stranded above flooded basement warehouse on Timber Lane.',
    status: 'RESOLVED',
    coordinates: { x: 360, y: 410 },
    urgencyScore: 77
  },
  {
    id: 'inc-19',
    reportedTime: '13:00',
    zoneId: 'zone-h',
    zoneName: 'River Junction',
    type: 'Water',
    severity: 'HIGH',
    peopleAffected: 180,
    description: 'Floodwaters inundated community water pump house.',
    status: 'ACKNOWLEDGED',
    coordinates: { x: 520, y: 260 },
    urgencyScore: 75
  },
  {
    id: 'inc-20',
    reportedTime: '12:45',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Medical',
    severity: 'CRITICAL',
    peopleAffected: 11,
    description: 'Submerged dispensary generator failure; vaccines and insulin at risk.',
    status: 'NEW',
    coordinates: { x: 675, y: 335 },
    urgencyScore: 92
  },
  {
    id: 'inc-21',
    reportedTime: '12:35',
    zoneId: 'zone-g',
    zoneName: 'South Colony',
    type: 'Food',
    severity: 'HIGH',
    peopleAffected: 420,
    description: 'Community kitchen running out of dry grain rations after water ingress in storage room.',
    status: 'NEW',
    coordinates: { x: 380, y: 715 },
    urgencyScore: 79
  },
  {
    id: 'inc-22',
    reportedTime: '12:20',
    zoneId: 'zone-b',
    zoneName: 'Old Market',
    type: 'Evacuation',
    severity: 'HIGH',
    peopleAffected: 65,
    description: 'Elderly care home ground floor flooded; 65 senior citizens need transport to Town Hall Pavilion.',
    status: 'NEW',
    coordinates: { x: 345, y: 430 },
    urgencyScore: 88
  },
  {
    id: 'inc-23',
    reportedTime: '12:10',
    zoneId: 'zone-c',
    zoneName: 'Lowland East',
    type: 'Water',
    severity: 'CRITICAL',
    peopleAffected: 2400,
    description: 'Contaminated flood runoff breached main drinking water pipeline valve in Sector 5.',
    status: 'ACKNOWLEDGED',
    coordinates: { x: 660, y: 375 },
    urgencyScore: 91
  },
  {
    id: 'inc-24',
    reportedTime: '11:55',
    zoneId: 'zone-d',
    zoneName: 'Industrial Area',
    type: 'Infrastructure',
    severity: 'HIGH',
    peopleAffected: 150,
    description: 'Chemical storage perimeter retention wall shows signs of structural fatigue and minor seepage.',
    status: 'NEW',
    coordinates: { x: 780, y: 510 },
    urgencyScore: 84
  }
];

export const INITIAL_ROADS: RoadSegment[] = [
  {
    id: 'road-sh27-main',
    name: 'SH-27 Lifeline Highway (Greenfield – Varunapur km 6.8)',
    fromZoneId: 'zone-b',
    toZoneId: 'zone-c',
    lengthKm: 11.4,
    status: 'CLEAR',
    inundationDepthCm: 8,
    accessibilityPercent: 92,
    criticalRoute: true,
    coordinates: [
      [70, 700],
      [180, 640],
      [270, 580],
      [370, 520],
      [450, 480]
    ]
  },
  {
    id: 'road-nh48-main',
    name: 'NH-48 Primary Logistics Arterial (North-South)',
    fromZoneId: 'zone-h',
    toZoneId: 'zone-e',
    lengthKm: 28.5,
    status: 'CLEAR',
    inundationDepthCm: 5,
    accessibilityPercent: 96,
    criticalRoute: true,
    coordinates: [
      [740, 80],
      [720, 220],
      [700, 340],
      [670, 500],
      [680, 640],
      [690, 780]
    ]
  },
  {
    id: 'road-ring-east',
    name: 'Varunapur Ring Road Bypass (R-04)',
    fromZoneId: 'zone-c',
    toZoneId: 'zone-c',
    lengthKm: 14.7,
    status: 'CAUTION',
    inundationDepthCm: 22,
    accessibilityPercent: 78,
    criticalRoute: false,
    coordinates: [
      [340, 520],
      [380, 610],
      [460, 630],
      [540, 610],
      [570, 510],
      [480, 470],
      [340, 520]
    ]
  },
  {
    id: 'road-river-bund',
    name: 'Upper River Embankment Road',
    fromZoneId: 'zone-a',
    toZoneId: 'zone-h',
    lengthKm: 8.2,
    status: 'FLOODED',
    inundationDepthCm: 68,
    accessibilityPercent: 35,
    criticalRoute: true,
    coordinates: [
      [320, 280],
      [410, 290],
      [535, 348],
      [630, 345]
    ]
  },
  {
    id: 'road-bridge-b1',
    name: 'Bridge B1 Upper River Crossing Link',
    fromZoneId: 'zone-h',
    toZoneId: 'zone-c',
    lengthKm: 1.2,
    status: 'CLEAR',
    inundationDepthCm: 0,
    accessibilityPercent: 100,
    criticalRoute: true,
    coordinates: [
      [535, 330],
      [535, 365]
    ]
  },
  {
    id: 'road-bridge-b2',
    name: 'Bridge B2 Central River Crossing Link',
    fromZoneId: 'zone-c',
    toZoneId: 'zone-g',
    lengthKm: 1.5,
    status: 'CLEAR',
    inundationDepthCm: 0,
    accessibilityPercent: 100,
    criticalRoute: true,
    coordinates: [
      [560, 610],
      [560, 645]
    ]
  },
  {
    id: 'road-market-bridge',
    name: 'Old Market Iron Bridge',
    fromZoneId: 'zone-b',
    toZoneId: 'zone-c',
    lengthKm: 4.1,
    status: 'CAUTION',
    inundationDepthCm: 18,
    accessibilityPercent: 82,
    criticalRoute: true,
    coordinates: [
      [320, 500],
      [370, 500],
      [420, 490]
    ]
  },
  {
    id: 'road-hosp-link',
    name: 'Central Hospital Trauma Corridor Link',
    fromZoneId: 'zone-c',
    toZoneId: 'zone-c',
    lengthKm: 3.2,
    status: 'CLEAR',
    inundationDepthCm: 6,
    accessibilityPercent: 94,
    criticalRoute: true,
    coordinates: [
      [395, 445],
      [440, 460],
      [480, 480]
    ]
  },
  {
    id: 'road-ind-bypass',
    name: 'Greenfield Industrial Heavy Transit Lane',
    fromZoneId: 'zone-b',
    toZoneId: 'zone-c',
    lengthKm: 6.8,
    status: 'CAUTION',
    inundationDepthCm: 32,
    accessibilityPercent: 65,
    criticalRoute: false,
    coordinates: [
      [265, 600],
      [310, 630],
      [360, 640]
    ]
  },
  {
    id: 'road-south-expressway',
    name: 'Delta Warehouse Service Arterial',
    fromZoneId: 'zone-c',
    toZoneId: 'zone-g',
    lengthKm: 7.3,
    status: 'CLEAR',
    inundationDepthCm: 5,
    accessibilityPercent: 95,
    criticalRoute: true,
    coordinates: [
      [460, 630],
      [540, 725],
      [600, 770]
    ]
  },
  {
    id: 'road-coastal',
    name: 'East Coastal Highway (Madhavpur – Sundarpur)',
    fromZoneId: 'zone-e',
    toZoneId: 'zone-e',
    lengthKm: 16.4,
    status: 'CLEAR',
    inundationDepthCm: 8,
    accessibilityPercent: 92,
    criticalRoute: true,
    coordinates: [
      [680, 640],
      [760, 680],
      [820, 700],
      [920, 740]
    ]
  }
];

// 24-hour historical weather telemetry stream
export const HISTORICAL_WEATHER_OBSERVATIONS: HistoricalWeatherPoint[] = [
  { timestamp: 'T-24h', timeLabel: '16:00 Yesterday', rainfallMm: 8, tempC: 29, windSpeedKmh: 14, barometerHpa: 1008, radarReflectivityDbz: 18 },
  { timestamp: 'T-23h', timeLabel: '17:00 Yesterday', rainfallMm: 11, tempC: 28, windSpeedKmh: 16, barometerHpa: 1007, radarReflectivityDbz: 22 },
  { timestamp: 'T-22h', timeLabel: '18:00 Yesterday', rainfallMm: 14, tempC: 28, windSpeedKmh: 19, barometerHpa: 1006, radarReflectivityDbz: 25 },
  { timestamp: 'T-21h', timeLabel: '19:00 Yesterday', rainfallMm: 18, tempC: 27, windSpeedKmh: 22, barometerHpa: 1005, radarReflectivityDbz: 29 },
  { timestamp: 'T-20h', timeLabel: '20:00 Yesterday', rainfallMm: 22, tempC: 26, windSpeedKmh: 25, barometerHpa: 1004, radarReflectivityDbz: 32 },
  { timestamp: 'T-19h', timeLabel: '21:00 Yesterday', rainfallMm: 28, tempC: 26, windSpeedKmh: 28, barometerHpa: 1003, radarReflectivityDbz: 35 },
  { timestamp: 'T-18h', timeLabel: '22:00 Yesterday', rainfallMm: 34, tempC: 25, windSpeedKmh: 31, barometerHpa: 1002, radarReflectivityDbz: 38 },
  { timestamp: 'T-17h', timeLabel: '23:00 Yesterday', rainfallMm: 41, tempC: 25, windSpeedKmh: 34, barometerHpa: 1001, radarReflectivityDbz: 42 },
  { timestamp: 'T-16h', timeLabel: '00:00 Midnight', rainfallMm: 49, tempC: 24, windSpeedKmh: 38, barometerHpa: 1000, radarReflectivityDbz: 45 },
  { timestamp: 'T-15h', timeLabel: '01:00 Today', rainfallMm: 58, tempC: 24, windSpeedKmh: 42, barometerHpa: 998, radarReflectivityDbz: 48 },
  { timestamp: 'T-14h', timeLabel: '02:00 Today', rainfallMm: 66, tempC: 23, windSpeedKmh: 45, barometerHpa: 997, radarReflectivityDbz: 50 },
  { timestamp: 'T-13h', timeLabel: '03:00 Today', rainfallMm: 74, tempC: 23, windSpeedKmh: 47, barometerHpa: 996, radarReflectivityDbz: 51 },
  { timestamp: 'T-12h', timeLabel: '04:00 Today', rainfallMm: 80, tempC: 23, windSpeedKmh: 46, barometerHpa: 995, radarReflectivityDbz: 51 },
  { timestamp: 'T-11h', timeLabel: '05:00 Today', rainfallMm: 86, tempC: 23, windSpeedKmh: 44, barometerHpa: 995, radarReflectivityDbz: 49 },
  { timestamp: 'T-10h', timeLabel: '06:00 Today', rainfallMm: 91, tempC: 24, windSpeedKmh: 41, barometerHpa: 994, radarReflectivityDbz: 48 },
  { timestamp: 'T-09h', timeLabel: '07:00 Today', rainfallMm: 95, tempC: 24, windSpeedKmh: 39, barometerHpa: 994, radarReflectivityDbz: 47 },
  { timestamp: 'T-08h', timeLabel: '08:00 Today', rainfallMm: 99, tempC: 25, windSpeedKmh: 37, barometerHpa: 993, radarReflectivityDbz: 48 },
  { timestamp: 'T-07h', timeLabel: '09:00 Today', rainfallMm: 103, tempC: 25, windSpeedKmh: 38, barometerHpa: 993, radarReflectivityDbz: 50 },
  { timestamp: 'T-06h', timeLabel: '10:00 Today', rainfallMm: 106, tempC: 25, windSpeedKmh: 40, barometerHpa: 992, radarReflectivityDbz: 51 },
  { timestamp: 'T-05h', timeLabel: '11:00 Today', rainfallMm: 108, tempC: 25, windSpeedKmh: 42, barometerHpa: 992, radarReflectivityDbz: 52 },
  { timestamp: 'T-04h', timeLabel: '12:00 Today', rainfallMm: 110, tempC: 26, windSpeedKmh: 43, barometerHpa: 991, radarReflectivityDbz: 52 },
  { timestamp: 'T-03h', timeLabel: '13:00 Today', rainfallMm: 111, tempC: 26, windSpeedKmh: 41, barometerHpa: 991, radarReflectivityDbz: 51 },
  { timestamp: 'T-02h', timeLabel: '14:00 Today', rainfallMm: 112, tempC: 26, windSpeedKmh: 38, barometerHpa: 990, radarReflectivityDbz: 52 },
  { timestamp: 'T-00h', timeLabel: '15:40 Now', rainfallMm: 112, tempC: 26, windSpeedKmh: 36, barometerHpa: 990, radarReflectivityDbz: 52 }
];

// 24-hour historical water level observations across major hydrology monitoring points
export const HISTORICAL_WATER_OBSERVATIONS: HistoricalWaterLevelPoint[] = [
  { timestamp: 'T-24h', timeLabel: '16:00 Yesterday', varunaRiverLevelM: 2.4, eastCanalLevelM: 1.2, bhairavReservoirOutflowCusecs: 12000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-23h', timeLabel: '17:00 Yesterday', varunaRiverLevelM: 2.5, eastCanalLevelM: 1.3, bhairavReservoirOutflowCusecs: 14500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-22h', timeLabel: '18:00 Yesterday', varunaRiverLevelM: 2.7, eastCanalLevelM: 1.4, bhairavReservoirOutflowCusecs: 16000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-21h', timeLabel: '19:00 Yesterday', varunaRiverLevelM: 2.9, eastCanalLevelM: 1.6, bhairavReservoirOutflowCusecs: 18500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-20h', timeLabel: '20:00 Yesterday', varunaRiverLevelM: 3.1, eastCanalLevelM: 1.8, bhairavReservoirOutflowCusecs: 21000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-19h', timeLabel: '21:00 Yesterday', varunaRiverLevelM: 3.3, eastCanalLevelM: 2.0, bhairavReservoirOutflowCusecs: 23500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-18h', timeLabel: '22:00 Yesterday', varunaRiverLevelM: 3.5, eastCanalLevelM: 2.2, bhairavReservoirOutflowCusecs: 26000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-17h', timeLabel: '23:00 Yesterday', varunaRiverLevelM: 3.7, eastCanalLevelM: 2.5, bhairavReservoirOutflowCusecs: 29000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-16h', timeLabel: '00:00 Midnight', varunaRiverLevelM: 3.9, eastCanalLevelM: 2.7, bhairavReservoirOutflowCusecs: 32000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-15h', timeLabel: '01:00 Today', varunaRiverLevelM: 4.1, eastCanalLevelM: 2.9, bhairavReservoirOutflowCusecs: 34500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-14h', timeLabel: '02:00 Today', varunaRiverLevelM: 4.3, eastCanalLevelM: 3.1, bhairavReservoirOutflowCusecs: 37000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-13h', timeLabel: '03:00 Today', varunaRiverLevelM: 4.45, eastCanalLevelM: 3.3, bhairavReservoirOutflowCusecs: 39000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-12h', timeLabel: '04:00 Today', varunaRiverLevelM: 4.55, eastCanalLevelM: 3.5, bhairavReservoirOutflowCusecs: 41000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-11h', timeLabel: '05:00 Today', varunaRiverLevelM: 4.65, eastCanalLevelM: 3.7, bhairavReservoirOutflowCusecs: 42500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-10h', timeLabel: '06:00 Today', varunaRiverLevelM: 4.75, eastCanalLevelM: 3.8, bhairavReservoirOutflowCusecs: 44000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-09h', timeLabel: '07:00 Today', varunaRiverLevelM: 4.82, eastCanalLevelM: 3.9, bhairavReservoirOutflowCusecs: 45000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-08h', timeLabel: '08:00 Today', varunaRiverLevelM: 4.88, eastCanalLevelM: 4.0, bhairavReservoirOutflowCusecs: 45800, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-07h', timeLabel: '09:00 Today', varunaRiverLevelM: 4.95, eastCanalLevelM: 4.1, bhairavReservoirOutflowCusecs: 46500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-06h', timeLabel: '10:00 Today', varunaRiverLevelM: 5.02, eastCanalLevelM: 4.2, bhairavReservoirOutflowCusecs: 47000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-05h', timeLabel: '11:00 Today', varunaRiverLevelM: 5.08, eastCanalLevelM: 4.3, bhairavReservoirOutflowCusecs: 47500, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-04h', timeLabel: '12:00 Today', varunaRiverLevelM: 5.12, eastCanalLevelM: 4.4, bhairavReservoirOutflowCusecs: 48000, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-03h', timeLabel: '13:00 Today', varunaRiverLevelM: 5.16, eastCanalLevelM: 4.5, bhairavReservoirOutflowCusecs: 48200, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-02h', timeLabel: '14:00 Today', varunaRiverLevelM: 5.18, eastCanalLevelM: 4.6, bhairavReservoirOutflowCusecs: 48400, warningThresholdM: 4.4, dangerThresholdM: 4.8 },
  { timestamp: 'T-00h', timeLabel: '15:40 Now', varunaRiverLevelM: 5.20, eastCanalLevelM: 4.8, bhairavReservoirOutflowCusecs: 48500, warningThresholdM: 4.4, dangerThresholdM: 4.8 }
];

export const SIMULATION_TIMELINE_STAGES: SimulationTimelineEvent[] = [
  {
    id: 'tl-1',
    simTime: 'T+00',
    title: 'Disaster Inundation Detected',
    description: '112mm deluge triggers rapid runoff. Sensor telemetry registers river crest above 5.2m.',
    category: 'DETECTION',
    stageIndex: 0,
    status: 'COMPLETED'
  },
  {
    id: 'tl-2',
    simTime: 'T+05',
    title: 'Multi-Signal Deterioration',
    description: 'Hydrological surge and 112 emergency calls diverge. East Canal embankment breaches.',
    category: 'DETECTION',
    stageIndex: 1,
    status: 'COMPLETED'
  },
  {
    id: 'tl-3',
    simTime: 'T+10',
    title: 'Zone C Prioritized as #1',
    description: 'Multi-factor priority engine scores Zone C at 91/100 based on exposure, distress calls, and clinic load.',
    category: 'PRIORITY',
    stageIndex: 2,
    status: 'ACTIVE'
  },
  {
    id: 'tl-4',
    simTime: 'T+12',
    title: '3-Hour Demand Surge Forecasted',
    description: 'Predictive models project incident rate climbing from 42 to 71/hr and hospital saturation at 95%.',
    category: 'RESOURCE',
    stageIndex: 3,
    status: 'UPCOMING'
  },
  {
    id: 'tl-5',
    simTime: 'T+14',
    title: 'Acute Resource Gaps Flagged',
    description: 'Demand in Lowland East exceeds local capacity: -2 Medical Teams, -3 Ambulances, -1 Rescue Team.',
    category: 'RESOURCE',
    stageIndex: 4,
    status: 'UPCOMING'
  },
  {
    id: 'tl-6',
    simTime: 'T+16',
    title: 'Constrained Allocation Optimized',
    description: 'Solver routes Trauma Response Alpha-03 and ALS ambulances to critical zones, reducing unmet demand by 18%.',
    category: 'RESOURCE',
    stageIndex: 5,
    status: 'UPCOMING'
  },
  {
    id: 'tl-7',
    simTime: 'T+17',
    title: 'Safe Route Corridor Verified',
    description: 'Route A (NH-27 Arterial Bypass) identified with 92% accessibility and 18-minute transit ETA.',
    category: 'ROUTE',
    stageIndex: 6,
    status: 'UPCOMING'
  },
  {
    id: 'tl-8',
    simTime: 'T+18',
    title: 'Operator Authorizes Dispatch',
    description: 'Human-in-the-loop commander reviews causal explanation and confirms emergency dispatch to Zone C.',
    category: 'COMMAND',
    stageIndex: 7,
    status: 'UPCOMING'
  },
  {
    id: 'tl-9',
    simTime: 'T+22',
    title: 'NH-27 Inundation Blockage Occurs',
    description: 'Flash levee failure deposits 110cm of water across NH-27. Primary route accessibility drops to 0%.',
    category: 'DISRUPTION',
    stageIndex: 8,
    status: 'UPCOMING'
  },
  {
    id: 'tl-10',
    simTime: 'T+23',
    title: 'Dynamic Replanning Activated',
    description: 'CrisisGrid recalculates alternative network corridors and designates Ring Road East Link (24 min ETA).',
    category: 'ROUTE',
    stageIndex: 9,
    status: 'UPCOMING'
  },
  {
    id: 'tl-11',
    simTime: 'T+25',
    title: 'Operational Loop Validated',
    description: 'Audit log documents end-to-end decision traceability from initial detection through dynamic replanning.',
    category: 'COMMAND',
    stageIndex: 10,
    status: 'UPCOMING'
  }
];

export const INITIAL_WEATHER_SIGNALS: WeatherSignal[] = [
  {
    id: 'ws-1',
    parameter: 'Monsoon Precipitation Intensity',
    currentValue: '112 mm / 6h',
    trend: 'RISING',
    station: 'Varuna Met Station #02 (East Basin)',
    timestamp: '15:40',
    confidence: 'HIGH'
  },
  {
    id: 'ws-2',
    parameter: 'Varuna River Crest Level',
    currentValue: '5.20 m (0.8m above Danger Level)',
    trend: 'RISING',
    station: 'River Confluence Telemetry Gauge',
    timestamp: '15:35',
    confidence: 'HIGH'
  },
  {
    id: 'ws-3',
    parameter: 'Upstream Reservoir Outflow',
    currentValue: '48,500 cusecs (Discharge Rate)',
    trend: 'CRITICAL',
    station: 'Bhairav Dam Central Spillway',
    timestamp: '15:20',
    confidence: 'HIGH'
  },
  {
    id: 'ws-4',
    parameter: 'East Canal Flow Rate',
    currentValue: '3.4 m/s (Embankment Overtopping)',
    trend: 'CRITICAL',
    station: 'Sector 8 Regulator Gate',
    timestamp: '15:30',
    confidence: 'MODERATE'
  },
  {
    id: 'ws-5',
    parameter: 'Atmospheric Radar Reflectivity',
    currentValue: '52 dBZ (Convective Cloud Cell)',
    trend: 'STEADY',
    station: 'Doppler Radar Regional Hub',
    timestamp: '15:30',
    confidence: 'HIGH'
  }
];

export const FORECAST_SERIES: ForecastPoint[] = [
  {
    hourOffset: 'Past -3h',
    rainfallMm: 68,
    waterLevelM: 3.8,
    incidentVolume: 18,
    medicalDemandIndex: 42,
    shelterOccupancyPercent: 62,
    hospitalCapacityStressPercent: 58,
    confidenceLower: 16,
    confidenceUpper: 20
  },
  {
    hourOffset: 'Past -2h',
    rainfallMm: 85,
    waterLevelM: 4.1,
    incidentVolume: 24,
    medicalDemandIndex: 56,
    shelterOccupancyPercent: 71,
    hospitalCapacityStressPercent: 66,
    confidenceLower: 22,
    confidenceUpper: 26
  },
  {
    hourOffset: 'Past -1h',
    rainfallMm: 98,
    waterLevelM: 4.5,
    incidentVolume: 32,
    medicalDemandIndex: 68,
    shelterOccupancyPercent: 79,
    hospitalCapacityStressPercent: 74,
    confidenceLower: 30,
    confidenceUpper: 35
  },
  {
    hourOffset: 'Now',
    rainfallMm: 112,
    waterLevelM: 4.8,
    incidentVolume: 42,
    medicalDemandIndex: 78,
    shelterOccupancyPercent: 86,
    hospitalCapacityStressPercent: 82,
    confidenceLower: 40,
    confidenceUpper: 44
  },
  {
    hourOffset: '+1h',
    rainfallMm: 125,
    waterLevelM: 5.1,
    incidentVolume: 51,
    medicalDemandIndex: 86,
    shelterOccupancyPercent: 92,
    hospitalCapacityStressPercent: 87,
    confidenceLower: 46,
    confidenceUpper: 57
  },
  {
    hourOffset: '+2h',
    rainfallMm: 138,
    waterLevelM: 5.4,
    incidentVolume: 63,
    medicalDemandIndex: 92,
    shelterOccupancyPercent: 96,
    hospitalCapacityStressPercent: 91,
    confidenceLower: 55,
    confidenceUpper: 72
  },
  {
    hourOffset: '+3h',
    rainfallMm: 144,
    waterLevelM: 5.6,
    incidentVolume: 71,
    medicalDemandIndex: 96,
    shelterOccupancyPercent: 98,
    hospitalCapacityStressPercent: 95,
    confidenceLower: 60,
    confidenceUpper: 82
  },
  {
    hourOffset: '+4h',
    rainfallMm: 132,
    waterLevelM: 5.7,
    incidentVolume: 68,
    medicalDemandIndex: 94,
    shelterOccupancyPercent: 97,
    hospitalCapacityStressPercent: 94,
    confidenceLower: 56,
    confidenceUpper: 80
  },
  {
    hourOffset: '+5h',
    rainfallMm: 115,
    waterLevelM: 5.5,
    incidentVolume: 59,
    medicalDemandIndex: 88,
    shelterOccupancyPercent: 94,
    hospitalCapacityStressPercent: 89,
    confidenceLower: 48,
    confidenceUpper: 71
  },
  {
    hourOffset: '+6h',
    rainfallMm: 92,
    waterLevelM: 5.1,
    incidentVolume: 48,
    medicalDemandIndex: 80,
    shelterOccupancyPercent: 89,
    hospitalCapacityStressPercent: 83,
    confidenceLower: 38,
    confidenceUpper: 59
  }
];

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'preset-severe-flood',
    name: 'Severe Flood (Baseline)',
    description: 'Current active scenario: 112mm rain, East Canal breach, multiple critical zones in Lowland East and River Junction.',
    rainfallMultiplier: 1.0,
    waterLevelAdjustmentM: 0.0,
    incidentRateMultiplier: 1.0,
    roadDisruptionLevel: 'MODERATE',
    resourceAvailabilityPercent: 100
  },
  {
    id: 'preset-extreme-flood',
    name: 'Extreme Flood (Dam Breach)',
    description: 'Bhairav Dam spillway surges to 65,000 cusecs. Water level reaches 6.2m. Widespread inundation across 7 zones.',
    rainfallMultiplier: 1.45,
    waterLevelAdjustmentM: 1.4,
    incidentRateMultiplier: 1.6,
    roadDisruptionLevel: 'CRITICAL',
    resourceAvailabilityPercent: 90
  },
  {
    id: 'preset-normal-flood',
    name: 'Normal Monsoon Flood',
    description: 'Controlled monsoon runoff within seasonal floodplains. River level below danger threshold. Moderate localized waterlogging.',
    rainfallMultiplier: 0.65,
    waterLevelAdjustmentM: -1.2,
    incidentRateMultiplier: 0.5,
    roadDisruptionLevel: 'MINIMAL',
    resourceAvailabilityPercent: 100
  },
  {
    id: 'preset-resource-shortage',
    name: 'Resource Depletion / Austerity',
    description: 'Multiple rescue vehicles trapped or offline due to contaminated fuel and mechanical strain. Only 40% fleet operational.',
    rainfallMultiplier: 1.0,
    waterLevelAdjustmentM: 0.0,
    incidentRateMultiplier: 1.2,
    roadDisruptionLevel: 'MODERATE',
    resourceAvailabilityPercent: 45
  },
  {
    id: 'preset-road-disruption',
    name: 'Catastrophic Road Network Cutoff',
    description: 'NH-27 arterial bridge inundated and multiple embankments collapsed. 60% of road network impassable for heavy vehicles.',
    rainfallMultiplier: 1.15,
    waterLevelAdjustmentM: 0.4,
    incidentRateMultiplier: 1.3,
    roadDisruptionLevel: 'CRITICAL',
    resourceAvailabilityPercent: 80
  }
];

export const INITIAL_DECISION_LOG: DecisionLogEntry[] = [
  {
    id: 'dec-1',
    timestamp: '14:32',
    situation: 'Zone C (Lowland East) water ingress crossed 4.5m; +38% surge in distress calls.',
    recommendation: 'Dispatch Trauma Response Alpha-03 and 2 ALS Ambulances via NH-27 bypass.',
    reason: 'Critical medical shortage: East Sub-district Clinic reaching saturation while high elderly population trapped.',
    operatorDecision: 'ACCEPTED',
    operatorNotes: 'Authorized immediate dispatch under priority emergency code.',
    result: 'Trauma Response Alpha-03 deployed; arrival window 18 min.',
    impactMetric: 'Unmet medical demand reduced by estimated 18%'
  },
  {
    id: 'dec-2',
    timestamp: '14:47',
    situation: 'River Junction bridge approach submerged (74cm flood depth).',
    recommendation: 'Re-route SDRF Boat Convoy via Ring Road East rather than River Bund Road.',
    reason: 'River Bund road impassable for wheeled transports; high vehicle stall probability.',
    operatorDecision: 'ACCEPTED',
    operatorNotes: 'Field commanders instructed to avoid bund crest.',
    result: 'Convoy safely redirected; zero vehicle loss reported.',
    impactMetric: 'Avoided 45 min mission abort risk'
  },
  {
    id: 'dec-3',
    timestamp: '15:10',
    situation: 'Civil Hospital backup generator fuel supply line threatened by backflow.',
    recommendation: 'Divert Civil Defense Delta-04 sandbag unit from Sector 6 market to Hospital Substation.',
    reason: 'Hospital power failure would jeopardize 45 ICU life-support beds.',
    operatorDecision: 'ACCEPTED',
    operatorNotes: 'Hospital power is priority tier 1 infrastructure.',
    result: 'Sandbag levee erected around generator shed within 25 minutes.',
    impactMetric: 'Hospital power integrity secured'
  }
];
