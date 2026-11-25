import { apiRequest } from './apiClient';

export interface BackendZoneHydrology {
  rainfall_intensity_mm_hr: number;
  accumulated_rainfall_mm: number;
  flood_depth_cm: number;
  flood_depth_change_cm: number;
  river_water_level_m: number;
  reservoir_level_pct: number;
  reservoir_release_cusecs: number;
  soil_saturation_pct: number;
  drainage_blockage_pct: number;
  surface_runoff_rate_mm_hr: number;
  rainfall_growth_rate_pct: number;
}

export interface BackendZonePopulation {
  total_population: number;
  population_density_km2: number;
  population_exposure_pct: number;
  vulnerable_population_pct: number;
  estimated_evacuation_demand: number;
  incident_growth_rate_pct: number;
}

export interface BackendZoneInfrastructure {
  hospital_capacity_remaining_pct: number;
  shelter_capacity_remaining_pct: number;
  road_accessibility_pct: number;
  blocked_road_count: number;
  affected_critical_facilities: number;
  emergency_response_capacity_stress_pct: number;
}

export interface BackendZoneState {
  zone_id: string;
  frontend_id: string;
  zone_name: string;
  simulation_step: number;
  simulation_time_min: number;
  hydrological_state: BackendZoneHydrology;
  environmental_state: Record<string, number>;
  population_state: BackendZonePopulation;
  infrastructure_state: BackendZoneInfrastructure;
}

export interface BackendSimulationState {
  simulation_id: string;
  scenario_id: string;
  simulation_step: number;
  simulation_time_min: number;
  simulation_status: string;
  state_version: number;
  zones: BackendZoneState[];
  road_depth_overrides_cm: Record<string, number>;
}

export interface SimulationStartPayload {
  scenario_id: string;
  rainfall_peak_mm_hr?: number;
  dam_release_cusecs?: number;
  initial_reservoir_pct?: number;
  drainage_blockage_pct?: number;
  initial_soil_saturation_pct?: number;
  inventory_scale_factor?: number;
  random_seed?: number;
}

export const simulationApi = {
  start: (payload: SimulationStartPayload) =>
    apiRequest<BackendSimulationState>('/simulation/start', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  step: (simulation_id: string, steps = 1, road_depth_overrides_cm?: Record<string, number>) =>
    apiRequest<BackendSimulationState>('/simulation/step', {
      method: 'POST',
      body: JSON.stringify({ simulation_id, steps, road_depth_overrides_cm })
    }),

  pause: (simulation_id: string) =>
    apiRequest<BackendSimulationState>('/simulation/pause', {
      method: 'POST',
      body: JSON.stringify({ simulation_id })
    }),

  resume: (simulation_id: string) =>
    apiRequest<BackendSimulationState>('/simulation/resume', {
      method: 'POST',
      body: JSON.stringify({ simulation_id })
    }),

  reset: (simulation_id: string) =>
    apiRequest<BackendSimulationState>('/simulation/reset', {
      method: 'POST',
      body: JSON.stringify({ simulation_id })
    }),

  getState: (simulation_id?: string) =>
    apiRequest<BackendSimulationState>(
      simulation_id ? `/simulation/state?simulation_id=${encodeURIComponent(simulation_id)}` : '/simulation/state'
    )
};
