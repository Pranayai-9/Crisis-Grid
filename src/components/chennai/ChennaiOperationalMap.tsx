import React, { useMemo, useState } from 'react';
import {
  Layers,
  Sun,
  Moon,
  WifiOff,
  Waves,
  Building2,
  Truck,
  SlidersHorizontal,
  Info,
  Clock,
  Hexagon,
  Map as MapIcon,
} from 'lucide-react';
import {
  ChennaiDepot,
  ChennaiDispatchResponse,
  ChennaiFacility,
  ChennaiMapLayersResponse,
  ChennaiRiskResponse,
} from '../../services/chennaiApi';

export type MapMode = 'FLOOD_INTELLIGENCE' | 'INFRASTRUCTURE_INTELLIGENCE' | 'EMERGENCY_OPERATIONS';

interface LayerState {
  baseGeography: boolean;
  terrainElevation: boolean;
  hydrologyNetwork: boolean;
  floodInundation: boolean;
  transportation: boolean;
  infrastructure: boolean;
  telemetry: boolean;
  incidents: boolean;
  resourceDeployment: boolean;
  operationalOverlay: boolean;
}

interface InspectedAsset {
  kind: string;
  title: string;
  subtitle: string;
  metrics: Array<{ label: string; value: string }>;
  source: string;
}

interface ChennaiOperationalMapProps {
  mapLayers: ChennaiMapLayersResponse | null;
  riskData: ChennaiRiskResponse | null;
  dispatchData: ChennaiDispatchResponse | null;
  facilities: ChennaiFacility[];
  depots: ChennaiDepot[];
  unavailableDepots: string[];
  onTriggerWhatIf?: (rainfallScale: number) => void;
}

const MODE_PRESETS: Record<MapMode, Partial<LayerState>> = {
  FLOOD_INTELLIGENCE: {
    baseGeography: true,
    terrainElevation: true,
    hydrologyNetwork: true,
    floodInundation: true,
    transportation: false,
    infrastructure: false,
    telemetry: true,
    incidents: true,
    resourceDeployment: false,
    operationalOverlay: true,
  },
  INFRASTRUCTURE_INTELLIGENCE: {
    baseGeography: true,
    terrainElevation: false,
    hydrologyNetwork: true,
    floodInundation: true,
    transportation: true,
    infrastructure: true,
    telemetry: false,
    incidents: false,
    resourceDeployment: false,
    operationalOverlay: false,
  },
  EMERGENCY_OPERATIONS: {
    baseGeography: true,
    terrainElevation: false,
    hydrologyNetwork: true,
    floodInundation: true,
    transportation: true,
    infrastructure: true,
    telemetry: true,
    incidents: true,
    resourceDeployment: true,
    operationalOverlay: true,
  },
};

export const ChennaiOperationalMap: React.FC<ChennaiOperationalMapProps> = ({
  mapLayers,
  riskData,
  dispatchData,
  facilities,
  depots,
  unavailableDepots,
  onTriggerWhatIf,
}) => {
  const [mapMode, setMapMode] = useState<MapMode>('EMERGENCY_OPERATIONS');
  const [theme, setTheme] = useState<'DARK' | 'LIGHT'>('DARK');
  const [lowBandwidth, setLowBandwidth] = useState<boolean>(false);

  // Separate controls for Ward Choropleth vs. Incident/Sensor Hexbin
  const [showChoropleth, setShowChoropleth] = useState<boolean>(true);
  const [showHexbin, setShowHexbin] = useState<boolean>(false);

  // 10-layer toggle state
  const [layers, setLayers] = useState<LayerState>({
    baseGeography: true,
    terrainElevation: true,
    hydrologyNetwork: true,
    floodInundation: true,
    transportation: true,
    infrastructure: true,
    telemetry: true,
    incidents: true,
    resourceDeployment: true,
    operationalOverlay: true,
  });

  // Separate What-If Reservoir Simulator & Time-Slider
  const [whatIfReservoir, setWhatIfReservoir] = useState<string>('Chembarambakkam');
  const [whatIfGateCusecs, setWhatIfGateCusecs] = useState<number>(18000);
  const [simMinutes, setSimMinutes] = useState<number>(35);
  const [inspected, setInspected] = useState<InspectedAsset | null>(null);

  const applyMode = (mode: MapMode) => {
    setMapMode(mode);
    setLayers((prev) => ({ ...prev, ...MODE_PRESETS[mode] }));
  };

  const toggleLayer = (key: keyof LayerState) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isDark = theme === 'DARK';

  // Projection covering the South-Central Chennai / Adyar-Velachery Pilot Corridor
  const project = useMemo(() => {
    const minLat = 12.965;
    const maxLat = 13.060;
    const minLon = 80.188;
    const maxLon = 80.285;
    const w = 860;
    const h = 520;
    const pad = 28;
    return (lat: number, lon: number) => ({
      x: pad + ((lon - minLon) / (maxLon - minLon)) * (w - 2 * pad),
      y: h - pad - ((lat - minLat) / (maxLat - minLat)) * (h - 2 * pad),
    });
  }, []);

  const nodeLookup = useMemo(() => {
    const map: Record<string, { lat: number; lon: number; label: string }> = {};
    (dispatchData?.nodes || []).forEach((n) => {
      map[n.node_id] = { lat: n.lat, lon: n.lon, label: n.label };
    });
    return map;
  }, [dispatchData]);

  // Single-hue blue ramp for flood inundation depth (no green!)
  const getBlueRampColor = (depthCm: number): { fill: string; opacity: number; label: string } => {
    const timeFactor = 0.75 + (simMinutes / 120) * 0.45 + (whatIfGateCusecs / 35000) * 0.25;
    const effCm = depthCm * timeFactor;
    if (effCm >= 100) {
      return { fill: '#1E3A8A', opacity: 0.56, label: 'Severe (> 1.0 m)' };
    }
    if (effCm >= 50) {
      return { fill: '#2563EB', opacity: 0.44, label: 'Knee-Deep (0.5–1.0 m)' };
    }
    return { fill: '#38BDF8', opacity: 0.30, label: 'Ankle-Deep (< 0.5 m)' };
  };

  // Dynamic waterway color based on Adyar river stage / What-If release
  const waterwayColor = useMemo(() => {
    const stage = (riskData?.adyar_river_stage_pct ?? 70) + (whatIfGateCusecs > 22000 ? 18 : 0);
    if (stage >= 90) return '#EF4444'; // Overflow / Sluice Release
    if (stage >= 72) return '#F59E0B'; // Warning
    return '#22D3EE'; // Normal Cyan
  }, [riskData, whatIfGateCusecs]);

  const approvedRoutePairs = useMemo(() => {
    const set = new Set<string>();
    (dispatchData?.allocations || []).forEach((a) => {
      for (let i = 0; i < a.node_path.length - 1; i++) {
        set.add(`${a.node_path[i]}->${a.node_path[i + 1]}`);
        set.add(`${a.node_path[i + 1]}->${a.node_path[i]}`);
      }
    });
    return set;
  }, [dispatchData]);

  const reroutedPairs = useMemo(() => {
    const set = new Set<string>();
    (dispatchData?.routes || [])
      .filter((r) => r.rerouted && r.accessible)
      .forEach((r) => {
        for (let i = 0; i < r.node_path.length - 1; i++) {
          set.add(`${r.node_path[i]}->${r.node_path[i + 1]}`);
          set.add(`${r.node_path[i + 1]}->${r.node_path[i]}`);
        }
      });
    return set;
  }, [dispatchData]);

  const bgPanel = isDark ? 'bg-[#0D141F] border-[#223044] text-[#EAF1F8]' : 'bg-white border-slate-300 text-slate-900';
  const bgSub = isDark ? 'bg-[#080D14] border-[#1B2738]' : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-[#8FA2B8]' : 'text-slate-600';

  return (
    <div className="space-y-3">
      {/* Top Map Mode & Style Bar */}
      <div className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${bgPanel}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'FLOOD_INTELLIGENCE', label: 'Mode A · Flood Intelligence', icon: Waves },
              { id: 'INFRASTRUCTURE_INTELLIGENCE', label: 'Mode B · Infrastructure', icon: Building2 },
              { id: 'EMERGENCY_OPERATIONS', label: 'Mode C · Emergency Ops', icon: Truck },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = mapMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => applyMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-500/20 text-sky-400 border-sky-500/60 font-semibold'
                    : isDark
                    ? 'bg-[#080D14] text-[#A3B2C5] border-[#223044] hover:text-white'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Separate Ward Choropleth, Hexbin, Theme, Low-Bandwidth Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowChoropleth((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border flex items-center gap-1 cursor-pointer ${
              showChoropleth
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                : `${bgSub} ${mutedText}`
            }`}
          >
            <MapIcon className="w-3 h-3" />
            Ward Choropleth
          </button>

          <button
            type="button"
            onClick={() => setShowHexbin((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border flex items-center gap-1 cursor-pointer ${
              showHexbin
                ? 'bg-violet-500/20 text-violet-300 border-violet-500/50'
                : `${bgSub} ${mutedText}`
            }`}
          >
            <Hexagon className="w-3 h-3" />
            Incident Hexbin
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'DARK' ? 'LIGHT' : 'DARK'))}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border flex items-center gap-1 cursor-pointer ${bgSub}`}
          >
            {isDark ? <Sun className="w-3 h-3 text-amber-400" /> : <Moon className="w-3 h-3 text-slate-700" />}
            {isDark ? 'Positron Light' : 'Dark Matter'}
          </button>

          <button
            type="button"
            onClick={() => setLowBandwidth((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border flex items-center gap-1 cursor-pointer ${
              lowBandwidth ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' : bgSub
            }`}
          >
            <WifiOff className="w-3 h-3" />
            Low-Bandwidth {lowBandwidth ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* 3-Column Command Dashboard: MAP LAYERS (Left) | CHENNAI GIS MAP (Center) | LIVE INTELLIGENCE & INSPECTOR (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* LEFT: 10-LAYER ARCHITECTURE */}
        <div className={`xl:col-span-2 rounded-xl border p-3 space-y-2 ${bgPanel}`}>
          <div className="text-[10px] font-mono uppercase tracking-wider text-sky-400 flex items-center gap-1.5 pb-1 border-b border-current/10">
            <Layers className="w-3.5 h-3.5" />
            Map Layers (10)
          </div>
          {(
            [
              ['baseGeography', '1. Base Geography'],
              ['terrainElevation', '2. Terrain & DEM'],
              ['hydrologyNetwork', '3. Hydrological Net'],
              ['floodInundation', '4. Flood Inundation'],
              ['transportation', '5. Roads & Bridges'],
              ['infrastructure', '6. Critical Facilities'],
              ['telemetry', '7. Telemetry Sensors'],
              ['incidents', '8. Active Incidents'],
              ['resourceDeployment', '9. Resource Dispatch'],
              ['operationalOverlay', '10. Intel Overlays'],
            ] as Array<[keyof LayerState, string]>
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2 text-[11px] cursor-pointer select-none py-0.5"
            >
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={() => toggleLayer(key)}
                className="accent-sky-400 cursor-pointer"
              />
              <span className={layers[key] ? '' : mutedText}>{label}</span>
            </label>
          ))}

          {/* Compact Legend */}
          <div className={`pt-2 mt-2 border-t border-current/10 space-y-1 text-[10px] font-mono ${mutedText}`}>
            <div className="font-semibold text-sky-400">BLUE-RAMP DEPTH</div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#38BDF8] inline-block" /> &lt;0.5m Ankle
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB] inline-block" /> 0.5–1m Knee
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1E3A8A] inline-block" /> &gt;1.0m Severe
            </div>
            <div className="font-semibold text-sky-400 pt-1">ROADS & ROUTES</div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#94A3B8] inline-block" /> Open Arterial
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#F59E0B] inline-block" /> Congested
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#EF4444] inline-block" /> Blocked
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#22D3EE] inline-block" /> Approved Dispatch
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-b-2 border-dashed border-[#A855F7] inline-block" /> Alt Detour
            </div>
          </div>
        </div>

        {/* CENTER: CHENNAI GIS MAP CANVAS + TIME SLIDER */}
        <div className={`xl:col-span-7 rounded-xl border p-3 flex flex-col gap-2.5 ${bgPanel}`}>
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="font-semibold">
              {isDark ? 'DARK MATTER BASEMAP' : 'POSITRON LIGHT BASEMAP'} · GCC GIS + ADYAR PILOT
            </span>
            <span className={mutedText}>
              {mapLayers?.gcc_wards.length ?? 0} GCC Wards · {mapLayers?.gcc_centrelines.length ?? 0} Road Segments
            </span>
          </div>

          <svg
            viewBox="0 0 860 520"
            className={`w-full h-auto rounded-lg border ${
              isDark ? 'bg-[#070B10] border-[#1B2738]' : 'bg-[#F1F5F9] border-slate-300'
            }`}
          >
            <defs>
              {!lowBandwidth && (
                <filter id="chennaiGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              )}
              <pattern id="marshHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="8" stroke="#0284C7" strokeWidth="1" strokeOpacity="0.25" />
              </pattern>
            </defs>

            {/* Layer 1: Base Geography — Muted Grayscale Grid + Real GCC Ward Boundaries + Centrelines */}
            {layers.baseGeography && (
              <g>
                {/* Real GCC Road Centrelines (muted) */}
                {(mapLayers?.gcc_centrelines || []).map((line, idx) => {
                  const d = line
                    .map(([lon, lat], i) => {
                      const p = project(lat, lon);
                      return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <path
                      key={`cl-${idx}`}
                      d={d}
                      fill="none"
                      stroke={isDark ? '#1E293B' : '#CBD5E1'}
                      strokeWidth={0.7}
                      strokeOpacity={0.6}
                    />
                  );
                })}

                {/* Real GCC Ward Polygons */}
                {(mapLayers?.gcc_wards || []).map((w, idx) => {
                  const ring = w.rings[0] || [];
                  if (!ring.length) return null;
                  const pts = ring
                    .map(([lon, lat]) => {
                      const p = project(lat, lon);
                      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={`ward-${idx}`}
                      points={pts}
                      fill={isDark ? '#0F172A' : '#E2E8F0'}
                      fillOpacity={0.22}
                      stroke={isDark ? '#334155' : '#94A3B8'}
                      strokeWidth={0.8}
                    />
                  );
                })}
              </g>
            )}

            {/* Layer 2: Subtle Terrain & Low-Lying Basin Tint (Velachery / Pallikaranai Marsh / Saidapet) */}
            {layers.terrainElevation && (
              <g>
                {(() => {
                  const vel = project(12.978, 80.219);
                  const sai = project(13.021, 80.223);
                  return (
                    <>
                      <ellipse
                        cx={vel.x}
                        cy={vel.y + 12}
                        rx={110}
                        ry={68}
                        fill="url(#marshHatch)"
                        stroke="#0EA5E9"
                        strokeOpacity={0.25}
                        strokeDasharray="4 3"
                      />
                      <text x={vel.x} y={vel.y + 68} textAnchor="middle" fill={isDark ? '#64748B' : '#475569'} fontSize="9" fontFamily="monospace">
                        Low-Lying Basin (&lt;5m MSL) · Pallikaranai / Velachery
                      </text>
                      <ellipse
                        cx={sai.x}
                        cy={sai.y}
                        rx={75}
                        ry={42}
                        fill={isDark ? '#0EA5E9' : '#38BDF8'}
                        fillOpacity={0.07}
                      />
                    </>
                  );
                })()}
              </g>
            )}

            {/* Layer 3: Permanent Hydrological Network (Adyar, Cooum, Buckingham Canal) */}
            {layers.hydrologyNetwork && (
              <g filter={!lowBandwidth ? 'url(#chennaiGlow)' : undefined}>
                {(mapLayers?.waterways || []).map((ww) => {
                  const pts = ww.coords.map(([lat, lon]) => project(lat, lon));
                  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                  return (
                    <g key={ww.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={ww.type === 'CANAL' ? '#06B6D4' : waterwayColor}
                        strokeWidth={ww.type === 'CANAL' ? 2.2 : 4}
                        strokeDasharray={ww.type === 'CANAL' ? '5 3' : undefined}
                        strokeOpacity={0.9}
                      />
                      {pts[2] && (
                        <text
                          x={pts[2].x}
                          y={pts[2].y - 8}
                          fill={ww.type === 'CANAL' ? '#22D3EE' : waterwayColor}
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          {ww.name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            )}

            {/* Layer 4: Flood Inundation (Single-Hue Blue Ramp Polygons — NO GREEN) */}
            {layers.floodInundation &&
              (riskData?.zones || []).map((z) => {
                const p = project(z.lat, z.lon);
                const ramp = getBlueRampColor(z.flood_depth_cm);
                const radius = 34 + Math.min(28, z.flood_depth_cm * 0.16);
                return (
                  <g
                    key={`inund-${z.zone_id}`}
                    className="cursor-pointer"
                    onClick={() =>
                      setInspected({
                        kind: 'FLOOD ZONE',
                        title: z.zone_name,
                        subtitle: `${z.zone_id} · ${z.gcc_zone}`,
                        metrics: [
                          { label: 'Flood Depth', value: `${z.flood_depth_cm} cm (${ramp.label})` },
                          { label: 'Priority Rank', value: `#${z.priority_rank} (${z.risk_classification})` },
                          { label: 'Exposed Pop', value: `${z.population_exposure_pct}%` },
                          { label: 'Road Access', value: `${z.road_accessibility_pct}%` },
                        ],
                        source: 'GCC Wards + CrisisGrid ML/Hybrid Engine',
                      })
                    }
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={radius}
                      fill={ramp.fill}
                      fillOpacity={ramp.opacity}
                      stroke="#60A5FA"
                      strokeOpacity={0.45}
                      strokeWidth={1}
                    />
                  </g>
                );
              })}

            {/* Layer 10A: Ward Choropleth Overlay (Aggregated Zone Metrics) */}
            {layers.operationalOverlay &&
              showChoropleth &&
              (riskData?.zones || []).map((z) => {
                const p = project(z.lat, z.lon);
                return (
                  <g key={`choro-${z.zone_id}`}>
                    <rect
                      x={p.x - 42}
                      y={p.y - 26}
                      width={84}
                      height={16}
                      rx={3}
                      fill={isDark ? '#0B111A' : '#FFFFFF'}
                      fillOpacity={0.85}
                      stroke={z.priority_rank <= 2 ? '#EF4444' : '#38BDF8'}
                      strokeWidth={1}
                    />
                    <text
                      x={p.x}
                      y={p.y - 15}
                      textAnchor="middle"
                      fill={isDark ? '#F8FAFC' : '#0F172A'}
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      #{z.priority_rank} {z.zone_id} · {z.current_risk_score.toFixed(0)}
                    </text>
                  </g>
                );
              })}

            {/* Layer 10B: Incident/Sensor Hexbin Overlay (Separate Control) */}
            {layers.operationalOverlay &&
              showHexbin &&
              (riskData?.zones || []).map((z) => {
                const p = project(z.lat, z.lon);
                const r = 18;
                const hexPts = Array.from({ length: 6 }, (_, i) => {
                  const angle = (Math.PI / 3) * i;
                  return `${(p.x + r * Math.cos(angle)).toFixed(1)},${(p.y + r * Math.sin(angle)).toFixed(1)}`;
                }).join(' ');
                return (
                  <g key={`hex-${z.zone_id}`}>
                    <polygon
                      points={hexPts}
                      fill="#A855F7"
                      fillOpacity={0.28}
                      stroke="#C084FC"
                      strokeWidth={1.5}
                    />
                    <text
                      x={p.x}
                      y={p.y + 3}
                      textAnchor="middle"
                      fill="#F3E8FF"
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {z.active_incidents} INC
                    </text>
                  </g>
                );
              })}

            {/* Layer 5: Transportation (Roads, Bridges, Subways, Approved Cyan & Alt Violet Routes) */}
            {layers.transportation &&
              (dispatchData?.road_edges || []).map((edge) => {
                const n1 = nodeLookup[edge.start_node];
                const n2 = nodeLookup[edge.end_node];
                if (!n1 || !n2) return null;
                const p1 = project(n1.lat, n1.lon);
                const p2 = project(n2.lat, n2.lon);
                const pairKey = `${edge.start_node}->${edge.end_node}`;
                const isApproved = layers.resourceDeployment && approvedRoutePairs.has(pairKey);
                const isAlt = layers.resourceDeployment && reroutedPairs.has(pairKey);

                let stroke = isDark ? '#94A3B8' : '#64748B'; // Open = muted grey
                let width = 2;
                let dash: string | undefined;

                if (edge.accessibility_status === 'INACCESSIBLE') {
                  stroke = '#EF4444'; // Blocked = Red
                  width = 3;
                  dash = '4 3';
                } else if (isAlt) {
                  stroke = '#A855F7'; // Alternative proposed route = Dashed Violet
                  width = 3.2;
                  dash = '6 3';
                } else if (isApproved) {
                  stroke = '#22D3EE'; // Approved emergency route = Bright Cyan
                  width = 3.4;
                } else if (edge.accessibility_status === 'CAUTION') {
                  stroke = '#F59E0B'; // Congested / Waterlogged = Amber
                  width = 2.6;
                }

                return (
                  <g
                    key={edge.road_id}
                    className="cursor-pointer"
                    onClick={() =>
                      setInspected({
                        kind: edge.road_type,
                        title: edge.road_name,
                        subtitle: `${edge.road_id} · Zone ${edge.zone_id}`,
                        metrics: [
                          { label: 'Status', value: `${edge.accessibility_status} (${edge.disruption_status})` },
                          { label: 'Water Depth', value: `${edge.current_water_depth_cm} / ${edge.max_operational_water_depth_cm} cm max` },
                          { label: 'Travel Time', value: edge.current_travel_time_min ? `${edge.current_travel_time_min} min` : 'CLOSED' },
                          { label: 'Length', value: `${edge.road_length_km} km` },
                        ],
                        source: 'GCC GIS CentreLine / Bridges / Subways',
                      })
                    }
                  >
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={stroke}
                      strokeWidth={width}
                      strokeDasharray={dash}
                    />
                    {edge.road_type === 'BRIDGE' && (
                      <rect
                        x={(p1.x + p2.x) / 2 - 4}
                        y={(p1.y + p2.y) / 2 - 4}
                        width={8}
                        height={8}
                        fill={edge.accessibility_status === 'INACCESSIBLE' ? '#EF4444' : '#38BDF8'}
                        stroke="#070B10"
                        strokeWidth={1.2}
                      />
                    )}
                    {edge.road_type === 'SUBWAY' && (
                      <polygon
                        points={`${(p1.x + p2.x) / 2},${(p1.y + p2.y) / 2 - 5} ${(p1.x + p2.x) / 2 + 5},${(p1.y + p2.y) / 2 + 4} ${(p1.x + p2.x) / 2 - 5},${(p1.y + p2.y) / 2 + 4}`}
                        fill={edge.accessibility_status === 'INACCESSIBLE' ? '#EF4444' : '#F59E0B'}
                        stroke="#070B10"
                        strokeWidth={1}
                      />
                    )}
                  </g>
                );
              })}

            {/* Layer 6: Critical Infrastructure (Shape + Color Encoded) */}
            {layers.infrastructure && (
              <g>
                {facilities.map((fac) => {
                  const p = project(fac.lat, fac.lon);
                  const isHosp = fac.facility_type === 'HOSPITAL' || fac.facility_type === 'HEALTH_CENTRE';
                  const isFire = fac.facility_type === 'FIRE_STATION';
                  return (
                    <g
                      key={fac.facility_id}
                      className="cursor-pointer"
                      onClick={() =>
                        setInspected({
                          kind: fac.facility_type,
                          title: fac.name,
                          subtitle: `${fac.ownership} · ${fac.zone_id}`,
                          metrics: [
                            { label: 'Operational State', value: fac.operational_state_type },
                            { label: 'Location Verified', value: fac.location_verified ? 'Yes (Public Registry)' : 'No' },
                            ...(fac.available_beds !== undefined
                              ? [{ label: 'Hypothetical Beds', value: `${fac.available_beds} / ${fac.total_beds}` }]
                              : []),
                            ...(fac.capacity !== undefined
                              ? [{ label: 'Relief Capacity', value: `${fac.capacity} people` }]
                              : []),
                          ],
                          source: fac.source,
                        })
                      }
                    >
                      {isHosp ? (
                        /* Medical Cross Marker */
                        <g transform={`translate(${p.x}, ${p.y})`}>
                          <circle r={7} fill="#0F172A" stroke="#38BDF8" strokeWidth={1.5} />
                          <path d="M -3.5 0 H 3.5 M 0 -3.5 V 3.5" stroke="#38BDF8" strokeWidth={2} />
                        </g>
                      ) : isFire ? (
                        /* Fire Station Triangle */
                        <polygon
                          points={`${p.x},${p.y - 7} ${p.x + 6},${p.y + 5} ${p.x - 6},${p.y + 5}`}
                          fill="#F97316"
                          stroke="#0F172A"
                          strokeWidth={1.2}
                        />
                      ) : (
                        /* Shelter Distinctive Circle */
                        <circle cx={p.x} cy={p.y} r={6} fill="#10B981" stroke="#0F172A" strokeWidth={1.5} />
                      )}
                    </g>
                  );
                })}

                {/* Depots = Square Markers */}
                {depots.map((d) => {
                  const p = project(d.lat, d.lon);
                  const off = unavailableDepots.includes(d.depot_id);
                  return (
                    <g
                      key={d.depot_id}
                      className="cursor-pointer"
                      onClick={() =>
                        setInspected({
                          kind: 'STAGING DEPOT (HYPOTHETICAL)',
                          title: d.name,
                          subtitle: `${d.depot_id} · ${d.zone_id}`,
                          metrics: [
                            { label: 'Status', value: off ? 'OFFLINE' : 'ACTIVE' },
                            { label: 'Inventory Type', value: d.inventory_status },
                            { label: 'Rescue Boats', value: `${d.stock.rescue_boats ?? 0}` },
                            { label: 'Ambulances', value: `${d.stock.ambulances ?? 0}` },
                          ],
                          source: 'Controlled Pilot Staging Hub',
                        })
                      }
                    >
                      <rect
                        x={p.x - 6}
                        y={p.y - 6}
                        width={12}
                        height={12}
                        rx={2}
                        fill={off ? '#64748B' : '#A855F7'}
                        stroke="#FFFFFF"
                        strokeWidth={1.5}
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Layer 7: Telemetry Sensors (Diamonds for ARG/WLR/Pumps) */}
            {layers.telemetry &&
              (mapLayers?.telemetry_sensors || []).map((s) => {
                const p = project(s.lat, s.lon);
                return (
                  <g key={s.id} transform={`translate(${p.x}, ${p.y})`}>
                    <polygon
                      points="0,-5 5,0 0,5 -5,0"
                      fill={s.type === 'PUMP_STATION' ? '#FBBF24' : '#38BDF8'}
                      stroke="#070B10"
                      strokeWidth={1}
                    />
                  </g>
                );
              })}

            {/* Layer 8: Active Incidents */}
            {layers.incidents &&
              (riskData?.zones || []).map((z) => {
                const p = project(z.lat, z.lon);
                if (z.active_incidents < 15) return null;
                return (
                  <circle
                    key={`inc-ring-${z.zone_id}`}
                    cx={p.x}
                    cy={p.y}
                    r={12}
                    fill="none"
                    stroke="#F43F5E"
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                  />
                );
              })}
          </svg>

          {/* Bottom Timeline Scrub Bar */}
          <div className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-3 ${bgSub}`}>
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              <span>TIMELINE: T+{String(Math.floor(simMinutes / 60)).padStart(2, '0')}:{String(simMinutes % 60).padStart(2, '0')}</span>
            </div>
            <input
              type="range"
              min={0}
              max={120}
              step={5}
              value={simMinutes}
              onChange={(e) => setSimMinutes(Number(e.target.value))}
              className="flex-1 min-w-[160px] accent-sky-400 cursor-pointer"
            />
            <span className={`text-[10px] font-mono ${mutedText}`}>
              HISTORICAL REPLAY + WHAT-IF PROJECTION (120 MIN)
            </span>
          </div>
        </div>

        {/* RIGHT: LIVE INTELLIGENCE + SEPARATE WHAT-IF SIMULATOR + ASSET INSPECTOR */}
        <div className="xl:col-span-3 space-y-3">
          {/* What-If Reservoir Simulator (explicitly separated from live IFLOWS) */}
          <div className={`rounded-xl border p-3 space-y-2 ${bgPanel}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                What-If Scenario Simulator
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                SIMULATED
              </span>
            </div>
            <p className={`text-[10px] leading-snug ${mutedText}`}>
              Models hypothetical upstream gate releases — clearly distinct from live CMWSSB/IFLOWS operations.
            </p>
            <div className="space-y-1.5 text-[11px]">
              <select
                value={whatIfReservoir}
                onChange={(e) => setWhatIfReservoir(e.target.value)}
                className={`w-full rounded-md border px-2 py-1 text-xs ${bgSub}`}
              >
                <option value="Chembarambakkam">Chembarambakkam Lake (Adyar)</option>
                <option value="Poondi">Poondi Reservoir (Kosasthalaiyar)</option>
                <option value="Red Hills">Red Hills / Puzhal Lake</option>
              </select>
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span>Gate Release:</span>
                <span className="text-sky-400 font-bold">{whatIfGateCusecs.toLocaleString()} cusecs</span>
              </div>
              <input
                type="range"
                min={2000}
                max={35000}
                step={1000}
                value={whatIfGateCusecs}
                onChange={(e) => setWhatIfGateCusecs(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              {onTriggerWhatIf && (
                <button
                  type="button"
                  onClick={() => onTriggerWhatIf(Number((0.7 + whatIfGateCusecs / 30000).toFixed(2)))}
                  className="w-full py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#080D14] font-semibold text-xs cursor-pointer"
                >
                  Run What-If Impact
                </button>
              )}
            </div>
          </div>

          {/* Asset Inspection Panel */}
          <div className={`rounded-xl border p-3 space-y-2 ${bgPanel}`}>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              Asset Inspector
            </div>
            {inspected ? (
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                    {inspected.kind}
                  </span>
                  <div className="font-semibold mt-1">{inspected.title}</div>
                  <div className={`text-[10px] ${mutedText}`}>{inspected.subtitle}</div>
                </div>
                <div className="space-y-1">
                  {inspected.metrics.map((m) => (
                    <div key={m.label} className={`flex justify-between gap-2 text-[11px] p-1.5 rounded border ${bgSub}`}>
                      <span className={mutedText}>{m.label}</span>
                      <span className="font-mono font-semibold text-right">{m.value}</span>
                    </div>
                  ))}
                </div>
                <div className={`text-[10px] font-mono ${mutedText}`}>Source: {inspected.source}</div>
              </div>
            ) : (
              <p className={`text-[11px] ${mutedText}`}>
                Click any flood zone, road, bridge, subway, hospital, shelter, or depot on the map to inspect its attributes, status, and data provenance.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
