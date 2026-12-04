export interface TwinLayerVisibility {
  terrain: boolean;
  water: boolean;
  zones: boolean;
  flood: boolean;
  primaryRoads: boolean;
  secondaryRoads: boolean;
  localRoads: boolean;
  intersections: boolean;
  roadAccessibility: boolean;
  routes: boolean;
  drainage: boolean;
  settlements: boolean;
  infrastructure: boolean;
  incidents: boolean;
  alarms: boolean;
  labels: boolean;
}

export type CameraPresetId = 'overview' | 'dam-z1' | 'urban-z4' | 'coastal-z5';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'District Overview',
    position: [0, 62, 74],
    target: [0, 2, 2]
  },
  {
    id: 'dam-z1',
    label: 'Dam & Reservoir (Z1)',
    position: [-22, 34, -8],
    target: [0, 11, -32]
  },
  {
    id: 'urban-z4',
    label: 'Urban Core (Z4)',
    position: [-16, 26, 30],
    target: [0, 3, 6]
  },
  {
    id: 'coastal-z5',
    label: 'Estuary & Coast (Z5)',
    position: [28, 24, 62],
    target: [14, 1, 32]
  }
];

export interface InspectedEntity {
  kind: 'SETTLEMENT' | 'FACILITY' | 'BRIDGE' | 'ZONE' | 'ROAD' | 'INCIDENT';
  id: string;
  name: string;
  zoneId: string;
  subZoneId?: string;
  status: string;
  elevationY?: number;
  details: Record<string, string | number>;
}
