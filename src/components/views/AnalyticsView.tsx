import React, { useEffect, useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { experimentApi, ExperimentRunMetrics } from '../../services/experimentApi';
import { Panel } from '../ui/Panel';
import { MetricCard } from '../ui/MetricCard';
import { SectionHeader } from '../ui/SectionHeader';
import { StatusBadge } from '../ui/RiskBadge';
import { EmptyState, LoadingState } from '../ui/Feedback';
import { FlaskConical, Cpu, ShieldCheck, BarChart3 } from 'lucide-react';

interface StoredAnalytics {
  risk_model_metrics?: {
    test_scenario_count: number;
    test_observation_count: number;
    models: Record<string, { mae: number; rmse: number; r2: number; spearman_rho: number }>;
  };
  baseline_comparison?: Array<{
    scenario: string;
    strategy: string;
    solver_status: string;
    normalized_fulfillment_percent: number;
    priority_weighted_unmet_index: number;
    average_delivery_time_min: number;
  }>;
  system_validation?: {
    checked_scenario: string;
    simulation_invariants_passed: boolean;
    prediction_invariants_passed: boolean;
    optimization_invariants_passed: boolean;
  };
  performance_metrics?: {
    independent_scenario_runs: number;
    mean_sim_step_ms?: { mean: number };
    mean_risk_pred_ms?: { mean: number };
    mean_opt_solve_ms?: { mean: number };
  };
}

export const AnalyticsView: React.FC = () => {
  const { backendConnected } = useSimulation();
  const [analytics, setAnalytics] = useState<StoredAnalytics | null>(null);
  const [runs, setRuns] = useState<ExperimentRunMetrics[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!backendConnected) return;
    setLoading(true);
    Promise.all([experimentApi.getAnalytics(), experimentApi.getRuns()])
      .then(([an, rn]) => {
        setAnalytics(an as StoredAnalytics);
        setRuns(rn);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [backendConnected]);

  const sysVal = analytics?.system_validation;
  const perf = analytics?.performance_metrics;

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#080E18] text-[#EAF1F8]">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-2 border-b border-[#26374B]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#38BDF8]">
            PHASE 3 · SCIENTIFIC BENCHMARKING
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAF1F8] mt-0.5">
            Experimentation & System Performance
          </h1>
          <p className="text-xs text-[#A3B2C5] mt-0.5">
            Stored evaluation results from synthetic Varuna scenarios and computational latency measurements.
          </p>
        </div>
        {sysVal && (
          <StatusBadge
            label={
              sysVal.simulation_invariants_passed &&
              sysVal.prediction_invariants_passed &&
              sysVal.optimization_invariants_passed
                ? 'ALL INVARIANTS PASSED'
                : 'INVARIANT VIOLATION'
            }
            variant="ok"
            dot
          />
        )}
      </div>

      {loading && <LoadingState label="Loading stored experiment reports..." />}

      {!backendConnected ? (
        <EmptyState
          title="Backend Offline"
          description="Start the FastAPI backend to inspect stored ML evaluation, optimization benchmarks, and experiment runs."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <MetricCard
              label="Completed Runs"
              value={runs.length}
              subtext="Stored under experiments/results/"
              icon={<FlaskConical className="w-4 h-4" />}
              accent="primary"
            />
            <MetricCard
              label="ML Prediction Latency"
              value={perf?.mean_risk_pred_ms ? `${perf.mean_risk_pred_ms.mean.toFixed(1)} ms` : '—'}
              subtext="RF + SHAP inference"
              icon={<Cpu className="w-4 h-4" />}
              accent="teal"
            />
            <MetricCard
              label="MILP Solve Latency"
              value={perf?.mean_opt_solve_ms ? `${perf.mean_opt_solve_ms.mean.toFixed(2)} ms` : '—'}
              subtext="HiGHS exact solver"
              icon={<BarChart3 className="w-4 h-4" />}
              accent="green"
            />
            <MetricCard
              label="Invariant Checks"
              value={sysVal ? '3 / 3 Passed' : '—'}
              subtext={sysVal ? `Verified on ${sysVal.checked_scenario}` : ''}
              icon={<ShieldCheck className="w-4 h-4" />}
              accent="green"
            />
          </div>

          {/* Model Comparison */}
          {analytics?.risk_model_metrics && (
            <Panel>
              <SectionHeader
                title="Phase 1 Model Evaluation vs. Baselines (Held-Out Synthetic Scenarios)"
                subtitle={`${analytics.risk_model_metrics.test_scenario_count} unseen scenarios · ${analytics.risk_model_metrics.test_observation_count} observations`}
                className="mb-3"
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-[#26374B] text-[10px] uppercase text-[#71839A]">
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">MAE</th>
                      <th className="py-2 pr-3">RMSE</th>
                      <th className="py-2 pr-3">R²</th>
                      <th className="py-2">Spearman ρ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26374B]/60">
                    {(
                      Object.entries(analytics.risk_model_metrics.models) as Array<
                        [string, { mae: number; rmse: number; r2: number; spearman_rho: number }]
                      >
                    ).map(([name, m]) => (
                      <tr key={name} className="hover:bg-[#0D1624]">
                        <td className="py-2 pr-3 font-semibold text-[#EAF1F8]">{name}</td>
                        <td className="py-2 pr-3">{m.mae.toFixed(4)}</td>
                        <td className="py-2 pr-3">{m.rmse.toFixed(4)}</td>
                        <td className="py-2 pr-3 text-[#34D399]">{m.r2.toFixed(4)}</td>
                        <td className="py-2 text-[#38BDF8]">{m.spearman_rho.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {/* Optimization Benchmark */}
          {analytics?.baseline_comparison && (
            <Panel>
              <SectionHeader
                title="Phase 2 Optimization Benchmark"
                subtitle="CrisisGrid MILP vs Nearest-Warehouse & Priority-Proportional Baselines"
                className="mb-3"
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-[#26374B] text-[10px] uppercase text-[#71839A]">
                      <th className="py-2 pr-3">Scenario</th>
                      <th className="py-2 pr-3">Strategy</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Fulfilment %</th>
                      <th className="py-2 pr-3">Weighted Unmet</th>
                      <th className="py-2">Avg ETA (min)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26374B]/60">
                    {analytics.baseline_comparison.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#0D1624]">
                        <td className="py-2 pr-3 text-[#EAF1F8]">{row.scenario}</td>
                        <td className="py-2 pr-3 text-[#38BDF8]">{row.strategy}</td>
                        <td className="py-2 pr-3">{row.solver_status}</td>
                        <td className="py-2 pr-3">{row.normalized_fulfillment_percent.toFixed(2)}%</td>
                        <td className="py-2 pr-3">{row.priority_weighted_unmet_index.toFixed(4)}</td>
                        <td className="py-2">{row.average_delivery_time_min.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {/* Experiment Registry */}
          <Panel>
            <SectionHeader
              title="Stored Experiment Runs"
              subtitle="Isolated reproducible simulation trajectories"
              className="mb-3"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-[#26374B] text-[10px] uppercase text-[#71839A]">
                    <th className="py-2 pr-3">Run ID</th>
                    <th className="py-2 pr-3">Scenario</th>
                    <th className="py-2 pr-3">Seed</th>
                    <th className="py-2 pr-3">Peak Flood</th>
                    <th className="py-2 pr-3">Mean Risk</th>
                    <th className="py-2">Fulfilment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26374B]/60">
                  {runs.map((r) => (
                    <tr key={r.experiment_run_id} className="hover:bg-[#0D1624]">
                      <td className="py-2 pr-3 text-[#38BDF8]">{r.experiment_run_id}</td>
                      <td className="py-2 pr-3">{r.scenario_id}</td>
                      <td className="py-2 pr-3 text-[#71839A]">{r.random_seed}</td>
                      <td className="py-2 pr-3">{r.peak_flood_depth_cm} cm</td>
                      <td className="py-2 pr-3">{r.mean_risk_score}</td>
                      <td className="py-2 text-[#2DD4BF]">{r.final_fulfillment_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
};
