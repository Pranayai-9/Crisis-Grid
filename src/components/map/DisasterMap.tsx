import React, { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Building2,
  Tent,
  Warehouse as WarehouseIcon,
  Layers
} from 'lucide-react';

interface LayerFlags {
  risk: boolean;
  flood: boolean;
  roads: boolean;
  infrastructure: boolean;
  routes: boolean;
}

const RISK_COLORS: Record<string, string> = {
  CRITICAL: '#F43F5E',
  HIGH: '#FB923C',
  MODERATE: '#FBBF24',
  LOW: '#2DD4BF'
};

export const DisasterMap: React.FC = () => {
  const {
    zones,
    hospitals,
    shelters,
    warehouses,
    selectedZoneId,
    selectZone,
    nh27Blocked,
    backendState,
    backendDispatch,
    isPaused
  } = useSimulation();

  const [layers, setLayers] = useState<LayerFlags>({
    risk: true,
    flood: true,
    roads: true,
    infrastructure: true,
    routes: true
  });
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);

  const toggleLayer = (key: keyof LayerFlags) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  const simStep = backendState?.simulation_step ?? 0;
  const simMin = backendState?.simulation_time_min ?? 0;
  const hoveredZone = zones.find((z) => z.id === hoveredZoneId) || null;

  const activeDispatches = backendDispatch?.recommendations ?? [];
  const hasRingRoadDispatch = activeDispatches.some((r) =>
    r.road_segments_used.some((seg) => seg.includes('RING_ROAD_EAST'))
  );

  const canonicalZones = zones.slice(0, 5);

  return (
    <div
      className={`flex flex-col rounded-xl border border-[#26374B] bg-[#0C1D27] overflow-hidden ${
        fullscreen ? 'fixed inset-4 z-50 shadow-2xl' : 'h-full'
      }`}
    >
      {/* Map Header */}
      <div className="px-4 py-2.5 bg-[#111D2C] border-b border-[#26374B] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono font-semibold tracking-wider text-[#EAF1F8]">
            VARUNA DISTRICT / OPERATIONAL GIS
          </span>
          <span className="px-2 py-0.5 rounded bg-[#080E18] border border-[#26374B] text-[10px] font-mono text-[#2DD4BF]">
            SYNTHETIC SCHEMATIC GIS
          </span>
          <span className="text-[11px] font-mono text-[#71839A]">
            Step {simStep} (T+{simMin}m)
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-mono text-[#71839A] mr-1 hidden sm:inline-flex items-center gap-1">
            <Layers className="w-3 h-3" /> Layers:
          </span>
          {(
            [
              ['risk', 'Risk'],
              ['flood', 'Flood'],
              ['roads', 'Roads'],
              ['infrastructure', 'Infra'],
              ['routes', 'Routes']
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => toggleLayer(k)}
              aria-pressed={layers[k]}
              className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                layers[k]
                  ? 'bg-[#162437] border-[#38BDF8]/50 text-[#EAF1F8]'
                  : 'bg-[#080E18] border-[#26374B] text-[#71839A]'
              }`}
            >
              {label}
            </button>
          ))}

          <div className="h-4 w-px bg-[#26374B] mx-1" />

          <button
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="p-1 rounded bg-[#162437] border border-[#26374B] text-[#A3B2C5] hover:text-[#EAF1F8] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="p-1 rounded bg-[#162437] border border-[#26374B] text-[#A3B2C5] hover:text-[#EAF1F8] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom(1)}
            aria-label="Reset map extent"
            className="p-1 rounded bg-[#162437] border border-[#26374B] text-[#A3B2C5] hover:text-[#EAF1F8] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen map'}
            className="p-1 rounded bg-[#162437] border border-[#26374B] text-[#A3B2C5] hover:text-[#EAF1F8] cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* SVG Geospatial Canvas */}
      <div className="relative flex-1 min-h-[360px] overflow-hidden bg-[#0C1D27] flex items-center justify-center">
        <svg
          viewBox="0 0 1000 760"
          role="img"
          aria-label="Synthetic schematic GIS map of Varuna District five operational zones"
          className="w-full h-full max-h-[540px] transition-transform duration-200"
          style={{ transform: `scale(${zoom})` }}
        >
          <defs>
            <pattern id="cgGrid" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#183244" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="1000" height="760" fill="url(#cgGrid)" />

          {/* Five Canonical Varuna Zones */}
          {canonicalZones.map((zone) => {
            const pts = zone.coordinates.polygon.map((p) => `${p[0]},${p[1]}`).join(' ');
            const color = RISK_COLORS[zone.severity] || '#2DD4BF';
            const isSel = zone.id === selectedZoneId;
            const fillOpacity = layers.risk ? (isSel ? 0.36 : 0.22) : 0.08;

            return (
              <g key={zone.id}>
                <polygon
                  points={pts}
                  fill={color}
                  fillOpacity={fillOpacity}
                  stroke={isSel ? '#EAF1F8' : color}
                  strokeWidth={isSel ? 3.5 : 1.8}
                  className="cursor-pointer transition-all duration-200"
                  tabIndex={0}
                  role="button"
                  aria-label={`${zone.code} ${zone.name}, ${zone.severity}, Priority ${zone.priorityScore}`}
                  onClick={() => selectZone(zone.id)}
                  onMouseEnter={() => setHoveredZoneId(zone.id)}
                  onMouseLeave={() => setHoveredZoneId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectZone(zone.id);
                    }
                  }}
                />
                {/* Flood inundation halo */}
                {layers.flood && zone.waterLevelMeters >= 1.0 && (
                  <circle
                    cx={zone.coordinates.x}
                    cy={zone.coordinates.y + 15}
                    r={Math.min(58, 18 + zone.waterLevelMeters * 7)}
                    fill="#38BDF8"
                    fillOpacity={0.14}
                    stroke="#38BDF8"
                    strokeOpacity={0.35}
                    strokeDasharray="4 4"
                    className="pointer-events-none"
                  />
                )}
                {/* Zone label */}
                <text
                  x={zone.coordinates.x}
                  y={zone.coordinates.y - 8}
                  textAnchor="middle"
                  className="pointer-events-none fill-[#EAF1F8] font-bold text-[20px] font-mono"
                >
                  {zone.code}
                </text>
                <text
                  x={zone.coordinates.x}
                  y={zone.coordinates.y + 11}
                  textAnchor="middle"
                  className="pointer-events-none fill-[#A3B2C5] text-[12px]"
                >
                  {zone.name.split('(')[0].trim()}
                </text>
                <text
                  x={zone.coordinates.x}
                  y={zone.coordinates.y + 28}
                  textAnchor="middle"
                  fill={color}
                  className="pointer-events-none text-[11px] font-mono font-semibold"
                >
                  Score {zone.priorityScore} · {zone.waterLevelMeters.toFixed(1)}m
                </text>
              </g>
            );
          })}

          {/* Varuna River & Reservoir */}
          <path
            d="M 180 120 C 310 165, 450 215, 530 330 S 620 495, 860 640"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity={0.45}
            strokeWidth="12"
            strokeLinecap="round"
            className="pointer-events-none"
          />
          <path
            d="M 180 120 C 310 165, 450 215, 530 330 S 620 495, 860 640"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="2.5"
            strokeDasharray="4 20"
            className={`pointer-events-none ${isPaused ? '' : 'cg-river-flow'}`}
          />
          <circle cx="175" cy="115" r="22" fill="#0284C7" fillOpacity={0.45} stroke="#38BDF8" strokeWidth="2" />
          <text x="175" y="152" textAnchor="middle" className="fill-[#7DD3FC] text-[11px] font-mono">
            Varuna Reservoir
          </text>

          {/* Road Network: NH-27 & Ring Road East */}
          {layers.roads && (
            <g>
              {/* NH-27 Corridor */}
              <path
                d="M 260 530 L 370 510 L 465 500 L 600 440"
                fill="none"
                stroke={nh27Blocked ? '#F43F5E' : '#94A3B8'}
                strokeWidth={nh27Blocked ? 4.5 : 3.2}
                strokeDasharray={nh27Blocked ? '8 6' : undefined}
              />
              <text
                x="395"
                y="492"
                className={`text-[11px] font-mono font-semibold ${
                  nh27Blocked ? 'fill-[#F43F5E]' : 'fill-[#CBD5E1]'
                }`}
              >
                {nh27Blocked ? 'NH-27 CLOSED (≥110 cm)' : 'NH-27 Arterial'}
              </text>

              {/* Ring Road East Bypass */}
              <path
                d="M 260 530 L 340 650 L 540 680 L 685 570 L 740 590"
                fill="none"
                stroke={nh27Blocked || hasRingRoadDispatch ? '#34D399' : '#64748B'}
                strokeWidth={nh27Blocked || hasRingRoadDispatch ? 4.5 : 2.5}
                strokeDasharray="10 6"
              />
              <text
                x="490"
                y="702"
                textAnchor="middle"
                className={`text-[11px] font-mono font-semibold ${
                  nh27Blocked || hasRingRoadDispatch ? 'fill-[#34D399]' : 'fill-[#94A3B8]'
                }`}
              >
                Ring Road East {nh27Blocked ? '(ACTIVE REROUTE)' : '(Alternative)'}
              </text>

              {/* Upper River NH-48 */}
              <path
                d="M 600 190 L 640 350 L 740 590"
                fill="none"
                stroke="#64748B"
                strokeWidth="2.5"
              />
              <text x="678" y="340" className="fill-[#94A3B8] text-[10px] font-mono">
                NH-48
              </text>
            </g>
          )}

          {/* Active Dispatch Routes Overlay */}
          {layers.routes &&
            activeDispatches.slice(0, 4).map((rec, idx) => {
              const wh = warehouses.find((w) => w.code === rec.warehouse_id);
              const dest = canonicalZones.find((z) => z.code === rec.destination_zone);
              if (!wh || !dest) return null;
              return (
                <line
                  key={`${rec.dispatch_id}-${idx}`}
                  x1={wh.coordinates.x}
                  y1={wh.coordinates.y}
                  x2={dest.coordinates.x}
                  y2={dest.coordinates.y}
                  stroke="#2DD4BF"
                  strokeWidth="2.2"
                  strokeDasharray="5 5"
                  strokeOpacity={0.85}
                />
              );
            })}

          {/* Infrastructure Markers: Warehouses, Hospitals, Shelters, EOC */}
          {layers.infrastructure && (
            <g>
              {warehouses.map((w) => (
                <g key={w.id} transform={`translate(${w.coordinates.x}, ${w.coordinates.y})`}>
                  <rect
                    x="-10"
                    y="-10"
                    width="20"
                    height="20"
                    rx="4"
                    fill="#111D2C"
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />
                  <text y="4" textAnchor="middle" className="fill-[#38BDF8] text-[10px] font-mono font-bold">
                    {w.code}
                  </text>
                </g>
              ))}

              {hospitals.slice(0, 4).map((h) => (
                <g key={h.id} transform={`translate(${h.coordinates.x}, ${h.coordinates.y})`}>
                  <circle r="8" fill="#111D2C" stroke="#F43F5E" strokeWidth="1.8" />
                  <text y="3" textAnchor="middle" className="fill-[#F43F5E] text-[9px] font-mono font-bold">
                    H
                  </text>
                </g>
              ))}

              {shelters.slice(0, 5).map((s) => (
                <g key={s.id} transform={`translate(${s.coordinates.x}, ${s.coordinates.y})`}>
                  <polygon
                    points="0,-8 8,7 -8,7"
                    fill="#111D2C"
                    stroke="#FBBF24"
                    strokeWidth="1.6"
                  />
                </g>
              ))}

              {/* District EOC & Bridge B2 */}
              <g transform="translate(495, 460)">
                <circle r="7" fill="#080E18" stroke="#EAF1F8" strokeWidth="2" />
                <text x="12" y="4" className="fill-[#EAF1F8] text-[10px] font-mono">
                  EOC / Bridge B2
                </text>
              </g>
            </g>
          )}
        </svg>

        {/* Hover Tooltip */}
        {hoveredZone && (
          <div className="absolute top-3 left-3 pointer-events-none rounded-lg border border-[#26374B] bg-[#111D2C]/95 px-3 py-2 text-xs shadow-lg">
            <div className="font-mono font-bold text-[#EAF1F8]">
              {hoveredZone.code} · {hoveredZone.name}
            </div>
            <div className="text-[#A3B2C5] font-mono text-[11px] mt-0.5">
              Risk Score: {hoveredZone.priorityScore}/100 ({hoveredZone.severity}) · Flood:{' '}
              {hoveredZone.waterLevelMeters.toFixed(1)}m · Road Access:{' '}
              {hoveredZone.roadAccessibilityPercent}%
            </div>
          </div>
        )}
      </div>

      {/* Legend Bar */}
      <div className="px-4 py-2 bg-[#111D2C] border-t border-[#26374B] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#A3B2C5]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F43F5E]" /> Critical
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FB923C]" /> High
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FBBF24]" /> Moderate
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#2DD4BF]" /> Low
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[#71839A]">
          <span className="flex items-center gap-1">
            <WarehouseIcon className="w-3 h-3 text-[#38BDF8]" /> W1–W3 Depots
          </span>
          <span className="flex items-center gap-1">
            <Building2 className="w-3 h-3 text-[#F43F5E]" /> Hospitals
          </span>
          <span className="flex items-center gap-1">
            <Tent className="w-3 h-3 text-[#FBBF24]" /> Shelters
          </span>
        </div>
      </div>
    </div>
  );
};
