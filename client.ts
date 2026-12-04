const API_BASE_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || 'http://localhost:8000';

export interface ApiZone {
  zone_id: string;
  name: string;
  population: number;
  elevation_m: number;
  area_sq_km: number;
  vulnerability_index: number;
  drainage_capacity: number;
  dominant_hazard: string;
  key_sensor_id: string;
  centroid_lat: number;
  centroid_lon: number;
  is_urban: number;
}

export interface ApiIncident {
  incident_id: string;
  zone: string;
  type: string;
  severity: number;
  people_affected: number;
  timestamp: string;
  confidence: number;
  status: string;
  locality_id: string;
  locality_name: string;
  node_id: string;
  lat: number;
  lon: number;
  source: string;
  description: string;
  flood_depth_cm: number | null;
  duplicate_of: string | null;
  resolved_timestamp: string | null;
  assigned_resource_id: string | null;
  blocked_road_id: string | null;
}

export interface ApiResource {
  resource_id: string;
  type: string;
  capability: string;
  location: string;
  capacity: number;
  availability: string;
  status: string;
  capacity_unit: string;
  home_base_id: string;
  zone_id: string;
  lat: number;
  lon: number;
  crew_size: number;
  speed_kmph: number;
  flood_capable: number;
  fuel_pct: number;
  response_ready_min: number;
}

export interface ApiHospital {
  hospital_id: string;
  name: string;
  zone_id: string;
  node_id: string;
  lat: number;
  lon: number;
  hospital_type: string;
  total_beds: number;
  icu_beds: number;
  ventilators: number;
  baseline_occupancy: number;
  doctors: number;
  nurses: number;
  blood_units_stock: number;
  oxygen_capacity_l: number;
  generator_backup_hours: number;
  helipad: number;
  trauma_level: number;
  elevation_m: number;
  flood_vulnerability: number;
  status: string;
}

export interface ApiShelter {
  shelter_id: string;
  name: string;
  zone_id: string;
  node_id: string;
  lat: number;
  lon: number;
  shelter_type: string;
  capacity_persons: number;
  current_occupancy: number;
  elevation_m: number;
  flood_safe: number;
  has_medical_room: number;
  has_kitchen: number;
  water_storage_l: number;
  toilets: number;
  power_backup: number;
  accessible_by_vehicle: number;
  status: string;
}

export interface ApiRoad {
  road_id: string;
  from: string;
  to: string;
  distance: number;
  travel_time: number;
  flood_threshold: number;
  status: string;
  road_name: string;
  road_class: string;
  corridor: string;
  zone_id: string;
  lanes: number;
  surface: string;
  speed_limit_kmph: number;
  is_bridge: number;
  bridge_id: string | null;
  is_causeway: number;
  flood_threshold_unit: string;
  linked_sensor_id: string | null;
  bidirectional: number;
  criticality: number;
  evacuation_route: number;
}

export interface ApiTableResponse<T> {
  data: T[];
  total?: number;
  limit?: number;
  offset?: number;
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);

  if (!response.ok) {
    throw new Error(
      `CrisisGrid API request failed: ${response.status} ${response.statusText}`
    );
  }

  return response.json() as Promise<T>;
}

export function fetchTable<T>(
  table: string,
  limit = 10000,
  offset = 0
): Promise<T[]> {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });

  return request<T[]>(`/api/${table}?${params.toString()}`).then(
    (result) => {
      // Supports either a raw array or a wrapped API response.
      if (Array.isArray(result)) {
        return result;
      }

      const wrapped = result as unknown as ApiTableResponse<T>;
      return Array.isArray(wrapped.data) ? wrapped.data : [];
    }
  );
}

export const crisisGridApi = {
  getZones: () => fetchTable<ApiZone>('zones'),
  getIncidents: () => fetchTable<ApiIncident>('incidents'),
  getResources: () => fetchTable<ApiResource>('resources'),
  getHospitals: () => fetchTable<ApiHospital>('hospitals'),
  getShelters: () => fetchTable<ApiShelter>('shelters'),
  getRoads: () => fetchTable<ApiRoad>('roads'),
};