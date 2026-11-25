import { apiRequest } from './apiClient';

export interface ExperimentScenario {
  scenario_id: string;
  scenario_name: string;
  scenario_description: string;
  scenario_category: string;
  initial_conditions: Record<string, number>;
  environmental_parameters: Record<string, number>;
  infrastructure_conditions: Record<string, number>;
  population_conditions: Record<string, number>;
  resource_conditions: Record<string, number>;
  simulation_duration: number;
  simulation_step_interval: number;
  random_seed: number;
}

export interface ExperimentRunMetrics {
  experiment_run_id: string;
  scenario_id: string;
  scenario_name: string;
  scenario_category: string;
  random_seed: number;
  total_steps: number;
  peak_flood_depth_cm: number;
  mean_risk_score: number;
  max_risk_score: number;
  final_fulfillment_pct: number;
  final_unmet_index: number;
  final_avg_delivery_min: number;
  nh27_closed_steps: number;
  performance_ms: {
    mean_sim_step_ms: number;
    mean_risk_pred_ms: number;
    mean_opt_solve_ms: number;
  };
}

export const experimentApi = {
  getScenarios: () => apiRequest<ExperimentScenario[]>('/experiments/scenarios'),

  runExperiment: (payload: {
    scenario_id: string;
    rainfall_peak_mm_hr?: number;
    dam_release_cusecs?: number;
    initial_reservoir_pct?: number;
    drainage_blockage_pct?: number;
    random_seed?: number;
  }) =>
    apiRequest<ExperimentRunMetrics>('/experiments/run', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getRuns: () => apiRequest<ExperimentRunMetrics[]>('/experiments/runs'),

  getAnalytics: () => apiRequest<Record<string, unknown>>('/experiments/analytics')
};
