import React, { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { DisasterMap } from '../map/DisasterMap';
import { VarunaDigitalTwin } from '../twin/VarunaDigitalTwin';
import { Panel } from '../ui/Panel';
import { MetricCard } from '../ui/MetricCard';
import { SectionHeader } from '../ui/SectionHeader';
import { RiskBadge, StatusBadge } from '../ui/RiskBadge';
import { ProgressBar, EmptyState, ErrorBanner } from '../ui/Feedback';
import {
  AlertOctagon,
  Users,
  ShieldAlert,
  Truck,
  Navigation,
  ArrowRight,
  Clock,
  Activity
} from 'lucide-react';

export const OverviewView: React.FC = () => {
  const {
    zones,
    selectedZone,
    selectZone,
    kpis,
    nh27Blocked,
    backendConnected,
    backendState,
    backendRisk,
    backendDispatch,
    backendError,
    startBackendScenario,
    stepBackendSimulation,
    setActiveTab,
    decisionLog,
    lastUpdated
  } = useSimulation();

  const canonicalZones = zones.slice(0, 5);
  const sortedZones = [...canonicalZones].sort((a, b) => a.priorityRank - b.priorityRank);
  const topZone = sortedZones[0] || selectedZone;

  const totalExposed = canonicalZones.reduce((acc, z) => acc + z.populationExposed, 0);
  const criticalCount = canonicalZones.filter((z) => z.severity === 'CRITICAL').length;
  const meanRoadAccess = Math.round(
    canonicalZones.reduce((acc, z) => acc + z.roadAccessibilityPercent, 0) /
      Math.max(1, canonicalZones.length)
  );

  const topDispatch = backendDispatch?.recommendations?.[0] || null;
  const riskByZoneId = new Map(
    (backendRisk?.zones ?? []).map((z) => [z.frontend_id, z])
  );

  const simStep = backendState?.simulation_step ?? 0;
  const simMin = backendState?.simulation_time_min ?? 0;
  const [mapMode, setMapMode] = useState<'3D' | '2D'>('3D');

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#080E18] text-[#EAF1F8]">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-2 border-b border-[#26374B]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#F59E0B]">
            VARUNA DISTRICT · 5 CANONICAL ZONES (Z1–Z5)
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAF1F8] mt-0.5">
            Operational Command Centre
          </h1>
          <p className="text-xs text-[#A3B2C5] mt-0.5">
            Integrated disaster monitoring, predictive risk intelligence and emergency resource coordination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <select
            aria-label="Select Varuna Scenario"
            onChange={(e) => startBackendScenario({ scenario_id: e.target.value })}
            defaultValue="E3"
            className="px-3 py-1.5 rounded-lg bg-[#111D2C] border border-[#26374B] text-[#EAF1F8] cursor-pointer"
          >
            <option value="E1">E1 — Flash Flood</option>
            <option value="E2">E2 — Reservoir-Induced Flood</option>
            <option value="E3">E3 — Compound Urban Flood</option>
            <option value="E4">E4 — Road Network Failure (NH-27)</option>
            <option value="E5">E5 — Hospital Disruption</option>
            <option value="E6">E6 — Resource Shortage</option>
            <option value="E7">E7 — Urban Drainage Failure</option>
            <option value="E8">E8 — High Population Exposure</option>
          </select>
          <StatusBadge label={`STEP ${simStep} · T+${simMin}m`} variant="info" />
          <span className="text-[#71839A] text-[11px] hidden sm:inline">
            Sync: {lastUpdated}
          </span>
        </div>
      </div>

      {backendError && (
        <ErrorBanner
          title="Backend Synchronization Warning"
          message={backendError}
          onRetry={() => backendState ? stepBackendSimulation(0) : startBackendScenario({scenario_id:'E3'})}
        />
      )}

      {/* Top 5-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricCard
          label="Active Incidents"
          value={kpis.activeIncidents}
          subtext="Simulated district distress calls"
          icon={<AlertOctagon className="w-4 h-4" />}
          accent="amber"
        />
        <MetricCard
          label="Affected Population"
          value={totalExposed.toLocaleString()}
          subtext="Estimated across Z1–Z5"
          icon={<Users className="w-4 h-4" />}
          accent="orange"
        />
        <MetricCard
          label="Critical Zones"
          value={`${criticalCount} / ${canonicalZones.length}`}
          subtext={topZone ? `Highest: ${topZone.code} (${topZone.priorityScore})` : 'Evaluating'}
          icon={<ShieldAlert className="w-4 h-4" />}
          accent="red"
        />
        <MetricCard
          label="Resources Deployed"
          value={`${kpis.resourcesDeployedCount} / ${kpis.totalResourcesCount}`}
          subtext={`${Math.round((kpis.resourcesDeployedCount / Math.max(1, kpis.totalResourcesCount)) * 100)}% fleet committed`}
          icon={<Truck className="w-4 h-4" />}
          accent="primary"
        />
        <MetricCard
          label="Network Accessibility"
          value={`${meanRoadAccess}%`}
          subtext={nh27Blocked ? 'NH-27 CLOSED · Ring Road active' : `${kpis.roadsBlockedCount} blocked corridors`}
          icon={<Navigation className="w-4 h-4" />}
          accent={nh27Blocked ? 'red' : 'teal'}
        />
      </div>

      {/* Main 8:4 Command Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left 8 Cols: 3D Digital Twin / 2D Geospatial Intelligence Map */}
        <div className="xl:col-span-8 min-h-[540px] flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#71839A]">
              Varuna Spatial Twin &amp; Operational Map
            </span>
            <div className="inline-flex rounded-lg bg-[#171A21] border border-[#2A2F3A] p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setMapMode('3D')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  mapMode === '3D'
                    ? 'bg-amber-500/20 text-amber-300 font-semibold'
                    : 'text-[#A1A8B3] hover:text-white'
                }`}
              >
                3D Digital Twin
              </button>
              <button
                type="button"
                onClick={() => setMapMode('2D')}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  mapMode === '2D'
                    ? 'bg-amber-500/20 text-amber-300 font-semibold'
                    : 'text-[#A1A8B3] hover:text-white'
                }`}
              >
                2D GIS Map
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-[500px]">
            {mapMode === '3D' ? <VarunaDigitalTwin /> : <DisasterMap />}
          </div>
        </div>

        {/* Right 4 Cols: Decision Intelligence Summary */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          {/* Section 1: Current District Alert */}
          <Panel elevated className="border-l-4 border-l-[#F43F5E]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#F43F5E] font-semibold">
                Current District Alert
              </span>
              <RiskBadge level={topZone.severity} />
            </div>
            <div className="text-base font-semibold text-[#EAF1F8] mt-1">
              {topZone.code} · {topZone.name}
            </div>
            <ul className="mt-2 space-y-1 text-xs text-[#A3B2C5] list-disc pl-4">
              {topZone.reasoning.slice(0, 3).map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </Panel>

          {/* Section 2: Top Priority Zones Ledger */}
          <Panel>
            <SectionHeader
              title="Priority Zones (Z1–Z5)"
              subtitle={backendConnected ? 'ML T+30m impact rank' : 'Static scenario preview · decision service offline'}
              className="mb-3"
            />
            <div className="space-y-1.5" role="listbox" aria-label="Priority zones">
              {sortedZones.map((z) => {
                const isSel = z.id === selectedZone.id;
                const rk = riskByZoneId.get(z.id);
                const barColor =
                  z.severity === 'CRITICAL'
                    ? 'bg-[#F43F5E]'
                    : z.severity === 'HIGH'
                      ? 'bg-[#FB923C]'
                      : z.severity === 'MODERATE'
                        ? 'bg-[#FBBF24]'
                        : 'bg-[#2DD4BF]';
                return (
                  <button
                    key={z.id}
                    role="option"
                    aria-selected={isSel}
                    onClick={() => selectZone(z.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-[#162437] border-[#38BDF8]/50'
                        : 'bg-[#0D1624]/60 border-transparent hover:border-[#26374B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-sm font-bold text-[#71839A] w-5">
                          #{z.priorityRank}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#EAF1F8] truncate">
                            {z.code} · {z.name.split('(')[0].trim()}
                          </div>
                          <div className="text-[11px] font-mono text-[#71839A]">
                            {z.waterLevelMeters.toFixed(1)}m flood ·{' '}
                            {rk ? `Pred ${rk.predicted_future_impact.toFixed(1)}` : z.severity}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-lg font-bold text-[#EAF1F8]">
                          {z.priorityScore}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1.5">
                      <ProgressBar value={z.priorityScore} colorClass={barColor} />
                    </div>
                  </button>
                );
              })}
            </div>
          </Panel>

          {/* Section 3: System Recommendation (Strict backend-driven) */}
          <Panel>
            <SectionHeader
              title="System Recommendation"
              badge={
                backendDispatch ? (
                  <StatusBadge label={backendDispatch.solver_status} variant="ok" />
                ) : undefined
              }
              className="mb-2"
            />
            {topDispatch ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[#0D1624] border border-[#26374B]">
                  <div className="font-mono text-[11px] text-[#38BDF8]">
                    {topDispatch.dispatch_id} · {topDispatch.warehouse_id} →{' '}
                    {topDispatch.destination_zone}
                  </div>
                  <div className="text-sm font-semibold text-[#EAF1F8] mt-1">
                    Dispatch {topDispatch.allocated_quantity} {topDispatch.measurement_unit} of{' '}
                    {topDispatch.resource_name}
                  </div>
                  <div className="text-[#A3B2C5] mt-1">
                    Route: {topDispatch.road_segments_used.join(' → ')} · ETA{' '}
                    <span className="font-mono text-[#2DD4BF]">
                      {topDispatch.estimated_travel_time_min.toFixed(1)} min
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#71839A]">{topDispatch.dispatch_explanation}</p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab('allocation')}
                    className="flex-1 px-3 py-1.5 rounded-md bg-[#38BDF8] text-[#080E18] font-semibold text-xs hover:opacity-90 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>View Dispatch Plan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setActiveTab('priority')}
                    className="px-3 py-1.5 rounded-md bg-[#162437] border border-[#26374B] text-[#EAF1F8] hover:border-[#38BDF8] text-xs cursor-pointer"
                  >
                    View Explanation
                  </button>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No Backend Recommendation Yet"
                description="Start or step the backend simulation to generate MILP-optimized dispatch recommendations."
              />
            )}
          </Panel>
        </div>
      </div>

      {/* Lower Analytics Section: 3 Balanced Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel 1: Risk Trajectory */}
        <Panel>
          <SectionHeader
            title="Zone Risk Comparison (T+30m)"
            subtitle="Priority from the predicted composite impact"
            className="mb-3"
          />
          <div className="space-y-2.5">
            {sortedZones.map((z) => {
              const rk = riskByZoneId.get(z.id);
              return (
                <div key={z.id} className="space-y-1 text-xs">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#EAF1F8]">
                      {z.code} · {z.name.split(' ')[0]}
                    </span>
                    <span className="text-[#A3B2C5]">
                      Impact 
                      {rk ? rk.predicted_future_impact.toFixed(1) : '—'}
                    </span>
                  </div>
                  <ProgressBar
                    value={z.priorityScore}
                    colorClass={z.severity === 'CRITICAL' ? 'bg-[#F43F5E]' : 'bg-[#38BDF8]'}
                  />
                </div>
              );
            })}
          </div>
        </Panel>

        {/* Panel 2: Resource Fulfilment */}
        <Panel>
          <SectionHeader
            title="Zone Demand Fulfilment"
            subtitle="MILP optimizer coverage across Z1–Z5"
            className="mb-3"
          />
          {backendDispatch ? (
            <div className="space-y-2.5">
              {backendDispatch.zone_summaries.map((zs) => (
                <div key={zs.zone_id} className="space-y-1 text-xs">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#EAF1F8]">
                      {zs.zone_id} ({zs.accessibility_status})
                    </span>
                    <span className="text-[#2DD4BF]">
                      {zs.demand_fulfillment_percent.toFixed(1)}%
                    </span>
                  </div>
                  <ProgressBar
                    value={zs.demand_fulfillment_percent}
                    colorClass={
                      zs.accessibility_status === 'UNREACHABLE'
                        ? 'bg-[#F43F5E]'
                        : 'bg-[#2DD4BF]'
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Awaiting Optimizer Output"
              description="Fulfilment bars populate once the MILP solver completes."
            />
          )}
        </Panel>

        {/* Panel 3: Event Timeline */}
        <Panel>
          <SectionHeader
            title="Operational Event Timeline"
            subtitle="Recent simulated triggers & decisions"
            className="mb-3"
          />
          <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
            {decisionLog.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                className="p-2 rounded-lg bg-[#0D1624] border border-[#26374B] text-xs"
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-[#71839A]">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {entry.timestamp}
                  </span>
                  <span className="flex items-center gap-1 text-[#34D399]">
                    <Activity className="w-3 h-3" /> {entry.operatorDecision}
                  </span>
                </div>
                <div className="text-[#EAF1F8] font-medium mt-1 line-clamp-1">
                  {entry.situation}
                </div>
                <div className="text-[#A3B2C5] text-[11px] mt-0.5 line-clamp-1">
                  {entry.recommendation}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
};
