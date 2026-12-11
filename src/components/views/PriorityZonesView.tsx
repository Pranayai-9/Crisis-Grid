import React, { useEffect, useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { experimentApi } from '../../services/experimentApi';
import { Panel } from '../ui/Panel';
import { MetricCard } from '../ui/MetricCard';
import { SectionHeader } from '../ui/SectionHeader';
import { RiskBadge, StatusBadge } from '../ui/RiskBadge';
import { ProgressBar, EmptyState } from '../ui/Feedback';
import { BrainCircuit, Layers, Clock, ShieldAlert, TrendingUp } from 'lucide-react';

interface RiskMetricsReport {
  test_scenario_count?: number;
  test_observation_count?: number;
  models?: {
    crisisgrid_ml?: {
      mae: number;
      rmse: number;
      r2: number;
      spearman_rho: number;
      top_2_critical_recall: number;
    };
  };
}

export const PriorityZonesView: React.FC = () => {
  const {
    zones,
    selectedZone,
    selectZone,
    backendConnected,
    backendHealth,
    backendRisk,
    backendState
  } = useSimulation();

  const [evalMetrics, setEvalMetrics] = useState<RiskMetricsReport | null>(null);

  useEffect(() => {
    if (!backendConnected) return;
    experimentApi
      .getAnalytics()
      .then((res) => {
        if (res?.risk_model_metrics) {
          setEvalMetrics(res.risk_model_metrics as RiskMetricsReport);
        }
      })
      .catch(() => {});
  }, [backendConnected]);

  const canonicalZones = [...zones.slice(0, 5)].sort(
    (a, b) => a.priorityRank - b.priorityRank
  );
  const riskMap = new Map((backendRisk?.zones ?? []).map((z) => [z.frontend_id, z]));
  const stateMap = new Map((backendState?.zones ?? []).map((z) => [z.frontend_id, z]));

  const selectedRisk = riskMap.get(selectedZone.id);
  const selectedSim = stateMap.get(selectedZone.id);
  const mlTest = evalMetrics?.models?.crisisgrid_ml;

  if (!backendRisk || !backendState) return <EmptyState title="Awaiting district risk forecast" description="Start a Varuna session in Overview to load the five-zone ranking." />;

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#080E18] text-[#EAF1F8]">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-2 border-b border-[#26374B]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#38BDF8]">
            PHASE 1 · PREDICTIVE RISK ENGINE
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAF1F8] mt-0.5">
            Predictive Risk Intelligence
          </h1>
          <p className="text-xs text-[#A3B2C5] mt-0.5">
            Zone-level 30-minute future impact prediction and forecast-based prioritization (Z1–Z5).
          </p>
        </div>
        <StatusBadge
          label={backendHealth?.model_available ? 'RandomForestRegressor · Active' : 'Fallback Mode'}
          variant={backendHealth?.model_available ? 'ok' : 'warn'}
          dot
        />
      </div>

      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricCard
          label="Model Algorithm"
          value="RF composite impact"
          subtext={`Version ${backendRisk?.model_version ?? '1.0.0'}`}
          icon={<BrainCircuit className="w-4 h-4" />}
          accent="primary"
        />
        <MetricCard
          label="Forecast Horizon"
          value={`${backendRisk?.forecast_horizon_minutes ?? 30} min`}
          subtext="Simulated future impact"
          icon={<Clock className="w-4 h-4" />}
          accent="teal"
        />
        <MetricCard
          label="Zones Evaluated"
          value={canonicalZones.length}
          subtext="Canonical Z1–Z5"
          icon={<Layers className="w-4 h-4" />}
          accent="neutral"
        />
        <MetricCard
          label="Top Priority Zone"
          value={canonicalZones[0]?.code ?? 'Z4'}
          subtext={`Score ${canonicalZones[0]?.priorityScore ?? 0}/100`}
          icon={<ShieldAlert className="w-4 h-4" />}
          accent="red"
        />
        <MetricCard
          label="Held-out Test R²"
          value={mlTest ? mlTest.r2.toFixed(4) : '—'}
          subtext={mlTest ? `MAE ${mlTest.mae.toFixed(2)} · RMSE ${mlTest.rmse.toFixed(2)}` : 'Connect backend'}
          icon={<TrendingUp className="w-4 h-4" />}
          accent="green"
        />
      </div>

      {/* Main Content: Ranking Table + Selected Zone Analysis */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Panel className="xl:col-span-7">
          <SectionHeader
            title="Five-Zone Risk Ranking Table"
            subtitle="Click any zone row to inspect SHAP contributing factors and hydrological state"
            className="mb-3"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#26374B] text-[10px] font-mono uppercase text-[#71839A]">
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 pr-3">Zone</th>
                  <th className="py-2 pr-3">Flood Depth</th>
                  <th className="py-2 pr-3">Pred Impact (T+30m)</th>
                  <th className="py-2 pr-3">Risk score</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2">Δ Prev</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26374B]/60">
                {canonicalZones.map((z) => {
                  const rk = riskMap.get(z.id);
                  const isSel = z.id === selectedZone.id;
                  const delta = rk?.score_change_from_prev ?? 0;
                  return (
                    <tr
                      key={z.id}
                      onClick={() => selectZone(z.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-[#162437]' : 'hover:bg-[#0D1624]'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#38BDF8]">
                        #{z.priorityRank}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#EAF1F8]">
                          {z.code} · {z.name.split('(')[0].trim()}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#A3B2C5]">
                        {z.waterLevelMeters.toFixed(2)} m
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#EAF1F8]">
                        {rk ? rk.predicted_future_impact.toFixed(1) : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#EAF1F8]">
                        {z.priorityScore}
                      </td>
                      <td className="py-2.5 pr-3">
                        <RiskBadge level={rk?.risk_classification ?? z.severity} />
                      </td>
                      <td
                        className={`py-2.5 font-mono ${
                          delta > 0
                            ? 'text-[#F43F5E]'
                            : delta < 0
                              ? 'text-[#34D399]'
                              : 'text-[#71839A]'
                        }`}
                      >
                        {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Selected Zone Analysis & Contributing Factors */}
        <Panel className="xl:col-span-5 space-y-4">
          <SectionHeader
            title={`Selected Zone: ${selectedZone.code}`}
            subtitle={selectedZone.name}
            badge={<RiskBadge level={selectedRisk?.risk_classification ?? selectedZone.severity} />}
          />

          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] text-[#71839A]">HYBRID RISK SCORE</div>
              <div className="text-xl font-bold text-[#EAF1F8] mt-0.5">
                {selectedZone.priorityScore}/100
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] text-[#71839A]">PREDICTED T+30M IMPACT</div>
              <div className="text-xl font-bold text-[#38BDF8] mt-0.5">
                {selectedRisk ? selectedRisk.predicted_future_impact.toFixed(1) : '—'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] text-[#71839A]">FLOOD DEPTH</div>
              <div className="text-sm font-semibold text-[#EAF1F8] mt-0.5">
                {selectedSim
                  ? `${selectedSim.hydrological_state.flood_depth_cm.toFixed(1)} cm`
                  : `${(selectedZone.waterLevelMeters * 100).toFixed(0)} cm`}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] text-[#71839A]">ROAD ACCESSIBILITY</div>
              <div className="text-sm font-semibold text-[#EAF1F8] mt-0.5">
                {selectedZone.roadAccessibilityPercent}%
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#EAF1F8] mb-2">
              SHAP Contributing Factors (Predictive Association)
            </div>
            {selectedRisk?.main_contributing_factors?.length ? (
              <div className="space-y-2">
                {selectedRisk.main_contributing_factors.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-lg bg-[#0D1624] border border-[#26374B] text-xs"
                  >
                    <div className="flex justify-between font-mono">
                      <span className="text-[#EAF1F8]">{f.feature}</span>
                      <span
                        className={
                          f.direction === 'increases_risk' ? 'text-[#F43F5E]' : 'text-[#34D399]'
                        }
                      >
                        {f.impact_contribution >= 0 ? '+' : ''}
                        {f.impact_contribution.toFixed(3)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#71839A] font-mono mt-0.5">
                      Observed value: {f.value}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="SHAP Factors Unavailable"
                description="Connect to the Python backend to inspect per-zone SHAP TreeExplainer contributions."
              />
            )}
            <p className="text-[11px] text-[#71839A] mt-2">
              Note: Feature contributions indicate predictive association within synthetic Varuna
              trajectories, not real-world physical causation.
            </p>
          </div>
        </Panel>
      </div>

      {/* Model Evaluation Summary on Held-out Synthetic Scenarios */}
      <Panel>
        <SectionHeader
          title="Held-Out Simulation Evaluation Summary"
          subtitle="Metrics computed on unseen synthetic test scenarios (not real-world observations)"
          className="mb-3"
        />
        {mlTest ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] font-mono text-[#71839A]">MAE</div>
              <div className="text-lg font-mono font-bold text-[#EAF1F8] mt-1">
                {mlTest.mae.toFixed(4)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] font-mono text-[#71839A]">RMSE</div>
              <div className="text-lg font-mono font-bold text-[#EAF1F8] mt-1">
                {mlTest.rmse.toFixed(4)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] font-mono text-[#71839A]">R² SCORE</div>
              <div className="text-lg font-mono font-bold text-[#34D399] mt-1">
                {mlTest.r2.toFixed(4)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] font-mono text-[#71839A]">SPEARMAN ρ</div>
              <div className="text-lg font-mono font-bold text-[#38BDF8] mt-1">
                {mlTest.spearman_rho.toFixed(4)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0D1624] border border-[#26374B]">
              <div className="text-[10px] font-mono text-[#71839A]">TOP-2 RECALL</div>
              <div className="text-lg font-mono font-bold text-[#2DD4BF] mt-1">
                {(mlTest.top_2_critical_recall * 100).toFixed(1)}%
              </div>
            </div>
          </div>
        ) : (
          <ProgressBar value={0} />
        )}
      </Panel>
    </div>
  );
};
