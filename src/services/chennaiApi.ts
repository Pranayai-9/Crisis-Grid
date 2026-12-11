import type { PlanSnapshot, ReplanEvent } from './cityPlan';
import { apiRequest } from './apiClient';

export interface ChennaiZoneMeta {
  zone_id: string;
  name: string;
  gcc_zone: string;
  sample_wards: number[];
  lat: number;
  lon: number;
  elevation_m: number;
  zone_area_km2: number;
  total_population: number;
  population_density: number;
  vulnerability_index: number;
  vulnerable_population_pct: number;
  drainage_capacity_mm_hr: number;
  impervious_surface_pct: number;
  total_hospitals: number;
  total_shelter_capacity: number;
  flood_history_notes: string;
  data_vintage: string;
}

export interface ChennaiFacility {
  facility_id: string;
  name: string;
  facility_type: string;
  ownership: string;
  zone_id: string;
  lat: number;
  lon: number;
  location_verified: boolean;
  operational_state_type: string;
  total_beds?: number;
  available_beds?: number;
  capacity?: number;
  source: string;
}

export interface ChennaiDepot {
  depot_id: string;
  name: string;
  node_id: string;
  zone_id: string;
  lat: number;
  lon: number;
  dispatch_capacity: number;
  inventory_status: string;
  stock: Record<string, number>;
}

export interface ChennaiNode {
  node_id: string;
  lat: number;
  lon: number;
  label: string;
}

export interface ChennaiRoadEdge {
  road_id: string;
  road_name: string;
  start_node: string;
  end_node: string;
  zone_id: string;
  road_type: string;
  road_length_km: number;
  baseline_travel_time_min: number;
  max_operational_water_depth_cm: number;
  current_water_depth_cm: number;
  accessibility_status: 'OPEN' | 'CAUTION' | 'INACCESSIBLE';
  disruption_status: 'NORMAL' | 'WATERLOGGED' | 'CLOSED';
  current_travel_time_min: number | null;
  forced_closed?: boolean;
}

export interface ChennaiScenarioSummary {
  scenario_id: string;
  name: string;
  event_date: string;
  source_reference: string;
  description: string;
  rainfall_mm_24h: number;
  chembarambakkam_release_cusecs: number;
  adyar_river_stage_pct: number;
  default_closed_roads: string[];
}

export interface ChennaiZoneRiskResult {
  zone_id: string;
  zone_name: string;
  gcc_zone: string;
  sample_wards: number[];
  lat: number;
  lon: number;
  elevation_m: number;
  total_population: number;
  flood_depth_cm: number;
  population_exposure_pct: number;
  active_incidents: number;
  road_accessibility_pct: number;
  predicted_future_impact: number;
  current_risk_score: number;
  risk_classification: string;
  priority_rank: number;
  main_contributing_factors: Array<{
    feature: string;
    value: number;
    importance: number;
    direction?: string;
  }>;
  flood_history_notes: string;
}

export interface ChennaiRiskResponse {
  pilot_id: string;
  scenario_id: string;
  scenario_name: string;
  event_date: string;
  rainfall_mm_24h: number;
  chembarambakkam_release_cusecs: number;
  adyar_river_stage_pct: number;
  closed_roads: string[];
  model_version: string;
  evaluation_timestamp: string;
  inference_latency_ms: number;
  zones: ChennaiZoneRiskResult[];
  operational_note: string;
}

export interface ChennaiAllocationItem {
  depot_id: string;
  depot_name: string;
  zone_id: string;
  zone_name: string;
  resource_id: string;
  quantity: number;
  travel_time_min: number | null;
  baseline_dry_time_min: number | null;
  rerouted: boolean;
  node_path: string[];
  road_ids: string[];
}

export interface ChennaiRouteDetail {
  depot_id: string;
  depot_name: string;
  zone_id: string;
  accessible: boolean;
  travel_time_min: number | null;
  baseline_dry_time_min: number | null;
  delay_min: number | null;
  rerouted: boolean;
  node_path: string[];
  road_ids: string[];
}

export interface ChennaiDispatchResponse {
  pilot_id: string;
  scenario_id: string;
  scenario_name: string;
  solver_name: string;
  solver_status: string;
  solve_latency_ms: number;
  closed_roads: string[];
  unavailable_depots: string[];
  total_demand_units: number;
  total_unmet_units: number;
  demand_fulfillment_pct: number;
  allocations: ChennaiAllocationItem[];
  unmet_by_zone: Record<string, number>;
  zone_risk_rankings: ChennaiZoneRiskResult[];
  routes: ChennaiRouteDetail[];
  road_edges: ChennaiRoadEdge[];
  nodes: ChennaiNode[];
  binding_constraints_explanation: string[];
  inventory_disclaimer: string;
}

export interface ChennaiBenchmarkResponse {
  scenario_id: string;
  scenario_name: string;
  top2_critical_zones: string[];
  baseline: {
    method: string;
    total_unmet_units: number;
    top2_critical_unmet_units: number;
    demand_fulfillment_pct: number;
    mean_travel_time_min: number | null;
    blocked_dispatch_failures: number;
  };
  crisisgrid: {
    method: string;
    total_unmet_units: number;
    top2_critical_unmet_units: number;
    demand_fulfillment_pct: number;
    mean_travel_time_min: number | null;
    rerouted_corridors_count: number;
    solve_latency_ms: number;
  };
  varuna_vs_chennai_comparison: {
    varuna_environment: string;
    chennai_environment: string;
    shared_engines: string[];
    calibration_findings: string[];
  };
}

export interface ChennaiOverviewResponse {
  pilot_info: {
    pilot_id: string;
    city_name: string;
    state: string;
    country: string;
    pilot_corridor: string;
    native_crs: string;
    api_crs: string;
    bbox_wgs84: { min_lat: number; max_lat: number; min_lon: number; max_lon: number };
    environment_type: string;
    operational_disclaimer: string;
  };
  zones: ChennaiZoneMeta[];
  facilities: ChennaiFacility[];
  depots: ChennaiDepot[];
  nodes: ChennaiNode[];
  road_topology: Array<Record<string, unknown>>;
  database_schema: Array<{
    category_id: string;
    name: string;
    tables: string[];
    primary_source: string;
    pilot_status: string;
  }>;
  priority_datasets: Array<{
    priority: number;
    dataset_id: string;
    dataset_name: string;
    source_agency: string;
    original_source_url: string;
    license: string;
    geographic_coverage: string;
    coordinate_reference_system: string;
    observation_year: number;
    data_resolution: string;
    verification_status: string;
  }>;
  data_gap_disclosures: Array<{
    missing_data: string;
    operational_need: string;
    pilot_handling: string;
  }>;
}

export async function fetchChennaiOverview(): Promise<ChennaiOverviewResponse> {
  return apiRequest<ChennaiOverviewResponse>('/chennai/overview');
}

export async function fetchChennaiScenarios(): Promise<{ scenarios: ChennaiScenarioSummary[] }> {
  return apiRequest<{ scenarios: ChennaiScenarioSummary[] }>('/chennai/scenarios');
}

export async function evaluateChennaiRiskApi(params: {
  scenario_id: string;
  rainfall_scale: number;
  closed_roads?: string[];
}): Promise<ChennaiRiskResponse> {
  return apiRequest<ChennaiRiskResponse>('/chennai/risk/evaluate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function optimizeChennaiDispatchApi(params: {
  scenario_id: string;
  rainfall_scale: number;
  demand_multiplier: number;
  closed_roads?: string[];
  unavailable_depots?: string[];
}): Promise<ChennaiDispatchResponse> {
  return apiRequest<{dispatch:ChennaiDispatchResponse}>('/cities/chennai/plan', {
    method: 'POST',
    body: JSON.stringify(params),
  }).then(result => result.dispatch);
}

export function analyzeChennaiApi(params: Parameters<typeof optimizeChennaiDispatchApi>[0] & {previous?:PlanSnapshot}) {
  return apiRequest<PlanSnapshot & {replan_event:ReplanEvent | null; dispatch:ChennaiDispatchResponse; risk:ChennaiRiskResponse; benchmark:ChennaiBenchmarkResponse}>(
    '/cities/chennai/plan?benchmark=true', {method:'POST', body:JSON.stringify(params)}
  );
}

export async function runChennaiBenchmarkApi(params: {
  scenario_id: string;
  closed_roads?: string[];
}): Promise<ChennaiBenchmarkResponse> {
  return apiRequest<ChennaiBenchmarkResponse>('/chennai/evaluate/benchmark', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export interface ChennaiDatabaseSummary {
  database_path: string;
  table_counts: Record<string, number>;
  total_catalogued_sources: number;
  source_status_breakdown: Record<string, number>;
}

export interface ChennaiSourceRecord {
  dataset_id: string;
  section: string;
  category: string;
  name: string;
  source_agency: string;
  url: string;
  protocol: string;
  crs: string;
  importance: string;
  extraction_status: string;
  extracted_records: number;
  last_extracted_at: string | null;
}

export async function fetchChennaiDatabaseSummary(): Promise<ChennaiDatabaseSummary> {
  return apiRequest<ChennaiDatabaseSummary>('/chennai/database/summary');
}

export async function fetchChennaiDatabaseSources(): Promise<{
  total_sources: number;
  sources: ChennaiSourceRecord[];
}> {
  return apiRequest<{ total_sources: number; sources: ChennaiSourceRecord[] }>(
    '/chennai/database/sources'
  );
}

export interface ChennaiMapLayersResponse {
  gcc_wards: Array<{
    ward_no: string | number;
    zone_no: string | number;
    rings: number[][][];
  }>;
  gcc_bridges: Array<{ name: string; lon: number; lat: number }>;
  gcc_subways: Array<{ name: string; lon: number; lat: number }>;
  gcc_centrelines: number[][][];
  waterways: Array<{
    id: string;
    name: string;
    type: 'RIVER' | 'CANAL';
    coords: number[][];
  }>;
  reservoirs: Array<{
    id: string;
    name: string;
    basin: string;
    lat: number;
    lon: number;
    full_capacity_mcft: number;
    source: string;
  }>;
  telemetry_sensors: Array<{
    id: string;
    name: string;
    type: 'RAIN_GAUGE' | 'WATER_LEVEL' | 'PUMP_STATION';
    zone_id: string;
    lat: number;
    lon: number;
  }>;
}

export async function fetchChennaiMapLayers(): Promise<ChennaiMapLayersResponse> {
  return apiRequest<ChennaiMapLayersResponse>('/chennai/map/layers');
}
