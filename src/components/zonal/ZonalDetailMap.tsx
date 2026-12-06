import React, { useMemo } from 'react';
import { Compass, AlertTriangle, Navigation } from 'lucide-react';
import infraData from '../../data/varuna_infrastructure.json';
import settlementsData from '../../data/varuna_settlements.json';
import { INFRA_ROAD_EDGES } from '../../digital-twin/network/routingEngine';
import { RIVER_SPINE_SAMPLES } from '../../spatial/riverSpline';
import { VarunaZoneCode } from '../../data/varunaResourceInventory';
import {
  OptimizedDispatchRoute,
  TacticalEdgeTelemetry,
  ZONE_METADATA,
  ZonalUrgencyReport
} from '../../engine/tacticalOperationsEngine';

interface ZonalDetailMapProps {
  zoneId: VarunaZoneCode;
  edgeTelemetry: Map<string, TacticalEdgeTelemetry>;
  routes: OptimizedDispatchRoute[];
  previewEdgeIds?: string[];
  urgency?: ZonalUrgencyReport;
  compact?: boolean;
  onSyncTo3D?: (zoneId: VarunaZoneCode) => void;
  onSelectZone?: (zoneId: VarunaZoneCode) => void;
}

export const ZonalDetailMap: React.FC<ZonalDetailMapProps> = ({
  zoneId,
  edgeTelemetry,
  routes,
  previewEdgeIds = [],
  urgency,
  compact = false,
  onSyncTo3D,
  onSelectZone
}) => {
  const meta = ZONE_METADATA[zoneId];
  const { xMin, xMax, zMin, zMax } = meta.bounds;
  const pad = 6;
  const vxMin = xMin - pad;
  const vxMax = xMax + pad;
  const vzMin = zMin - pad;
  const vzMax = zMax + pad;
  const vw = vxMax - vxMin;
  const vh = vzMax - vzMin;

  const previewSet = useMemo(() => new Set(previewEdgeIds), [previewEdgeIds]);
  const activeRouteEdges = useMemo(() => {
    const map = new Map<string, OptimizedDispatchRoute>();
    routes.forEach((r) => {
      if (!r.reachable) return;
      r.pathEdgeIds.forEach((eid) => map.set(eid, r));
    });
    return map;
  }, [routes]);

  const riverPath = useMemo(() => {
    const pts = RIVER_SPINE_SAMPLES.map((p) => `${p.x},${p.z}`).join(' ');
    return pts;
  }, []);

  const zoneFacilities = useMemo(() => {
    const targetZone = zoneId === 'DELTA' ? 'Z4' : zoneId;
    return infraData.facilities.filter(
      (f) =>
        f.type !== 'RESERVOIR' &&
        (f.zoneId === targetZone ||
          (zoneId === 'DELTA' && (f.id === 'W2' || f.id === 'WETLAND_COAST_1')))
    );
  }, [zoneId]);

  const zoneBridges = useMemo(() => {
    return infraData.bridges.filter(
      (b) => b.zoneId === zoneId || (zoneId === 'DELTA' && b.id === 'B3')
    );
  }, [zoneId]);

  const zoneSettlements = useMemo(() => {
    return settlementsData.settlements.filter(
      (s) =>
        s.zoneId === zoneId ||
        (zoneId === 'DELTA' && (s.name === 'Sundarpur' || s.name === 'Pattipalli' || s.name === 'Ananthapur'))
    );
  }, [zoneId]);

  const urgPct = Math.round((urgency?.urgencyScore ?? 0.5) * 100);
  const urgColor =
    urgPct >= 75 ? 'text-rose-300 border-rose-500/60 bg-rose-950/70' : urgPct >= 50 ? 'text-amber-300 border-amber-500/60 bg-amber-950/70' : 'text-emerald-300 border-emerald-500/60 bg-emerald-950/70';

  return (
    <div className="flex flex-col rounded-xl border border-[#1e3a5f] bg-[#011926] overflow-hidden shadow-lg">
      {/* Zonal Header */}
      <div className="px-3 py-2 bg-[#04283d] border-b border-[#1e3a5f] flex items-center justify-between gap-2">
        <div
          className={`flex items-center gap-2 ${onSelectZone ? 'cursor-pointer hover:opacity-85' : ''}`}
          onClick={() => onSelectZone?.(zoneId)}
        >
          <span className="text-xs font-mono font-bold text-[#e7eef4]">{meta.name}</span>
          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${urgColor}`}>
            URG {urgPct}%
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {urgency && urgency.isolatedFacilities.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-rose-950/90 border border-rose-500 text-[9px] font-mono text-rose-200 inline-flex items-center gap-1">
              <AlertTriangle className="w-2.5 h-2.5" />
              {urgency.isolatedFacilities[0]}
            </span>
          )}
          {onSyncTo3D && (
            <button
              type="button"
              onClick={() => onSyncTo3D(zoneId)}
              className="px-2 py-0.5 rounded bg-[#011926] border border-[#38bdf8]/60 text-[10px] font-mono text-[#38bdf8] hover:bg-[#38bdf8]/15 inline-flex items-center gap-1 cursor-pointer"
              title="Fly 3D Digital Twin camera to this zone"
            >
              <Compass className="w-3 h-3" />
              {!compact && <span>Sync 3D</span>}
            </button>
          )}
        </div>
      </div>

      {/* Tactical SVG Canvas */}
      <div className={`relative bg-[#021420] ${compact ? 'h-52' : 'h-[430px]'}`}>
        <svg
          viewBox={`${vxMin} ${vzMin} ${vw} ${vh}`}
          className="w-full h-full select-none"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <radialGradient id={`incHeat_${zoneId}`}>
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle metric grid */}
          <rect x={vxMin} y={vzMin} width={vw} height={vh} fill="#021420" />
          <rect
            x={xMin}
            y={zMin}
            width={xMax - xMin}
            height={zMax - zMin}
            fill="#042234"
            fillOpacity={0.55}
            stroke="#1e3a5f"
            strokeWidth={0.45}
            strokeDasharray="1.5 1"
          />

          {/* Varuna River */}
          <polyline
            points={riverPath}
            fill="none"
            stroke="#0c4a6e"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Incident Density Heatmap Clusters */}
          {zoneSettlements.map((s) => (
            <circle
              key={`heat_${s.id}`}
              cx={s.x}
              cy={s.z}
              r={4.5 + (urgency?.urgencyScore ?? 0.5) * 4.5}
              fill={`url(#incHeat_${zoneId})`}
            />
          ))}

          {/* Road Network with Dual-Encoded Status */}
          {INFRA_ROAD_EDGES.map((edge) => {
            const tel = edgeTelemetry.get(edge.id);
            const status = tel?.status ?? 'OPEN';
            const isActiveRoute = activeRouteEdges.has(edge.id);
            const isBackupPreview = previewSet.has(edge.id);
            const pts = edge.geometry.map((p) => `${p.x},${p.z}`).join(' ');

            const stroke =
              status === 'BLOCKED'
                ? '#cd0d0d'
                : status === 'AT_RISK'
                ? '#f6b622'
                : '#24a850';

            return (
              <g key={edge.id}>
                <polyline
                  points={pts}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={edge.roadClass === 'HIGHWAY' ? 1.1 : 0.75}
                  strokeDasharray={status === 'AT_RISK' ? '1.6 1.0' : undefined}
                  strokeLinecap="round"
                  strokeOpacity={0.9}
                />
                {isActiveRoute && (
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={1.35}
                    strokeDasharray="2.2 1.2"
                    strokeLinecap="round"
                  />
                )}
                {isBackupPreview && (
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#c084fc"
                    strokeWidth={1.5}
                    strokeDasharray="1.8 0.9"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Bridges B1-B3 */}
          {zoneBridges.map((b) => {
            const blocked = Array.from(edgeTelemetry.values()).some(
              (t) => t.bridgeId === b.id && t.status === 'BLOCKED'
            );
            return (
              <g key={b.id} transform={`translate(${b.position[0]}, ${b.position[2]})`}>
                <rect
                  x={-1.6}
                  y={-1.1}
                  width={3.2}
                  height={2.2}
                  rx={0.35}
                  fill={blocked ? '#cd0d0d' : '#0284c7'}
                  stroke="#e7eef4"
                  strokeWidth={0.25}
                />
                <text
                  y={0.45}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={1.3}
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {b.id}
                </text>
              </g>
            );
          })}

          {/* Facilities (Warehouses, Hospitals, Shelters, EOC, Fire) */}
          {zoneFacilities.map((f) => {
            const fill =
              f.type === 'WAREHOUSE'
                ? '#f59e0b'
                : f.type === 'HOSPITAL'
                ? '#f43f5e'
                : f.type === 'EOC'
                ? '#38bdf8'
                : f.type === 'FIRE_STATION'
                ? '#fb923c'
                : '#24a850';
            return (
              <g key={f.id} transform={`translate(${f.position[0]}, ${f.position[2]})`}>
                <circle r={1.35} fill={fill} stroke="#011926" strokeWidth={0.35} />
                <text
                  y={-1.85}
                  textAnchor="middle"
                  fill="#e7eef4"
                  fontSize={1.55}
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {f.id}
                </text>
              </g>
            );
          })}

          {/* Active Dispatch Vehicle Badges */}
          {routes
            .filter((r) => r.reachable && (r.toZone === zoneId || !compact))
            .slice(0, 4)
            .map((r) => {
              const midEdgeId = r.pathEdgeIds[Math.floor(r.pathEdgeIds.length / 2)];
              const edge = INFRA_ROAD_EDGES.find((e) => e.id === midEdgeId);
              const pt = edge?.geometry[Math.floor(edge.geometry.length / 2)];
              if (!pt) return null;
              return (
                <g key={`veh_${r.id}`} transform={`translate(${pt.x}, ${pt.z})`}>
                  <circle r={1.2} fill="#38bdf8" stroke="#ffffff" strokeWidth={0.3} />
                  {!compact && (
                    <text
                      y={2.4}
                      textAnchor="middle"
                      fill="#e0f2fe"
                      fontSize={1.35}
                      fontFamily="monospace"
                    >
                      {r.callsign} ({r.etaMin}m)
                    </text>
                  )}
                </g>
              );
            })}
        </svg>

        {/* Compact Route Strip */}
        <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#011926]/90 border border-[#1e3a5f] text-[9px] font-mono text-[#92e6e4]">
          <span className="inline-flex items-center gap-1">
            <Navigation className="w-2.5 h-2.5 text-[#38bdf8]" />
            Incidents: {urgency?.incidentCount ?? 6}
          </span>
          <span>
            Routes:{' '}
            {routes.filter((r) => r.toZone === zoneId && r.reachable).length || routes.filter((r) => r.reachable).length} active
          </span>
        </div>
      </div>
    </div>
  );
};
