import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Globe,
  AlertTriangle,
  Truck,
  BarChart3,
  Database,
  RefreshCw,
  ShieldAlert,
  Navigation,
  CheckCircle2,
  XCircle,
  Layers,
  Info,
} from 'lucide-react';
import {
  ChennaiBenchmarkResponse,
  ChennaiDatabaseSummary,
  ChennaiDispatchResponse,
  ChennaiMapLayersResponse,
  ChennaiOverviewResponse,
  ChennaiRiskResponse,
  ChennaiScenarioSummary,
  ChennaiSourceRecord,
  evaluateChennaiRiskApi,
  fetchChennaiDatabaseSources,
  fetchChennaiDatabaseSummary,
  fetchChennaiMapLayers,
  fetchChennaiOverview,
  fetchChennaiScenarios,
  optimizeChennaiDispatchApi,
  runChennaiBenchmarkApi,
} from '../../services/chennaiApi';
import { ChennaiOperationalMap } from './ChennaiOperationalMap';
import { Chennai3DDigitalTwin } from './Chennai3DDigitalTwin';

type ChennaiSubTab = 'map' | 'twin3d' | 'risk' | 'dispatch' | 'evaluation' | 'database';

const TOGGLEABLE_CORRIDORS: Array<{ id: string; label: string; type: string }> = [
  { id: 'CHN_BRG_SAIDAPET', label: 'Saidapet Bridge (Adyar)', type: 'BRIDGE' },
  { id: 'CHN_BRG_KOTTURPURAM', label: 'Kotturpuram Bridge', type: 'BRIDGE' },
  { id: 'CHN_SUB_VELACHERY_MRTS', label: 'Velachery MRTS Subway', type: 'SUBWAY' },
  { id: 'CHN_SUB_MAMBALAM', label: 'Mambalam Subway', type: 'SUBWAY' },
  { id: 'CHN_RD_VEL_MAIN', label: 'Velachery Main Road', type: 'ARTERIAL' },
];

const RISK_BADGE_CLASS: Record<string, string> = {
  Critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'Very High': 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  High: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Moderate: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  Low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
};

export const ChennaiPilotView: React.FC = () => {
  const [subTab, setSubTab] = useState<ChennaiSubTab>('map');
  const [overview, setOverview] = useState<ChennaiOverviewResponse | null>(null);
  const [scenarios, setScenarios] = useState<ChennaiScenarioSummary[]>([]);
  const [selectedScenario, setSelectedScenario] = useState<string>('CHN_2015_FLOODS');
  const [rainfallScale, setRainfallScale] = useState<number>(1.0);
  const [closedRoads, setClosedRoads] = useState<string[]>([
    'CHN_BRG_SAIDAPET',
    'CHN_BRG_KOTTURPURAM',
    'CHN_SUB_VELACHERY_MRTS',
  ]);
  const [unavailableDepots, setUnavailableDepots] = useState<string[]>([]);

  const [riskData, setRiskData] = useState<ChennaiRiskResponse | null>(null);
  const [dispatchData, setDispatchData] = useState<ChennaiDispatchResponse | null>(null);
  const [benchmarkData, setBenchmarkData] = useState<ChennaiBenchmarkResponse | null>(null);
  const [mapLayers, setMapLayers] = useState<ChennaiMapLayersResponse | null>(null);
  const [dbSummary, setDbSummary] = useState<ChennaiDatabaseSummary | null>(null);
  const [dbSources, setDbSources] = useState<ChennaiSourceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = useCallback(
    async (
      scenId: string,
      scale: number,
      closed: string[],
      disabledDepots: string[]
    ) => {
      setLoading(true);
      setError(null);
      try {
        if (!overview || !mapLayers) {
          const [ov, sc, dbSum, dbSrc, layersRes] = await Promise.all([
            fetchChennaiOverview(),
            fetchChennaiScenarios(),
            fetchChennaiDatabaseSummary(),
            fetchChennaiDatabaseSources(),
            fetchChennaiMapLayers(),
          ]);
          setOverview(ov);
          setScenarios(sc.scenarios);
          setDbSummary(dbSum);
          setDbSources(dbSrc.sources);
          setMapLayers(layersRes);
        }
        const [riskRes, dispRes, benchRes] = await Promise.all([
          evaluateChennaiRiskApi({
            scenario_id: scenId,
            rainfall_scale: scale,
            closed_roads: closed,
          }),
          optimizeChennaiDispatchApi({
            scenario_id: scenId,
            rainfall_scale: scale,
            demand_multiplier: 1.0,
            closed_roads: closed,
            unavailable_depots: disabledDepots,
          }),
          runChennaiBenchmarkApi({
            scenario_id: scenId,
            closed_roads: closed,
          }),
        ]);
        setRiskData(riskRes);
        setDispatchData(dispRes);
        setBenchmarkData(benchRes);
      } catch (err) {
        setError(
          err instanceof Error
            ? `${err.message}. Ensure FastAPI backend is running on port 8000.`
            : 'Failed to connect to CrisisGrid Chennai Pilot API.'
        );
      } finally {
        setLoading(false);
      }
    },
    [overview, mapLayers]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [ov, sc, dbSum, dbSrc, layersRes] = await Promise.all([
          fetchChennaiOverview(),
          fetchChennaiScenarios(),
          fetchChennaiDatabaseSummary(),
          fetchChennaiDatabaseSources(),
          fetchChennaiMapLayers(),
        ]);
        if (!mounted) return;
        setOverview(ov);
        setScenarios(sc.scenarios);
        setDbSummary(dbSum);
        setDbSources(dbSrc.sources);
        setMapLayers(layersRes);
        const first = sc.scenarios.find((s) => s.scenario_id === 'CHN_2015_FLOODS') || sc.scenarios[0];
        if (first) {
          setSelectedScenario(first.scenario_id);
          setClosedRoads(first.default_closed_roads);
          await runAnalysis(first.scenario_id, 1.0, first.default_closed_roads, []);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? `${err.message}. Start backend with: uvicorn backend.main:app --port 8000`
              : 'Failed to load Chennai Pilot overview.'
          );
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [runAnalysis]);

  const handleScenarioChange = (newId: string) => {
    setSelectedScenario(newId);
    const sc = scenarios.find((s) => s.scenario_id === newId);
    const defaults = sc ? sc.default_closed_roads : [];
    setClosedRoads(defaults);
    void runAnalysis(newId, rainfallScale, defaults, unavailableDepots);
  };

  const toggleRoadClosure = (roadId: string) => {
    const next = closedRoads.includes(roadId)
      ? closedRoads.filter((r) => r !== roadId)
      : [...closedRoads, roadId];
    setClosedRoads(next);
    void runAnalysis(selectedScenario, rainfallScale, next, unavailableDepots);
  };

  const toggleDepot = (depotId: string) => {
    const next = unavailableDepots.includes(depotId)
      ? unavailableDepots.filter((d) => d !== depotId)
      : [...unavailableDepots, depotId];
    setUnavailableDepots(next);
    void runAnalysis(selectedScenario, rainfallScale, closedRoads, next);
  };

  // SVG projection for Chennai Pilot Bounding Box
  const projectPoint = useMemo(() => {
    const minLat = 12.968;
    const maxLat = 13.058;
    const minLon = 80.195;
    const maxLon = 80.280;
    const width = 820;
    const height = 470;
    const pad = 42;
    return (lat: number, lon: number) => {
      const x = pad + ((lon - minLon) / (maxLon - minLon)) * (width - 2 * pad);
      const y = height - pad - ((lat - minLat) / (maxLat - minLat)) * (height - 2 * pad);
      return { x, y };
    };
  }, []);

  const nodeLookup = useMemo(() => {
    const map: Record<string, { lat: number; lon: number; label: string }> = {};
    (dispatchData?.nodes || overview?.nodes || []).forEach((n) => {
      map[n.node_id] = { lat: n.lat, lon: n.lon, label: n.label };
    });
    return map;
  }, [dispatchData, overview]);

  const activeScenarioObj = scenarios.find((s) => s.scenario_id === selectedScenario);

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4 bg-[#0B0D10] text-[#EAF1F8]">
      {/* Top Pilot Banner */}
      <div className="rounded-xl border border-sky-500/35 bg-gradient-to-r from-[#0D1A2B] via-[#0F1E32] to-[#0D1624] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/40">
              REAL-WORLD CITY PILOT · CHENNAI, INDIA
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Adyar River & South-Central Corridor (EPSG:32644 / 4326)
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Architecturally Independent from Varuna
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            CrisisGrid Real-World Pilot: Chennai Decision Intelligence & Evaluation
          </h1>
          <p className="text-xs text-[#A3B2C5] max-w-4xl">
            Evaluates CrisisGrid&apos;s trained Risk Priority Engine, MILP Resource Allocator, and
            Flood-Aware Dijkstra Rerouting on real Chennai geography (Velachery, Saidapet, Adyar,
            T. Nagar, Guindy, Mylapore) under historical flood events (2015, 2020 Nivar, 2023 Michaung).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runAnalysis(selectedScenario, rainfallScale, closedRoads, unavailableDepots)}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#08101A] font-semibold text-xs flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Running Engines...' : 'Re-Run Chennai Engines'}
        </button>
      </div>

      {/* Explicit Operational Disclaimer */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3.5 py-2 flex items-start gap-2.5 text-[11px] text-amber-200/90">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>
          <strong>Data Provenance Distinction:</strong> Zone boundaries, road/bridge topology,
          hospitals, fire stations, and GCC relief centres reflect public Chennai datasets (GCC GIS,
          Census 2011, OpenCity). Live hospital bed availability, depot stock levels, and ambulance
          counts are <strong>explicitly labelled hypothetical operational states</strong> for controlled
          optimization evaluation — not live Chennai government feeds.
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Scenario & Disruption Control Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 bg-[#111824] border border-[#243245] rounded-xl p-3.5">
        <div className="xl:col-span-4 space-y-1.5">
          <label className="text-[10px] font-mono uppercase tracking-wider text-[#8FA2B8]">
            Historical / Controlled Flood Scenario
          </label>
          <select
            value={selectedScenario}
            onChange={(e) => handleScenarioChange(e.target.value)}
            className="w-full bg-[#0B111A] border border-[#2A3B52] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            {scenarios.map((s) => (
              <option key={s.scenario_id} value={s.scenario_id}>
                {s.name}
              </option>
            ))}
          </select>
          {activeScenarioObj && (
            <p className="text-[11px] text-[#8FA2B8] leading-snug">
              {activeScenarioObj.description}
            </p>
          )}
        </div>

        <div className="xl:col-span-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8FA2B8]">
            <span>Rainfall Scale</span>
            <span className="text-sky-300 font-bold">{rainfallScale.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.6}
            step={0.1}
            value={rainfallScale}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setRainfallScale(v);
              void runAnalysis(selectedScenario, v, closedRoads, unavailableDepots);
            }}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="text-[11px] font-mono text-[#A3B2C5] space-y-0.5 pt-1">
            <div>24h Rain: <span className="text-white">{riskData?.rainfall_mm_24h ?? '—'} mm</span></div>
            <div>Chembarambakkam: <span className="text-white">{riskData?.chembarambakkam_release_cusecs ?? '—'} cusecs</span></div>
          </div>
        </div>

        <div className="xl:col-span-4 space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#8FA2B8]">
            Bridge & Subway Closure Toggles (Dynamic Rerouting)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TOGGLEABLE_CORRIDORS.map((c) => {
              const isClosed = closedRoads.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleRoadClosure(c.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer transition-colors ${
                    isClosed
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                      : 'bg-[#0B111A] text-[#A3B2C5] border-[#2A3B52] hover:border-sky-400/50'
                  }`}
                >
                  {isClosed ? 'CLOSED: ' : 'OPEN: '}
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-2 space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#8FA2B8]">
            Staging Depots (Hypothetical)
          </div>
          <div className="flex flex-col gap-1">
            {(overview?.depots || []).map((d) => {
              const disabled = unavailableDepots.includes(d.depot_id);
              return (
                <button
                  key={d.depot_id}
                  type="button"
                  onClick={() => toggleDepot(d.depot_id)}
                  className={`px-2 py-1 rounded text-[11px] font-mono border text-left cursor-pointer ${
                    disabled
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/40 line-through'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {d.depot_id.replace('CHN_DEPOT_', '')} {disabled ? '(OFFLINE)' : '(ACTIVE)'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#243245] pb-2">
        {[
          { id: 'map', label: '2D Operational Map', icon: MapPin },
          { id: 'twin3d', label: '3D GIS Digital Twin', icon: Globe },
          { id: 'risk', label: 'Priority Risk Engine', icon: ShieldAlert },
          { id: 'dispatch', label: 'Dispatch & Rerouting', icon: Truck },
          { id: 'evaluation', label: 'Model Evaluation & Comparison', icon: BarChart3 },
          { id: 'database', label: 'Database & Provenance', icon: Database },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as ChennaiSubTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                  : 'bg-[#111824] text-[#A3B2C5] border border-[#243245] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: 10-LAYER OPERATIONAL MAP */}
      {subTab === 'map' && (
        <ChennaiOperationalMap
          mapLayers={mapLayers}
          riskData={riskData}
          dispatchData={dispatchData}
          facilities={overview?.facilities || []}
          depots={overview?.depots || []}
          unavailableDepots={unavailableDepots}
          onTriggerWhatIf={(scale) => {
            setRainfallScale(scale);
            void runAnalysis(selectedScenario, scale, closedRoads, unavailableDepots);
          }}
        />
      )}

      {/* SUB-TAB 1B: 3D GIS DIGITAL TWIN (15 GCC ZONES) */}
      {subTab === 'twin3d' && (
        <Chennai3DDigitalTwin
          riskData={riskData}
          dispatchData={dispatchData}
          mapLayers={mapLayers}
          facilities={overview?.facilities || []}
          depots={overview?.depots || []}
          unavailableDepots={unavailableDepots}
        />
      )}

      {/* SUB-TAB 2: PRIORITY RISK ENGINE */}
      {subTab === 'risk' && riskData && (
        <div className="bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Chennai 6-Zone Priority Risk Ranking ({riskData.scenario_name})
              </h2>
              <p className="text-[11px] text-[#8FA2B8]">
                Model: RandomForest (v{riskData.model_version}) + Layer-2 Hybrid Vulnerability & Infrastructure Stress · Latency: {riskData.inference_latency_ms} ms
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#243245] text-[10px] font-mono uppercase text-[#8FA2B8]">
                  <th className="py-2 px-2">Rank</th>
                  <th className="py-2 px-2">Zone</th>
                  <th className="py-2 px-2">Elev (m)</th>
                  <th className="py-2 px-2">Depth (cm)</th>
                  <th className="py-2 px-2">Exposed %</th>
                  <th className="py-2 px-2">Road Access</th>
                  <th className="py-2 px-2">ML Forecast (t+30)</th>
                  <th className="py-2 px-2">Hybrid Score</th>
                  <th className="py-2 px-2">Class</th>
                  <th className="py-2 px-2">Top Drivers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2A3A]">
                {riskData.zones.map((z) => (
                  <tr key={z.zone_id} className="hover:bg-[#162030]">
                    <td className="py-2.5 px-2 font-mono font-bold text-white">#{z.priority_rank}</td>
                    <td className="py-2.5 px-2">
                      <div className="font-semibold text-white">{z.zone_name}</div>
                      <div className="text-[10px] text-[#8FA2B8] font-mono">
                        {z.zone_id} · Wards {z.sample_wards.join(', ')}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-mono">{z.elevation_m} m</td>
                    <td className="py-2.5 px-2 font-mono text-sky-300">{z.flood_depth_cm} cm</td>
                    <td className="py-2.5 px-2 font-mono">{z.population_exposure_pct}%</td>
                    <td className="py-2.5 px-2 font-mono">{z.road_accessibility_pct}%</td>
                    <td className="py-2.5 px-2 font-mono text-amber-300">{z.predicted_future_impact.toFixed(1)}</td>
                    <td className="py-2.5 px-2 font-mono font-bold text-white">{z.current_risk_score.toFixed(1)}</td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                          RISK_BADGE_CLASS[z.risk_classification] || RISK_BADGE_CLASS.MODERATE
                        }`}
                      >
                        {z.risk_classification}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-[10px] text-[#A3B2C5]">
                      {z.main_contributing_factors
                        .slice(0, 2)
                        .map((f) => `${f.feature} (${f.value})`)
                        .join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: DISPATCH & REROUTING */}
      {subTab === 'dispatch' && dispatchData && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Navigation className="w-4 h-4 text-sky-400" />
              Dijkstra Flood-Aware Route Intelligence (Depots → Zones)
            </h2>
            <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
              {dispatchData.routes.map((rt) => (
                <div
                  key={`${rt.depot_id}-${rt.zone_id}`}
                  className={`p-2.5 rounded-lg border text-xs ${
                    !rt.accessible
                      ? 'bg-rose-500/10 border-rose-500/40'
                      : rt.rerouted
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#0B111A] border-[#1E2A3A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-white">
                      {rt.depot_id.replace('CHN_DEPOT_', '')} → {rt.zone_id}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      {rt.rerouted && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">
                          REROUTED (+{rt.delay_min}m)
                        </span>
                      )}
                      <span className={rt.accessible ? 'text-emerald-300' : 'text-rose-300'}>
                        {rt.accessible ? `${rt.travel_time_min} min` : 'BLOCKED'}
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-[#8FA2B8] font-mono mt-1">
                    Path: {rt.node_path.length ? rt.node_path.join(' → ') : 'No accessible corridor'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-400" />
              MILP Optimized Resource Allocations ({dispatchData.allocations.length})
            </h2>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#243245] text-[10px] font-mono uppercase text-[#8FA2B8]">
                    <th className="py-2 px-2">Depot</th>
                    <th className="py-2 px-2">Zone</th>
                    <th className="py-2 px-2">Resource</th>
                    <th className="py-2 px-2">Qty</th>
                    <th className="py-2 px-2">ETA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2A3A]">
                  {dispatchData.allocations.map((a, idx) => (
                    <tr key={`${a.depot_id}-${a.zone_id}-${a.resource_id}-${idx}`}>
                      <td className="py-2 px-2 font-mono text-[11px]">
                        {a.depot_id.replace('CHN_DEPOT_', '')}
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px] text-sky-300">{a.zone_id}</td>
                      <td className="py-2 px-2">{a.resource_id}</td>
                      <td className="py-2 px-2 font-mono font-bold text-white">{a.quantity}</td>
                      <td className="py-2 px-2 font-mono text-[11px]">
                        {a.travel_time_min}m {a.rerouted ? '(Detour)' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {dbSources.length > 0 && (
            <div className="bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white">
                Complete 10-Section Official Chennai Source Registry ({dbSources.length} Datasets)
              </h2>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#243245] text-[10px] font-mono uppercase text-[#8FA2B8]">
                      <th className="py-2 px-2">Section</th>
                      <th className="py-2 px-2">Dataset</th>
                      <th className="py-2 px-2">Agency</th>
                      <th className="py-2 px-2">Protocol / CRS</th>
                      <th className="py-2 px-2">DB Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2A3A]">
                    {dbSources.map((s) => (
                      <tr key={s.dataset_id}>
                        <td className="py-2 px-2 text-[10px] font-mono text-[#8FA2B8]">{s.section}</td>
                        <td className="py-2 px-2">
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sky-300 hover:underline font-medium"
                          >
                            {s.name}
                          </a>
                        </td>
                        <td className="py-2 px-2 text-[#A3B2C5]">{s.source_agency}</td>
                        <td className="py-2 px-2 font-mono text-[10px]">
                          {s.protocol} · {s.crs}
                        </td>
                        <td className="py-2 px-2 font-mono text-[10px]">
                          <span
                            className={
                              s.extraction_status === 'EXTRACTED_LIVE'
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }
                          >
                            {s.extraction_status}
                            {s.extracted_records > 0 ? ` (${s.extracted_records})` : ''}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: MODEL EVALUATION & COMPARISON */}
      {subTab === 'evaluation' && benchmarkData && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#111824] border border-rose-500/30 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-rose-300">Baseline Method</span>
                <XCircle className="w-4 h-4 text-rose-400" />
              </div>
              <h3 className="text-sm font-semibold text-white">{benchmarkData.baseline.method}</h3>
              <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Fulfillment</div>
                  <div className="text-base font-bold text-rose-300">
                    {benchmarkData.baseline.demand_fulfillment_pct}%
                  </div>
                </div>
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Top-2 Critical Unmet</div>
                  <div className="text-base font-bold text-rose-300">
                    {benchmarkData.baseline.top2_critical_unmet_units} units
                  </div>
                </div>
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Blocked Failures</div>
                  <div className="text-base font-bold text-amber-300">
                    {benchmarkData.baseline.blocked_dispatch_failures} corridors
                  </div>
                </div>
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Mean Travel Time</div>
                  <div className="text-base font-bold text-white">
                    {benchmarkData.baseline.mean_travel_time_min ?? '—'} min
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#111824] border border-emerald-500/40 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-emerald-300">CrisisGrid Engine</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <h3 className="text-sm font-semibold text-white">{benchmarkData.crisisgrid.method}</h3>
              <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Fulfillment</div>
                  <div className="text-base font-bold text-emerald-300">
                    {benchmarkData.crisisgrid.demand_fulfillment_pct}%
                  </div>
                </div>
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Top-2 Critical Unmet</div>
                  <div className="text-base font-bold text-emerald-300">
                    {benchmarkData.crisisgrid.top2_critical_unmet_units} units
                  </div>
                </div>
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Rerouted Corridors</div>
                  <div className="text-base font-bold text-sky-300">
                    {benchmarkData.crisisgrid.rerouted_corridors_count} active
                  </div>
                </div>
                <div className="bg-[#0B111A] p-2.5 rounded-lg">
                  <div className="text-[10px] text-[#8FA2B8]">Mean Travel / Solve</div>
                  <div className="text-base font-bold text-white">
                    {benchmarkData.crisisgrid.mean_travel_time_min ?? '—'}m ({benchmarkData.crisisgrid.solve_latency_ms}ms)
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              Cross-City Generalization: Varuna (Synthetic) vs. Chennai (Real-World Pilot)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#0B111A] border border-[#1E2A3A] rounded-lg p-3">
                <div className="text-[10px] font-mono text-amber-300 uppercase">Varuna Simulation Lab</div>
                <div className="text-[#D1D9E6] mt-1">
                  {benchmarkData.varuna_vs_chennai_comparison.varuna_environment}
                </div>
              </div>
              <div className="bg-[#0B111A] border border-[#1E2A3A] rounded-lg p-3">
                <div className="text-[10px] font-mono text-sky-300 uppercase">Chennai Real-World Pilot</div>
                <div className="text-[#D1D9E6] mt-1">
                  {benchmarkData.varuna_vs_chennai_comparison.chennai_environment}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-[#8FA2B8]">Calibration Findings</div>
              <ul className="list-disc list-inside text-xs text-[#C4D0DF] space-y-1">
                {benchmarkData.varuna_vs_chennai_comparison.calibration_findings.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: DATABASE & PROVENANCE */}
      {subTab === 'database' && overview && (
        <div className="space-y-4">
          {dbSummary && (
            <div className="bg-[#111824] border border-sky-500/30 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Persistent Chennai SQLite Geodatabase (`chennai_crisisgrid.db`)
                </h2>
                <span className="text-[11px] font-mono text-sky-300">
                  {dbSummary.total_catalogued_sources} Official Sources Indexed
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                {Object.entries(dbSummary.table_counts).map(([tbl, cnt]) => (
                  <div key={tbl} className="bg-[#0B111A] border border-[#1E2A3A] rounded-lg p-2">
                    <div className="text-[10px] font-mono text-[#8FA2B8] truncate">{tbl}</div>
                    <div className="text-sm font-bold text-white font-mono mt-0.5">{cnt}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              CRISISGRID_CHENNAI_DATABASE — 9-Category Logical Architecture
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {overview.database_schema.map((cat) => (
                <div
                  key={cat.category_id}
                  className="bg-[#0B111A] border border-[#1E2A3A] rounded-lg p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-sky-300">
                      {cat.category_id}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/15 text-emerald-300">
                      {cat.pilot_status}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white">{cat.name}</div>
                  <div className="text-[10px] text-[#8FA2B8]">{cat.primary_source}</div>
                  <div className="text-[10px] font-mono text-[#64748B] truncate">
                    {cat.tables.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Priority 15 Chennai Datasets & Provenance Registry
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#243245] text-[10px] font-mono uppercase text-[#8FA2B8]">
                    <th className="py-2 px-2">#</th>
                    <th className="py-2 px-2">Dataset</th>
                    <th className="py-2 px-2">Source Agency</th>
                    <th className="py-2 px-2">CRS</th>
                    <th className="py-2 px-2">Vintage</th>
                    <th className="py-2 px-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2A3A]">
                  {overview.priority_datasets.map((ds) => (
                    <tr key={ds.dataset_id}>
                      <td className="py-2 px-2 font-mono text-[#8FA2B8]">{ds.priority}</td>
                      <td className="py-2 px-2 font-semibold text-white">{ds.dataset_name}</td>
                      <td className="py-2 px-2 text-[#A3B2C5]">{ds.source_agency}</td>
                      <td className="py-2 px-2 font-mono text-[11px]">{ds.coordinate_reference_system}</td>
                      <td className="py-2 px-2 font-mono">{ds.observation_year}</td>
                      <td className="py-2 px-2 font-mono text-[10px] text-sky-300">
                        {ds.verification_status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {dbSources.length > 0 && (
            <div className="bg-[#111824] border border-[#243245] rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-semibold text-white">
                Complete 10-Section Official Chennai Source Registry ({dbSources.length} Datasets)
              </h2>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#243245] text-[10px] font-mono uppercase text-[#8FA2B8]">
                      <th className="py-2 px-2">Section</th>
                      <th className="py-2 px-2">Dataset</th>
                      <th className="py-2 px-2">Agency</th>
                      <th className="py-2 px-2">Protocol / CRS</th>
                      <th className="py-2 px-2">DB Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2A3A]">
                    {dbSources.map((s) => (
                      <tr key={s.dataset_id}>
                        <td className="py-2 px-2 text-[10px] font-mono text-[#8FA2B8]">{s.section}</td>
                        <td className="py-2 px-2">
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sky-300 hover:underline font-medium"
                          >
                            {s.name}
                          </a>
                        </td>
                        <td className="py-2 px-2 text-[#A3B2C5]">{s.source_agency}</td>
                        <td className="py-2 px-2 font-mono text-[10px]">
                          {s.protocol} · {s.crs}
                        </td>
                        <td className="py-2 px-2 font-mono text-[10px]">
                          <span
                            className={
                              s.extraction_status === 'EXTRACTED_LIVE'
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }
                          >
                            {s.extraction_status}
                            {s.extracted_records > 0 ? ` (${s.extracted_records})` : ''}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
