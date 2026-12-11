import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  Route,
  Warehouse,
  Play,
  Pause,
  SkipForward,
  RotateCcw
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { useAuth } from '../../context/AuthContext';
import { MetricCard } from '../ui/MetricCard';
import { Panel } from '../ui/Panel';
import { SectionHeader } from '../ui/SectionHeader';
import { RiskBadge } from '../ui/RiskBadge';
import { useDecision } from '../../services/useDecision';
import type { planDetail, Snapshot } from '../../../backend/varuna/planning';
import {
  INITIAL_DRADI_RESOURCES,
  INITIAL_DRADI_WAREHOUSES
} from '../../dradi/varunaDradiData';
import {
  SYNTHETIC_DEMO_STAGES,
  buildDemoIncidentsForStage,
  buildDemoZonesForStage
} from '../../dradi/syntheticDemoDataset';
import { DradiAssignment, DradiPlan, MissionStatus } from '../../dradi/types';

export const AllocationView: React.FC = () => {
  const { twinSimState, nh27Blocked, edgeStates, failedBridges, setManualFailedBridges, selectZone, setActiveTab } =
    useSimulation();
  const { user } = useAuth();

  // Synthetic 5-stage demo state
  const [demoMode, setDemoMode] = useState(true);
  const [demoStageIdx, setDemoStageIdx] = useState(0);
  const [demoAutoPlay, setDemoAutoPlay] = useState(false);

  const [demoB2Failed, setB2Failed] = useState(false);
  const [unavailableWarehouses, setUnavailableWarehouses] = useState<Set<string>>(
    () => new Set()
  );
  const [roadGraphVersion, setRoadGraphVersion] = useState(1);
  const [resourceFilter, setResourceFilter] = useState<string>('ALL');
  const [missionStatuses, setMissionStatuses] = useState<Record<string, MissionStatus>>({});
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(() => new Set());
  const [replanHistory, setReplanHistory] = useState<DradiPlan['replanDiff'][]>([]);

  const b2Failed = demoMode ? demoB2Failed : failedBridges.has('B2');
  const activeStage = SYNTHETIC_DEMO_STAGES[demoStageIdx] ?? SYNTHETIC_DEMO_STAGES[0];

  const applyDemoStage = (idx: number) => {
    const stage = SYNTHETIC_DEMO_STAGES[idx];
    if (!stage) return;
    if (idx > 0 && data) setTrigger({previousAssignments:data.plan.assignments, version:roadGraphVersion + 1, event:stage.triggerEvent});
    setDemoStageIdx(idx);
    setUnavailableWarehouses(new Set(stage.unavailableWarehouses));
    setB2Failed(stage.failedBridges.includes('B2'));
    setRoadGraphVersion((v) => v + 1);
  };


  const activeZones = useMemo(
    () => (demoMode ? buildDemoZonesForStage(activeStage) : twinSimState.zones),
    [demoMode, activeStage, twinSimState.zones]
  );
  const activeIncidents = useMemo(
    () => (demoMode ? buildDemoIncidentsForStage(activeStage) : twinSimState.incidents),
    [demoMode, activeStage, twinSimState.incidents]
  );
  const effectiveSimTime = demoMode ? activeStage.simTime : twinSimState.simulationTime;
  const effectiveRain = demoMode ? activeStage.rainfallMmHr : twinSimState.rainfallIntensity;

  const state: Snapshot = {zones:activeZones, incidents:activeIncidents, simulationTime:effectiveSimTime,
    rainfall:effectiveRain, version:roadGraphVersion, unavailable:[...unavailableWarehouses],
    failedBridges:demoMode ? (b2Failed ? ['B2'] : []) : [...failedBridges],
    edges:demoMode ? undefined : [...edgeStates],
    highwayClosed:demoMode ? activeStage.nh27Blocked : nh27Blocked, southAtRisk:demoMode ? activeStage.stageIndex >= 2 : twinSimState.riverLevel >= 4.5};
  const [trigger, setTrigger] = useState<{previousAssignments:DradiAssignment[]; event:string; version:number}>();
  const transition = trigger?.version === roadGraphVersion ? trigger : undefined;
  const {data, error} = useDecision<ReturnType<typeof planDetail>>('/cities/varuna/dradi', {
    state, previousAssignments:transition?.previousAssignments, event:transition?.event
  });
  useEffect(() => {
    const diff = data?.plan.replanDiff;
    if (diff) setReplanHistory(prev => [diff, ...prev].slice(0, 6));
  }, [data]);
  useEffect(() => {
    if (!demoAutoPlay || !demoMode || !data) return;
    const timer = setTimeout(() => {
      if (demoStageIdx + 1 === SYNTHETIC_DEMO_STAGES.length) setDemoAutoPlay(false);
      else applyDemoStage(demoStageIdx + 1);
    }, 3200);
    return () => clearTimeout(timer);
  }, [demoAutoPlay, demoMode, data, demoStageIdx]);
  if (!data) return <Panel>{error ?? 'Calculating Varuna dispatch plan…'}</Panel>;
  const {plan:basePlan, baselines, demands, blockedEdgesCount} = data;

  const effectiveAssignments: DradiAssignment[] = basePlan.assignments
    .filter((a) => !rejectedIds.has(a.assignmentId))
    .map((a) => ({
      ...a,
      status: missionStatuses[a.assignmentId] ?? a.status
    }));

  const toggleWarehouseAvailability = (warehouseId: string) => {
    const nextDown = new Set(unavailableWarehouses);
    const becomingUnavailable = !nextDown.has(warehouseId);
    if (becomingUnavailable) nextDown.add(warehouseId);
    else nextDown.delete(warehouseId);

    setUnavailableWarehouses(nextDown);
    const nextVersion = roadGraphVersion + 1;
    setRoadGraphVersion(nextVersion);

    setTrigger({previousAssignments:data.plan.assignments, version:nextVersion, event:becomingUnavailable ? 'Warehouse '+warehouseId+' unavailable' : 'Warehouse '+warehouseId+' restored'});
  };

  const handleTriggerB2Replan = () => {
    setTrigger({previousAssignments:data.plan.assignments, version:roadGraphVersion + 1, event:b2Failed ? 'BRIDGE_B2_RESTORED' : 'BRIDGE_B2_FAILURE'});
    if (demoMode) setB2Failed(!b2Failed);
    else setManualFailedBridges(prev => {
      const next = new Set(prev);
      if (b2Failed) next.delete('B2'); else next.add('B2');
      return next;
    });
    setRoadGraphVersion(v => v+1);
  };

  const handleApproveAll = () => {
    if (user?.readOnly) return;
    const next: Record<string, MissionStatus> = { ...missionStatuses };
    for (const a of effectiveAssignments) {
      if (a.status === 'PROPOSED') next[a.assignmentId] = 'APPROVED';
    }
    setMissionStatuses(next);
  };

  const handleAdvanceMission = (id: string, current: MissionStatus) => {
    if (user?.readOnly) return;
    const order: MissionStatus[] = [
      'PROPOSED',
      'APPROVED',
      'DISPATCHED',
      'EN_ROUTE',
      'ARRIVED',
      'DELIVERED',
      'COMPLETED'
    ];
    const idx = order.indexOf(current);
    const nextStatus = order[Math.min(order.length - 1, idx + 1)];
    setMissionStatuses((prev) => ({ ...prev, [id]: nextStatus }));
  };

  const activeMissionsCount = effectiveAssignments.filter(
    (a) => a.status !== 'PROPOSED' && a.status !== 'COMPLETED'
  ).length;
  const pendingDispatches = effectiveAssignments.filter((a) => a.status === 'PROPOSED').length;
  const deliveriesInTransit = effectiveAssignments.filter(
    (a) => a.kind === 'COMMODITY_FLOW' && (a.status === 'DISPATCHED' || a.status === 'EN_ROUTE')
  ).length;

  const filteredResources = INITIAL_DRADI_RESOURCES.filter(
    (r) => resourceFilter === 'ALL' || r.resourceType === resourceFilter
  );

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#0B0D10] text-[#F3F4F6]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2A2F3A]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            DRADI · Dynamic Resource Allocation &amp; Dispatch Intelligence
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white mt-0.5">
            Resource Operations &amp; Dynamic Dispatch
          </h1>
          <p className="text-xs text-[#A1A8B3] mt-0.5">
            Synthetic end-to-end demo: Demand estimation, warehouse shipment allocation, Dijkstra rerouting &amp; Bridge/Depot failure recovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTriggerB2Replan}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
              b2Failed
                ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                : 'bg-[#171A21] border-[#2A2F3A] text-amber-300 hover:border-amber-500'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>{b2Failed ? 'Restore Bridge B2' : 'Fail Bridge B2 & Replan'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('twin')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#171A21] border border-[#2A2F3A] text-xs font-mono text-zinc-200 hover:border-amber-500/60 cursor-pointer"
          >
            <Route className="w-3.5 h-3.5 text-amber-400" />
            <span>View Routes in 3D Twin</span>
          </button>
        </div>
      </div>

      {/* Synthetic 5-Stage Guided DRADI Demo Runner */}
      <Panel elevated className="space-y-3 border-l-4 border-l-amber-500">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400 font-bold">
              Synthetic End-to-End Dispatch &amp; Rerouting Demo ({activeStage.timeCode})
            </div>
            <div className="text-sm font-bold text-white mt-0.5">{activeStage.title}</div>
            <p className="text-xs text-[#A1A8B3] mt-0.5">{activeStage.narrative}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => setDemoMode((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                demoMode
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-bold'
                  : 'bg-[#121419] border-[#2A2F3A] text-zinc-300'
              }`}
            >
              {demoMode ? 'Synthetic Demo: ON' : 'Live Sim Mode'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoMode(true);
                setDemoAutoPlay((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500 text-emerald-200 font-bold cursor-pointer"
            >
              {demoAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{demoAutoPlay ? 'Pause' : 'Auto-Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoMode(true);
                applyDemoStage(Math.min(SYNTHETIC_DEMO_STAGES.length - 1, demoStageIdx + 1));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-zinc-200 hover:border-amber-500 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5 text-amber-400" />
              <span>Next Stage</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoAutoPlay(false);
                applyDemoStage(0);
                setReplanHistory([]);
              }}
              className="p-1.5 rounded-lg bg-[#121419] border border-[#2A2F3A] text-zinc-300 hover:text-white cursor-pointer"
              title="Reset Demo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 5-Stage Timeline Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {SYNTHETIC_DEMO_STAGES.map((st, idx) => {
            const active = demoMode && demoStageIdx === idx;
            return (
              <button
                key={st.timeCode}
                type="button"
                onClick={() => {
                  setDemoMode(true);
                  setDemoAutoPlay(false);
                  applyDemoStage(idx);
                }}
                className={`text-left p-2 rounded-lg border transition cursor-pointer font-mono ${
                  active
                    ? 'bg-amber-500/15 border-amber-500 text-white'
                    : 'bg-[#121419] border-[#2A2F3A] text-[#A1A8B3] hover:border-zinc-500'
                }`}
              >
                <div className="text-[10px] font-bold text-amber-400">{st.timeCode}</div>
                <div className="text-[11px] font-semibold truncate">{st.title}</div>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* A. Operational Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MetricCard label="Active Missions" value={activeMissionsCount} accent="green" />
        <MetricCard
          label="Available Units"
          value={INITIAL_DRADI_RESOURCES.filter((r) => r.status === 'AVAILABLE').length}
          accent="primary"
        />
        <MetricCard
          label="Critical Unmet"
          value={basePlan.summary.criticalDemands - basePlan.summary.fulfilledCriticalDemands}
          accent="red"
        />
        <MetricCard label="Pending Dispatches" value={pendingDispatches} accent="amber" />
        <MetricCard label="In-Transit Flows" value={deliveriesInTransit} accent="teal" />
        <MetricCard
          label="Blocked Edges"
          value={blockedEdgesCount}
          accent={blockedEdgesCount > 0 ? 'red' : 'neutral'}
        />
      </div>

      {/* Warehouse Inventory & Depot Availability Panel */}
      <Panel className="space-y-3">
        <SectionHeader
          title="Warehouse Inventory & Depot Availability (W1, W2, W3)"
          subtitle="Toggle any depot to UNAVAILABLE to test commodity redistribution and shortfall handling"
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {INITIAL_DRADI_WAREHOUSES.map((w) => {
            const isDown = unavailableWarehouses.has(w.warehouseId);
            const dispatchedFlows = effectiveAssignments.filter(
              (a) => a.kind === 'COMMODITY_FLOW' && a.sourceNodeId === w.nodeId
            );
            const waterSent = dispatchedFlows
              .filter((f) => f.unitLabel.includes('water'))
              .reduce((s, f) => s + f.quantity, 0);
            const foodSent = dispatchedFlows
              .filter((f) => f.unitLabel.includes('food'))
              .reduce((s, f) => s + f.quantity, 0);

            const waterStock = w.commodities.find((c) => c.commodityId === 'WATER_L')?.availableQuantity ?? 0;
            const foodStock = w.commodities.find((c) => c.commodityId === 'FOOD_KITS')?.availableQuantity ?? 0;

            return (
              <div
                key={w.warehouseId}
                className={`p-3 rounded-xl border font-mono text-xs space-y-2 ${
                  isDown
                    ? 'bg-rose-950/30 border-rose-500/60'
                    : 'bg-[#121419] border-[#2A2F3A]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Warehouse className={`w-4 h-4 ${isDown ? 'text-rose-400' : 'text-amber-400'}`} />
                    <div>
                      <div className="font-bold text-white">{w.name}</div>
                      <div className="text-[10px] text-[#6E7685]">Zone {w.zoneId} · Node {w.nodeId}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWarehouseAvailability(w.warehouseId)}
                    className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                      isDown
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/60 text-rose-300'
                    }`}
                  >
                    {isDown ? 'Restore Depot' : 'Mark Unavailable'}
                  </button>
                </div>

                {isDown ? (
                  <div className="p-2 rounded bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[11px] font-bold">
                    ⛔ INVENTORY UNAVAILABLE (FLOODED / INACCESSIBLE)
                  </div>
                ) : (
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#A1A8B3]">Water Stock</span>
                      <span className="text-emerald-300">
                        {(waterStock - waterSent).toLocaleString()} / {waterStock.toLocaleString()} L
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A1A8B3]">Food Kits</span>
                      <span className="text-amber-300">
                        {(foodStock - foodSent).toLocaleString()} / {foodStock.toLocaleString()} kits
                      </span>
                    </div>
                    <div className="text-[10px] text-[#6E7685]">
                      Active Outbound Flows: <strong className="text-white">{dispatchedFlows.length}</strong>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Replan Diff Banner */}
      {replanHistory[0] && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-2 text-amber-200">
            <RefreshCw className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{replanHistory[0].summary}</span>
          </div>
          <span className="text-[10px] text-amber-300">
            Graph v{roadGraphVersion} · Plan {basePlan.planId} ({basePlan.status})
          </span>
        </div>
      )}

      {/* B & C: Demand Matrix + Resource Inventory */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Panel className="xl:col-span-7 space-y-3">
          <SectionHeader
            title="Zone Demand & Requirements Matrix"
            subtitle="Verified observed demand vs. model forecast (Z1–Z5)"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-[#2A2F3A] text-[10px] uppercase text-[#6E7685]">
                  <th className="py-2 pr-2">Zone</th>
                  <th className="py-2 pr-2">Priority</th>
                  <th className="py-2 pr-2">Rescue (Obs/Fc)</th>
                  <th className="py-2 pr-2">Medical</th>
                  <th className="py-2 pr-2">Water (L)</th>
                  <th className="py-2">Food (kits)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2F3A]/60">
                {activeZones.slice(0, 5).map((z) => {
                  const zd = demands.filter((d) => d.zoneCode === z.code);
                  const r = zd.find((d) => d.demandType === 'RESCUE');
                  const m = zd.find((d) => d.demandType === 'MEDICAL');
                  const w = zd.find((d) => d.demandType === 'WATER');
                  const f = zd.find((d) => d.demandType === 'FOOD');
                  return (
                    <tr
                      key={z.id}
                      onClick={() => selectZone(z.id)}
                      className="hover:bg-[#1E222B] cursor-pointer"
                    >
                      <td className="py-2 pr-2 font-bold text-white">{z.code}</td>
                      <td className="py-2 pr-2">
                        <RiskBadge level={z.severity} />
                      </td>
                      <td className="py-2 pr-2 text-amber-300">
                        {r?.observedDemand ?? 0} / <span className="text-[#6E7685]">{r?.forecastDemand ?? 0}</span>
                      </td>
                      <td className="py-2 pr-2 text-zinc-200">{m?.observedDemand ?? 0}</td>
                      <td className="py-2 pr-2 text-emerald-300">{w?.observedDemand ?? 0} L</td>
                      <td className="py-2 text-zinc-200">{f?.observedDemand ?? 0}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="xl:col-span-5 space-y-3">
          <SectionHeader
            title="Emergency Resource Inventory"
            subtitle="Capability-indexed fleet across depots & hospitals"
            action={
              <select
                aria-label="Filter Resources"
                value={resourceFilter}
                onChange={(e) => setResourceFilter(e.target.value)}
                className="px-2 py-1 rounded bg-[#0B0D10] border border-[#2A2F3A] text-[11px] font-mono text-zinc-200"
              >
                <option value="ALL">All Types</option>
                <option value="RESCUE_BOAT">Rescue Boats</option>
                <option value="AMBULANCE">Ambulances</option>
                <option value="RESCUE_TEAM">Rescue Teams</option>
                <option value="MEDICAL_TEAM">Medical Teams</option>
                <option value="SUPPLY_VEHICLE">Supply Vehicles</option>
              </select>
            }
          />
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-xs font-mono">
            {filteredResources.map((res) => (
              <div
                key={res.resourceId}
                className="p-2 rounded-lg bg-[#0B0D10] border border-[#2A2F3A] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-white">
                    {res.resourceId} · {res.callsign}
                  </div>
                  <div className="text-[10px] text-[#A1A8B3]">
                    {res.resourceType} · {res.currentLocation}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px]">
                  {res.status}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* D & F: Allocation Workspace + Mission Tracking */}
      <Panel className="space-y-3">
        <SectionHeader
          title="Allocation & Dispatch Workspace"
          subtitle={`Plan ${basePlan.planId} · Validation: ${basePlan.validationPassed ? 'PASSED (0 Violations)' : 'FAILED'} · Unmet Shortfalls: ${basePlan.unmetRequirements.length}`}
          action={
            <button
              type="button"
              disabled={user?.readOnly}
              onClick={handleApproveAll}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D10] text-xs font-mono font-bold cursor-pointer"
            >
              {user?.readOnly ? 'Read-Only Mode' : 'Approve All Proposed'}
            </button>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#2A2F3A] text-[10px] uppercase text-[#6E7685]">
                <th className="py-2 pr-2">Resource</th>
                <th className="py-2 pr-2">Source → Dest</th>
                <th className="py-2 pr-2">Allocation</th>
                <th className="py-2 pr-2">Graph Path &amp; ETA</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2F3A]/60">
              {effectiveAssignments.slice(0, 14).map((a) => (
                <tr key={a.assignmentId} className="hover:bg-[#1E222B]">
                  <td className="py-2.5 pr-2">
                    <div className="font-bold text-white">{a.resourceCallsign}</div>
                    <div className="text-[10px] text-[#6E7685]">{a.kind}</div>
                  </td>
                  <td className="py-2.5 pr-2">
                    <div className="text-zinc-200">
                      {a.sourceLabel} → <strong className="text-amber-300">{a.destinationZoneCode}</strong>
                    </div>
                    <div className="text-[10px] text-[#A1A8B3]">{a.explanation[0]}</div>
                  </td>
                  <td className="py-2.5 pr-2 text-emerald-300 font-semibold">
                    {a.quantity.toLocaleString()} {a.unitLabel}
                  </td>
                  <td className="py-2.5 pr-2">
                    <div className="text-amber-300">
                      ETA {a.etaMinutes} min ({(a.distanceMeters / 1000).toFixed(1)} km)
                    </div>
                    <div className="text-[10px] text-[#6E7685] truncate max-w-[240px]">
                      {a.pathNodeIds.join(' → ')}
                    </div>
                  </td>
                  <td className="py-2.5 pr-2">
                    <span className="px-2 py-0.5 rounded bg-[#0B0D10] border border-[#2A2F3A] text-[10px] text-amber-300">
                      {a.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right space-x-1">
                    <button
                      type="button"
                      disabled={user?.readOnly}
                      onClick={() => handleAdvanceMission(a.assignmentId, a.status)}
                      className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] disabled:opacity-40 cursor-pointer"
                    >
                      {a.status === 'PROPOSED' ? 'Approve' : 'Advance'}
                    </button>
                    <button
                      type="button"
                      disabled={user?.readOnly}
                      onClick={() =>
                        setRejectedIds((prev) => new Set(prev).add(a.assignmentId))
                      }
                      className="px-2 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] disabled:opacity-40 cursor-pointer"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* E. Baseline Evaluation Comparison */}
      <Panel className="space-y-3">
        <SectionHeader
          title="Allocation Strategy & Replanning Evaluation"
          subtitle="Comparing Nearest-Resource, Priority-Greedy, Static (No Replan), and CrisisGrid DRADI"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#2A2F3A] text-[10px] uppercase text-[#6E7685]">
                <th className="py-2 pr-3">Strategy</th>
                <th className="py-2 pr-3">Critical Fulfillment</th>
                <th className="py-2 pr-3">Weighted unmet index</th>
                <th className="py-2 pr-3">Avg ETA</th>
                <th className="py-2 pr-3">Fairness Dispersion</th>
                <th className="py-2">Route Feasibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2F3A]/60">
              {baselines.map((row) => {
                const isDradi = row.strategy.includes('DRADI');
                return (
                  <tr key={row.strategy} className={isDradi ? 'bg-amber-500/10' : ''}>
                    <td className={`py-2 pr-3 font-bold ${isDradi ? 'text-amber-300' : 'text-zinc-200'}`}>
                      {row.strategy}
                    </td>
                    <td className="py-2 pr-3 text-emerald-300">{row.criticalFulfillmentPct == null ? '—' : row.criticalFulfillmentPct + '%'}</td>
                    <td className="py-2 pr-3 text-zinc-200">{row.weightedUnmetDemand}</td>
                    <td className="py-2 pr-3 text-zinc-200">{row.avgResponseTimeMin == null ? '—' : row.avgResponseTimeMin + ' min'}</td>
                    <td className="py-2 pr-3 text-zinc-200">{row.fairnessDispersion}</td>
                    <td className="py-2 text-amber-300">{row.routeFeasibilityPct == null ? '—' : row.routeFeasibilityPct + '%'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
};
