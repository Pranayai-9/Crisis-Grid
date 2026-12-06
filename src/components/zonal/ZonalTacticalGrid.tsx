import React, { useState, useMemo } from 'react';
import {
  Grid2x2,
  Maximize,
  AlertTriangle,
  ShieldAlert,
  Boxes,
  Route,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { createInitialSkus, evaluateTacticalNetwork, computeZonalUrgency, runOptimizedAllocationAndRouting, AdversityConfig, BackupPlan, HitlAuditEntry } from '../../engine/tacticalOperationsEngine';
import { VarunaZoneCode, ResourceSKU } from '../../data/varunaResourceInventory';
import { ZonalDetailMap } from './ZonalDetailMap';
import { HitlBriefBox } from '../hud/HitlBriefBox';

const ALL_ZONES: VarunaZoneCode[] = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'DELTA'];

export const ZonalTacticalGrid: React.FC = () => {
  const { setActiveTab } = useSimulation();

  const [viewMode, setViewMode] = useState<'MATRIX' | 'SINGLE'>('MATRIX');
  const [focusedZone, setFocusedZone] = useState<VarunaZoneCode>('Z4');
  const [skus, setSkus] = useState<ResourceSKU[]>(() => createInitialSkus());

  // 6-Mode Transport Adversity State
  const [rainfallMmHr, setRainfallMmHr] = useState(85);
  const [damReleasePct, setDamReleasePct] = useState(55);
  const [coastalTideSurgeM, setCoastalTideSurgeM] = useState(0.8);
  const [blockedBridges, setBlockedBridges] = useState<Set<string>>(() => new Set(['B2']));
  const [landslideNh48North, setLandslideNh48North] = useState(false);
  const [evacuationCongestionMult, setEvacuationCongestionMult] = useState(1.6);
  const [z4SignalOutage, setZ4SignalOutage] = useState(false);

  // HITL Brief Box state
  const [planOverrides, setPlanOverrides] = useState<Record<string, BackupPlan['status']>>({});
  const [previewPlanId, setPreviewPlanId] = useState<string | null>(null);
  const [auditLog, setAuditLog] = useState<HitlAuditEntry[]>([]);

  const adversity: AdversityConfig = useMemo(
    () => ({
      rainfallMmHr,
      damReleasePct,
      coastalTideSurgeM,
      blockedBridges,
      landslideNh48North,
      evacuationCongestionMult,
      z4SignalOutage
    }),
    [rainfallMmHr, damReleasePct, coastalTideSurgeM, blockedBridges, landslideNh48North, evacuationCongestionMult, z4SignalOutage]
  );

  const { edgeTelemetry, liveEdgeStates } = useMemo(
    () => evaluateTacticalNetwork(adversity),
    [adversity]
  );

  const urgencyReports = useMemo(
    () => computeZonalUrgency(adversity, edgeTelemetry),
    [adversity, edgeTelemetry]
  );

  const { routes, alerts, backupPlans } = useMemo(
    () => runOptimizedAllocationAndRouting(skus, urgencyReports, liveEdgeStates, blockedBridges, adversity),
    [skus, urgencyReports, liveEdgeStates, blockedBridges, adversity]
  );

  const hydratedPlans = useMemo(
    () =>
      backupPlans.map((p) => ({
        ...p,
        status: planOverrides[p.planId] ?? p.status
      })),
    [backupPlans, planOverrides]
  );

  const previewEdgeIds = useMemo(() => {
    if (!previewPlanId) return [];
    return hydratedPlans.find((p) => p.planId === previewPlanId)?.previewEdgeIds ?? [];
  }, [previewPlanId, hydratedPlans]);

  const toggleBridge = (b: string) => {
    setBlockedBridges((prev) => {
      const next = new Set(prev);
      if (next.has(b)) next.delete(b);
      else next.add(b);
      return next;
    });
  };

  const depleteW2Test = () => {
    setSkus((prev) =>
      prev.map((s) =>
        s.warehouse_id === 'W2'
          ? { ...s, available_stock: Math.max(1, Math.floor(s.total_stock * 0.06)) }
          : s
      )
    );
  };

  const handleAuthorizePlan = (
    plan: BackupPlan,
    action: 'APPROVED' | 'MODIFIED' | 'REJECTED',
    qty: number,
    notes: string
  ) => {
    setPlanOverrides((prev) => ({ ...prev, [plan.planId]: action }));

    if (action === 'APPROVED' || action === 'MODIFIED') {
      setSkus((prev) =>
        prev.map((s) => {
          if (s.sku_id === plan.skuId) {
            return {
              ...s,
              available_stock: Math.max(0, s.available_stock - qty),
              allocated_in_transit: s.allocated_in_transit + qty
            };
          }
          return s;
        })
      );
    }

    const entry: HitlAuditEntry = {
      id: `AUD-${Date.now()}`,
      timestampIso: new Date().toISOString(),
      planId: plan.planId,
      action,
      operatorId: 'EOC-CMD-01',
      notes: notes || `${action} via Zonal Tactical Command`,
      affectedZone: plan.affectedZone,
      summary: plan.summary,
      quantity: qty
    };
    setAuditLog((prev) => [entry, ...prev]);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#04283d] text-[#e7eef4]">
      {/* Top Bar */}
      <div className="px-4 py-2.5 bg-[#011926] border-b border-[#1e3a5f] flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#38bdf8]">
            ZONAL TACTICAL DISPATCH &amp; HITL COMMAND SUITE
          </div>
          <h1 className="text-lg font-semibold text-[#e7eef4]">
            Varuna Zonal Maps (Z1–Z5 + Delta) · Optimization, Rerouting &amp; Brief Box
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode('MATRIX')}
            className={`px-2.5 py-1 rounded border inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'MATRIX' ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" /> 2×3 Matrix
          </button>
          <button
            type="button"
            onClick={() => setViewMode('SINGLE')}
            className={`px-2.5 py-1 rounded border inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'SINGLE' ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
          >
            <Maximize className="w-3.5 h-3.5" /> Focus Zone
          </button>
          <button
            type="button"
            onClick={depleteW2Test}
            className="px-2.5 py-1 rounded border border-amber-500/60 bg-amber-950/50 text-amber-200 hover:bg-amber-900/60 cursor-pointer"
          >
            Simulate W2 &lt;10% Shortage
          </button>
          <button
            type="button"
            onClick={() => setSkus(createInitialSkus())}
            className="px-2 py-1 rounded border border-[#1e3a5f] bg-[#04283d] text-[#92e6e4] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Reset Stock
          </button>
        </div>
      </div>

      {/* Transport Network Adversity Injector Bar */}
      <div className="px-4 py-2 bg-[#021e2e] border-b border-[#1e3a5f] flex flex-wrap items-center gap-3 text-[10px] font-mono">
        <span className="text-[#f6b622] font-bold inline-flex items-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5" /> ADVERSITY INJECTOR:
        </span>
        {(['B1', 'B2', 'B3'] as const).map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => toggleBridge(b)}
            className={`px-2 py-0.5 rounded border cursor-pointer ${
              blockedBridges.has(b)
                ? 'bg-[#cd0d0d]/85 border-rose-300 text-white font-bold'
                : 'bg-[#011926] border-[#1e3a5f] text-[#92e6e4]'
            }`}
          >
            {b}: {blockedBridges.has(b) ? 'BLOCKED' : 'OPEN'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setLandslideNh48North((v) => !v)}
          className={`px-2 py-0.5 rounded border cursor-pointer ${
            landslideNh48North ? 'bg-[#cd0d0d]/85 border-rose-300 text-white font-bold' : 'bg-[#011926] border-[#1e3a5f] text-[#92e6e4]'
          }`}
        >
          NH-48 Landslide: {landslideNh48North ? 'ACTIVE' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setZ4SignalOutage((v) => !v)}
          className={`px-2 py-0.5 rounded border cursor-pointer ${
            z4SignalOutage ? 'bg-amber-600/80 border-amber-300 text-white font-bold' : 'bg-[#011926] border-[#1e3a5f] text-[#92e6e4]'
          }`}
        >
          Z4 Signal Outage: {z4SignalOutage ? 'ON' : 'OFF'}
        </button>
        <label className="inline-flex items-center gap-1.5 text-[#e7eef4]">
          <span>Rain {rainfallMmHr}mm/h</span>
          <input type="range" min={0} max={150} step={5} value={rainfallMmHr} onChange={(e) => setRainfallMmHr(Number(e.target.value))} className="w-16 accent-cyan-400" />
        </label>
        <label className="inline-flex items-center gap-1.5 text-[#e7eef4]">
          <span>Dam {damReleasePct}%</span>
          <input type="range" min={0} max={100} step={5} value={damReleasePct} onChange={(e) => setDamReleasePct(Number(e.target.value))} className="w-16 accent-sky-400" />
        </label>
        <label className="inline-flex items-center gap-1.5 text-[#e7eef4]">
          <span>Tide +{coastalTideSurgeM.toFixed(1)}m</span>
          <input type="range" min={0} max={3} step={0.2} value={coastalTideSurgeM} onChange={(e) => setCoastalTideSurgeM(Number(e.target.value))} className="w-16 accent-fuchsia-400" />
        </label>
        <label className="inline-flex items-center gap-1.5 text-[#e7eef4]">
          <span>Congestion {evacuationCongestionMult.toFixed(1)}x</span>
          <input type="range" min={1} max={4} step={0.2} value={evacuationCongestionMult} onChange={(e) => setEvacuationCongestionMult(Number(e.target.value))} className="w-16 accent-amber-400" />
        </label>
      </div>

      {/* Main Split Workspace: Left/Center Zonal Maps + Right Brief Box & Inventory */}
      <div className="flex-1 flex flex-col xl:flex-row min-h-0 overflow-hidden">
        {/* Left/Center: Zonal Maps + Live Routes & Legend */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Legend */}
          <div className="px-3 py-1.5 rounded-lg bg-[#011926] border border-[#1e3a5f] text-[10px] font-mono flex flex-wrap items-center gap-4">
            <span className="text-[#24a850]">━━ Open Road</span>
            <span className="text-[#f6b622]">╍╍ At Risk (0.15–0.30m)</span>
            <span className="text-[#cd0d0d]">━━ Blocked / Severed</span>
            <span className="text-[#38bdf8] font-bold">┄┄ Active Optimized Route</span>
            <span className="text-[#c084fc] font-bold">┄┄ Backup Detour Preview</span>
          </div>

          {viewMode === 'MATRIX' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
              {ALL_ZONES.map((z) => (
                <ZonalDetailMap
                  key={z}
                  zoneId={z}
                  edgeTelemetry={edgeTelemetry}
                  routes={routes}
                  previewEdgeIds={previewEdgeIds}
                  urgency={urgencyReports.find((u) => u.zoneId === z)}
                  compact
                  onSelectZone={(zid) => {
                    setFocusedZone(zid);
                    setViewMode('SINGLE');
                  }}
                  onSyncTo3D={() => setActiveTab('twin')}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {ALL_ZONES.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setFocusedZone(z)}
                    className={`px-3 py-1 rounded text-xs font-mono border cursor-pointer ${
                      focusedZone === z ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8] font-bold' : 'bg-[#011926] border-[#1e3a5f] text-[#92e6e4]'
                    }`}
                  >
                    {z}
                  </button>
                ))}
              </div>
              <ZonalDetailMap
                zoneId={focusedZone}
                edgeTelemetry={edgeTelemetry}
                routes={routes}
                previewEdgeIds={previewEdgeIds}
                urgency={urgencyReports.find((u) => u.zoneId === focusedZone)}
                onSyncTo3D={() => setActiveTab('twin')}
              />
            </div>
          )}

          {/* Optimized Dispatch Routes Table + SKU Inventory Health */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#1e3a5f] bg-[#011926] p-3">
              <div className="text-xs font-mono font-bold text-[#38bdf8] mb-2 flex items-center gap-1.5">
                <Route className="w-4 h-4" /> DYNAMIC OPTIMIZED DISPATCH ROUTES (A* + MILP)
              </div>
              <div className="space-y-1.5 text-[11px] font-mono">
                {routes.map((r) => (
                  <div
                    key={r.id}
                    className="p-2 rounded bg-[#04283d] border border-[#1e3a5f] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[#e7eef4]">
                        {r.callsign} · {r.fromWarehouse} → {r.toZone}
                      </div>
                      <div className="text-[10px] text-[#92e6e4]">
                        {r.quantity}× {r.skuName}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={r.reachable ? 'text-cyan-300 font-bold' : 'text-rose-400 font-bold'}>
                        {r.reachable ? `ETA ${r.etaMin}m` : 'BLOCKED'}
                      </div>
                      {r.rerouted && r.reachable && (
                        <div className="text-[9px] text-amber-300">Rerouted (+{r.detourDeltaMin}m)</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#1e3a5f] bg-[#011926] p-3">
              <div className="text-xs font-mono font-bold text-[#f6b622] mb-2 flex items-center gap-1.5">
                <Boxes className="w-4 h-4" /> LIVE SKU INVENTORY &amp; SHORTAGE MONITOR
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 text-[10px] font-mono">
                {skus.map((s) => {
                  const pct = Math.round((s.available_stock / s.total_stock) * 100);
                  const isCrit = pct <= 10;
                  const isWarn = !isCrit && pct <= 25;
                  return (
                    <div
                      key={s.sku_id}
                      className={`p-1.5 rounded border flex items-center justify-between gap-2 ${
                        isCrit
                          ? 'bg-rose-950/60 border-rose-500/70 text-rose-100'
                          : isWarn
                          ? 'bg-amber-950/50 border-amber-500/60 text-amber-100'
                          : 'bg-[#04283d] border-[#1e3a5f] text-[#e7eef4]'
                      }`}
                    >
                      <div>
                        <span className="font-bold">[{s.warehouse_id}]</span> {s.name}
                      </div>
                      <div className="whitespace-nowrap font-bold">
                        {s.available_stock}/{s.total_stock} ({pct}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Automated Shortage & Crisis Alerts */}
          {alerts.length > 0 && (
            <div className="rounded-xl border border-rose-500/40 bg-[#011926] p-3">
              <div className="text-xs font-mono font-bold text-rose-300 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> AUTOMATED CRISIS &amp; SHORTAGE ALERTS ({alerts.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] font-mono">
                {alerts.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className={`p-2 rounded border ${
                      a.severity === 'CRITICAL'
                        ? 'bg-[#cd0d0d]/20 border-[#cd0d0d] text-rose-100'
                        : 'bg-[#f6b622]/15 border-[#f6b622]/70 text-amber-100'
                    }`}
                  >
                    <div className="font-bold">[{a.zoneId}] {a.title}</div>
                    <div className="opacity-85 mt-0.5">{a.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: HITL Brief Box & Audit Trail */}
        <div className="w-full xl:w-[400px] shrink-0 border-l border-[#1e3a5f] bg-[#011926] flex flex-col overflow-hidden">
          <HitlBriefBox
            plans={hydratedPlans}
            previewPlanId={previewPlanId}
            onTogglePreview={(id) => setPreviewPlanId((prev) => (prev === id ? null : id))}
            onAuthorize={handleAuthorizePlan}
            auditLog={auditLog}
          />
          {auditLog.length === 0 && (
            <div className="px-3 pb-3 text-[10px] font-mono text-[#6d91b0] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Authorize or reject a backup plan above to record a signed HITL audit entry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
