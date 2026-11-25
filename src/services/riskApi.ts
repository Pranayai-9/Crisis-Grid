import { apiRequest } from './apiClient';

export interface ContributingFactor {
  feature: string;
  value: number;
  impact_contribution: number;
  direction: 'increases_risk' | 'mitigates_risk';
}

export interface ZoneRiskPrediction {
  zone_id: string;
  frontend_id: string;
  zone_name: string;
  current_risk_score: number;
  predicted_future_impact: number;
  risk_classification: 'Low' | 'Moderate' | 'High' | 'Very High' | 'Critical';
  priority_rank: number;
  score_change_from_prev: number;
  main_contributing_factors: ContributingFactor[];
  prediction_timestamp: string;
  forecast_horizon_minutes: number;
  model_version: string;
}

export interface RiskRankingResponse {
  simulation_id?: string;
  simulation_step: number;
  simulation_time_min: number;
  scenario_id: string;
  model_version: string;
  forecast_horizon_minutes: number;
  state_version?: number;
  zones: ZoneRiskPrediction[];
}

export const riskApi = {
  predict: (simulation_id?: string) =>
    apiRequest<RiskRankingResponse>('/risk/predict', {
      method: 'POST',
      body: JSON.stringify({ simulation_id })
    }),

  getRankings: (simulation_id?: string) =>
    apiRequest<RiskRankingResponse>(
      simulation_id ? `/risk/rankings?simulation_id=${encodeURIComponent(simulation_id)}` : '/risk/rankings'
    )
};
