import type { PlanSnapshot, ReplanEvent } from './cityPlan';
import { apiRequest } from './apiClient';

export interface DispatchRecommendation {
  dispatch_id: string;
  warehouse_id: string;
  destination_zone: string;
  resource_id: string;
  resource_name: string;
  resource_category: 'RESCUE' | 'MEDICAL' | 'RELIEF';
  measurement_unit: string;
  allocated_quantity: number;
  route_node_sequence: string[];
  road_segments_used: string[];
  estimated_travel_time_min: number;
  distance_km: number;
  estimated_arrival_time: string;
  allocation_priority: number;
  solver_status: string;
  dispatch_explanation: string;
}

export interface DispatchOptimizationResponse {
  simulation_id?: string;
  simulation_step: number;
  state_version?: number;
  solver_name: string;
  solver_status: 'OPTIMAL' | 'FEASIBLE' | 'INFEASIBLE' | 'UNKNOWN' | 'NOT_SOLVED';
  objective_value: number | null;
  binding_constraints_explanation: string[];
  nh27_closed: boolean;
  unreachable_zones: string[];
  recommendations: DispatchRecommendation[];
  zone_summaries: Array<{
    zone_id: string;
    current_risk_priority: number;
    accessibility_status: string;
    initial_demand: Record<string, number>;
    allocated_resources: Record<string, number>;
    remaining_unmet_demand: Record<string, number>;
    demand_fulfillment_percent: number;
  }>;
  roads: Array<{
    road_id: string;
    road_name: string;
    start_node: string;
    end_node: string;
    zone_id: string;
    road_length_km: number;
    current_water_depth_cm: number;
    maximum_operational_water_depth_cm: number;
    accessibility_status: 'OPEN' | 'CAUTION' | 'INACCESSIBLE';
    disruption_status: string;
    current_travel_time_min: number | null;
  }>;
  inventory_snapshot: Record<string, Record<string, unknown>>;
  metrics: {
    total_dispatch_count: number;
    normalized_fulfillment_percent: number;
    priority_weighted_unmet_index: number;
    average_delivery_time_min: number;
    total_estimated_travel_time_min: number;
    unreachable_zones_count: number;
  };
}

interface PlanningInput {
  previous?: PlanSnapshot;
  simulation_id?: string;
  demand_multiplier?: number;
  road_depth_overrides_cm?: Record<string, number>;
  reserve_stock?: boolean;
}
function plan(payload: PlanningInput) {
  return apiRequest<PlanSnapshot & {replan_event: ReplanEvent | null; dispatch: DispatchOptimizationResponse; risk: import('./riskApi').RiskRankingResponse}>(
    '/cities/varuna/plan', {method:'POST', body:JSON.stringify(payload)}
  );
}

export const dispatchApi = {
  plan,
  optimize: (payload: PlanningInput) => plan(payload).then(result => result.dispatch),

  getResults: (simulation_id?: string) =>
    apiRequest<DispatchOptimizationResponse>(
      simulation_id ? `/dispatch/results?simulation_id=${encodeURIComponent(simulation_id)}` : '/dispatch/results'
    ),

  confirm: (
    simulation_id: string,
    dispatches: Array<{
      dispatch_id: string;
      warehouse_id: string;
      resource_id: string;
      quantity: number;
      from_reserved?: boolean;
    }>
  ) =>
    apiRequest<{ simulation_id: string; confirmed_dispatch_ids: string[]; inventory_snapshot: unknown }>(
      '/dispatch/confirm',
      {
        method: 'POST',
        body: JSON.stringify({ simulation_id, dispatches })
      }
    ),

  reset: (simulation_id?: string) =>
    apiRequest('/dispatch/reset', {
      method: 'POST',
      body: JSON.stringify({ simulation_id })
    })
};
