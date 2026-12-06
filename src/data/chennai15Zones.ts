/**
 * Chennai 15 GCC Zones (I–XV, Wards 1–200), Reservoirs, Rivers & Arterial Corridors
 * projected into a unified 3D Digital Twin coordinate system:
 *   X: West (-55) -> East (+50, Bay of Bengal coastline ~ +28..+42)
 *   Z: North (-70) -> South (+70)
 *   Y: Elevation (m scaled)
 */

export interface ChennaiGccZone3D {
  roman: string;
  zoneNo: number;
  name: string;
  wards: string;
  color: string;
  /** 2D polygon vertices in [x, z] world coordinates */
  polygon: Array<[number, number]>;
  center: [number, number];
  buildingDensity: number; // 1..3
  pilotZoneId?: string;
}

export interface ChennaiReservoir3D {
  id: string;
  name: string;
  lat: number;
  lon: number;
  pos: [number, number];
  radius: [number, number];
  capacityMcft: number;
}

export interface ChennaiCorridor3D {
  id: string;
  name: string;
  kind: 'ARTERIAL' | 'RIVER' | 'CANAL' | 'RAIL';
  points: Array<[number, number]>;
}

/**
 * Project real WGS84 (lat, lon) onto the Chennai 3D Twin plane:
 *   Central anchor: 13.0600° N, 80.2200° E -> (0, 0)
 *   1° lon ≈ 108 km, 1° lat ≈ 111 km; 1 world unit ≈ 0.55 km
 */
export function projectLatLonTo3D(lat: number, lon: number): [number, number] {
  const x = (lon - 80.215) * 195;
  const z = -(lat - 13.065) * 200;
  return [Number(x.toFixed(2)), Number(z.toFixed(2))];
}

export const CHENNAI_15_GCC_ZONES: ChennaiGccZone3D[] = [
  {
    roman: 'I',
    zoneNo: 1,
    name: 'Thiruvotriyur',
    wards: '1–14',
    color: '#A8556B',
    polygon: [[14, -56], [28, -56], [26, -38], [13, -38]],
    center: [20, -47],
    buildingDensity: 2,
  },
  {
    roman: 'II',
    zoneNo: 2,
    name: 'Manali',
    wards: '15–22',
    color: '#B87333',
    polygon: [[-4, -54], [14, -54], [13, -38], [-5, -39]],
    center: [4, -46],
    buildingDensity: 1,
  },
  {
    roman: 'III',
    zoneNo: 3,
    name: 'Madhavaram',
    wards: '23–33',
    color: '#65A30D',
    polygon: [[-18, -42], [11, -40], [10, -24], [-17, -26]],
    center: [-4, -33],
    buildingDensity: 2,
  },
  {
    roman: 'IV',
    zoneNo: 4,
    name: 'Tondiarpet',
    wards: '34–48',
    color: '#7E57C2',
    polygon: [[10, -38], [26, -38], [25, -24], [8, -24]],
    center: [17, -31],
    buildingDensity: 3,
  },
  {
    roman: 'V',
    zoneNo: 5,
    name: 'Royapuram',
    wards: '49–63',
    color: '#3B82F6',
    polygon: [[6, -24], [25, -24], [23, -6], [5, -8]],
    center: [15, -15],
    buildingDensity: 3,
  },
  {
    roman: 'VI',
    zoneNo: 6,
    name: 'Thiru-Vi-Ka Nagar',
    wards: '64–78',
    color: '#B45377',
    polygon: [[-12, -26], [8, -24], [6, -9], [-12, -10]],
    center: [-3, -17],
    buildingDensity: 3,
  },
  {
    roman: 'VII',
    zoneNo: 7,
    name: 'Ambattur',
    wards: '79–93',
    color: '#9E9D24',
    polygon: [[-34, -26], [-12, -26], [-12, -5], [-34, -5]],
    center: [-23, -15],
    buildingDensity: 2,
  },
  {
    roman: 'VIII',
    zoneNo: 8,
    name: 'Anna Nagar',
    wards: '94–108',
    color: '#0D9488',
    polygon: [[-12, -10], [6, -9], [8, 4], [-13, 3]],
    center: [-3, -3],
    buildingDensity: 3,
  },
  {
    roman: 'IX',
    zoneNo: 9,
    name: 'Teynampet',
    wards: '109–126',
    color: '#D97706',
    polygon: [[5, -8], [23, -6], [20, 12], [4, 10]],
    center: [13, 2],
    buildingDensity: 3,
    pilotZoneId: 'CHN-MYL',
  },
  {
    roman: 'X',
    zoneNo: 10,
    name: 'Kodambakkam',
    wards: '127–142',
    color: '#9333EA',
    polygon: [[-17, 2], [4, 2], [5, 16], [-16, 15]],
    center: [-6, 9],
    buildingDensity: 3,
    pilotZoneId: 'CHN-TNAG',
  },
  {
    roman: 'XI',
    zoneNo: 11,
    name: 'Valasaravakkam',
    wards: '143–155',
    color: '#4D7C0F',
    polygon: [[-36, 0], [-17, 2], [-16, 20], [-36, 18]],
    center: [-26, 10],
    buildingDensity: 2,
  },
  {
    roman: 'XII',
    zoneNo: 12,
    name: 'Alandur',
    wards: '156–167',
    color: '#2563EB',
    polygon: [[-18, 15], [2, 16], [1, 30], [-19, 28]],
    center: [-8, 22],
    buildingDensity: 2,
    pilotZoneId: 'CHN-GUIN',
  },
  {
    roman: 'XIII',
    zoneNo: 13,
    name: 'Adyar',
    wards: '168–180',
    color: '#65A30D',
    polygon: [[1, 12], [20, 12], [17, 32], [-1, 30]],
    center: [9, 21],
    buildingDensity: 3,
    pilotZoneId: 'CHN-ADY',
  },
  {
    roman: 'XIV',
    zoneNo: 14,
    name: 'Perungudi',
    wards: '181–191',
    color: '#CA8A04',
    polygon: [[-10, 30], [16, 32], [14, 46], [-10, 44]],
    center: [3, 38],
    buildingDensity: 2,
    pilotZoneId: 'CHN-VEL',
  },
  {
    roman: 'XV',
    zoneNo: 15,
    name: 'Sholinganallur',
    wards: '192–200',
    color: '#7E22CE',
    polygon: [[-6, 44], [14, 46], [11, 64], [-7, 62]],
    center: [3, 54],
    buildingDensity: 2,
  },
];

export const CHENNAI_RESERVOIRS_3D: ChennaiReservoir3D[] = [
  {
    id: 'RES_POONDI',
    name: 'Poondi Reservoir',
    lat: 13.19,
    lon: 79.96,
    pos: [-48, -50],
    radius: [7.5, 5.0],
    capacityMcft: 3231,
  },
  {
    id: 'RES_CHOLAVARAM',
    name: 'Cholavaram Reservoir',
    lat: 13.235,
    lon: 80.145,
    pos: [-12, -55],
    radius: [5.0, 3.5],
    capacityMcft: 1081,
  },
  {
    id: 'RES_REDHILLS',
    name: 'Red Hills (Puzhal) Reservoir',
    lat: 13.158,
    lon: 80.15,
    pos: [-36, -32],
    radius: [6.5, 4.5],
    capacityMcft: 3300,
  },
  {
    id: 'RES_CHEMBARAMBAKKAM',
    name: 'Chembarambakkam Reservoir',
    lat: 13.0115,
    lon: 80.06,
    pos: [-44, 6],
    radius: [7.0, 4.8],
    capacityMcft: 3645,
  },
  {
    id: 'WET_PALLIKARANAI',
    name: 'Pallikaranai Marsh',
    lat: 12.945,
    lon: 80.215,
    pos: [-8, 39],
    radius: [5.5, 4.2],
    capacityMcft: 0,
  },
];

export const CHENNAI_CORRIDORS_3D: ChennaiCorridor3D[] = [
  // Rivers & Canal
  {
    id: 'RIV_KOSASTHALAIYAR',
    name: 'Kosasthalaiyar River',
    kind: 'RIVER',
    points: [[-42, -48], [-22, -44], [-4, -40], [12, -38], [28, -42]],
  },
  {
    id: 'RIV_COOUM',
    name: 'Cooum River',
    kind: 'RIVER',
    points: [[-40, -10], [-20, -6], [-3, -2], [11, 0], [24, -4]],
  },
  {
    id: 'RIV_ADYAR',
    name: 'Adyar River',
    kind: 'RIVER',
    points: [[-40, 8], [-22, 11], [-8, 13], [3, 11], [12, 12], [20, 12]],
  },
  {
    id: 'CAN_BUCKINGHAM',
    name: 'Buckingham Canal',
    kind: 'CANAL',
    points: [[24, -54], [21, -30], [19, -8], [16, 14], [13, 38], [10, 62]],
  },
  // Major Arterials
  {
    id: 'ART_ORR',
    name: 'Outer Ring Road',
    kind: 'ARTERIAL',
    points: [[-38, -36], [-36, -12], [-34, 12], [-30, 34]],
  },
  {
    id: 'ART_GST',
    name: 'GST Road (NH-45)',
    kind: 'ARTERIAL',
    points: [[-28, 36], [-16, 22], [-4, 14], [6, 4]],
  },
  {
    id: 'ART_ANNA_SALAI',
    name: 'Anna Salai (Mount Road)',
    kind: 'ARTERIAL',
    points: [[-10, 14], [2, 6], [10, 0], [18, -8]],
  },
  {
    id: 'ART_OMR',
    name: 'OMR / Rajiv Gandhi Salai',
    kind: 'ARTERIAL',
    points: [[11, 14], [10, 32], [8, 48], [6, 64]],
  },
  {
    id: 'ART_ECR',
    name: 'East Coast Road (ECR)',
    kind: 'ARTERIAL',
    points: [[18, 14], [16, 34], [13, 50], [10, 64]],
  },
];
