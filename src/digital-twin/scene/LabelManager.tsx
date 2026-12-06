import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import infraData from '../../data/varuna_infrastructure.json';
import settlementsData from '../../data/varuna_settlements.json';
import zonesData from '../../data/varuna_zones.json';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import { getElevation } from '../../spatial/elevation';
import { ZoomLodLevel } from './DetailedRoadLayer';
import { sampleHydroAt } from '../../spatial/hydroGrid';

export interface LabelCandidate {
  id: string;
  code: string;
  label: string;
  sublabel?: string;
  worldPos: [number, number, number];
  priority: number; // 1000=Critical/Dam, 900=EOC, 800=Stressed/Blocked, 700=Zones, 500=Lifelines, 300=Villages
  minLod: ZoomLodLevel;
  category: 'alert' | 'eoc' | 'hospital' | 'bridge' | 'shelter' | 'warehouse' | 'fire' | 'dam' | 'zone' | 'village' | 'hazmat' | 'lake';
  severity: 'safe' | 'caution' | 'danger' | 'fatal' | 'info' | 'unknown';
  freshness: 'live' | 'aging' | 'stale';
  zoneId?: string;
}

export interface ProjectedLabel extends LabelCandidate {
  screenX: number;
  screenY: number;
}

interface LabelProjectorProps {
  visible: boolean;
  zoomLod: ZoomLodLevel;
  damReleaseCusecs: number;
  damGatesOpen: number;
  reservoirLevelM: number;
  reservoirStoragePercent: number;
  failedBridges: Set<string>;
  hydroField: Float32Array | null;
  onProjected: (items: ProjectedLabel[], viewport: { w: number; h: number }) => void;
}

export const LabelProjector: React.FC<LabelProjectorProps> = ({
  visible,
  zoomLod,
  damReleaseCusecs,
  damGatesOpen,
  reservoirLevelM,
  reservoirStoragePercent,
  failedBridges,
  hydroField,
  onProjected
}) => {
  const { camera, size } = useThree();
  const lastEmitRef = useRef(0);
  const vecRef = useRef(new THREE.Vector3());

  const candidates = useMemo<LabelCandidate[]>(() => {
    const list: LabelCandidate[] = [];

    // 1. Varuna Dam & Reservoir (Priority 1000 / 720)
    const damY = getElevation(WORLD_CONFIG.DAM_POSITION.x, WORLD_CONFIG.DAM_POSITION.z);
    const damSev =
      damReleaseCusecs >= 60000 ? 'fatal' : damReleaseCusecs >= 30000 ? 'danger' : 'info';
    list.push({
      id: 'LBL_DAM',
      code: 'DAM',
      label: `VARUNA DAM · ${(damReleaseCusecs / 1000).toFixed(0)}k cusecs`,
      sublabel: `${damGatesOpen}/6 gates · ${reservoirLevelM}m (${reservoirStoragePercent}%)`,
      worldPos: [WORLD_CONFIG.DAM_POSITION.x, damY + 4.2, WORLD_CONFIG.DAM_POSITION.z],
      priority: 1000,
      minLod: 'DISTRICT',
      category: 'dam',
      severity: damSev,
      freshness: 'live',
      zoneId: 'Z1'
    });

    // 2. Macro Zones Z1-Z5 (Priority 700)
    zonesData.forEach((z) => {
      const lx = z.labelPosition[0];
      const lz = z.labelPosition[2];
      const cy = getElevation(lx, lz);
      list.push({
        id: `LBL_${z.id}`,
        code: z.id,
        label: `${z.id} · ${z.name.split('(')[0].trim()}`,
        worldPos: [lx, cy + 2.6, lz],
        priority: 700,
        minLod: 'DISTRICT',
        category: 'zone',
        severity: 'info',
        freshness: 'live',
        zoneId: z.id
      });
    });

    // 3. Infrastructure Facilities
    infraData.facilities.forEach((f) => {
      if (f.type === 'DAM' || f.type === 'RESERVOIR' || f.type === 'WETLAND_COAST') return;
      const fy = getElevation(f.position[0], f.position[2]);
      const hydro = sampleHydroAt(hydroField, f.position[0], f.position[2]);
      const isFlooded = hydro.depthM >= 0.30;

      let priority = 500;
      let minLod: ZoomLodLevel = 'REGIONAL';
      let category: LabelCandidate['category'] = 'shelter';
      let severity: LabelCandidate['severity'] = isFlooded ? 'danger' : 'safe';

      if (f.type === 'EOC') {
        priority = 900;
        minLod = 'DISTRICT';
        category = 'eoc';
        severity = 'info';
      } else if (f.type === 'HOSPITAL') {
        priority = isFlooded || f.id === 'H1' ? 820 : 560;
        category = 'hospital';
        severity = f.id === 'H1' || isFlooded ? 'danger' : 'safe';
      } else if (f.type === 'WAREHOUSE') {
        priority = 520;
        category = 'warehouse';
        severity = isFlooded ? 'caution' : 'safe';
      } else if (f.type === 'FIRE_STATION') {
        priority = 550;
        category = 'fire';
        severity = 'caution';
      } else if (f.type === 'SHELTER') {
        priority = 490;
        category = 'shelter';
        severity = isFlooded ? 'caution' : 'safe';
      }

      list.push({
        id: `LBL_${f.id}`,
        code: f.id,
        label: `${f.id} · ${f.name.replace(`${f.id} `, '').split('(')[0].trim()}`,
        sublabel: hydro.depthM >= 0.15 ? `Depth ${hydro.depthM.toFixed(2)}m` : `Cap ${f.capacity}`,
        worldPos: [f.position[0], fy + 2.4, f.position[2]],
        priority,
        minLod,
        category,
        severity,
        freshness: f.type === 'EOC' || f.type === 'HOSPITAL' ? 'live' : 'aging',
        zoneId: f.zoneId
      });
    });

    // 4. Bridges B1-B3
    infraData.bridges.forEach((b) => {
      const by = getElevation(b.position[0], b.position[2]);
      const hydro = sampleHydroAt(hydroField, b.position[0], b.position[2]);
      const failed = failedBridges.has(b.id) || hydro.depthM >= 0.50;
      const caution = !failed && hydro.depthM >= 0.25;
      list.push({
        id: `LBL_${b.id}`,
        code: b.id,
        label: failed ? `${b.id} · BLOCKED` : caution ? `${b.id} · CAUTION` : `${b.id} · OPEN`,
        sublabel: `Depth ${hydro.depthM.toFixed(2)}m`,
        worldPos: [b.position[0], by + 2.2, b.position[2]],
        priority: failed ? 840 : 580,
        minLod: 'REGIONAL',
        category: 'bridge',
        severity: failed ? 'danger' : caution ? 'caution' : 'safe',
        freshness: 'live',
        zoneId: b.zoneId
      });
    });

    // 5. Lakes 1-3, Greenfield Hazmat, Kalkilavi Protected, Stonepeak
    WORLD_CONFIG.LAKES.forEach((lake) => {
      list.push({
        id: `LBL_${lake.id}`,
        code: lake.id.replace('_', ' '),
        label: lake.name,
        worldPos: [lake.x, lake.surfaceY + 1.0, lake.z],
        priority: 340,
        minLod: 'REGIONAL',
        category: 'lake',
        severity: 'info',
        freshness: 'live'
      });
    });

    list.push({
      id: 'LBL_HAZMAT_Z3',
      code: 'HAZ',
      label: 'Greenfield Industrial (Hazmat)',
      worldPos: [-30, getElevation(-30, 8) + 2.2, 8],
      priority: 540,
      minLod: 'REGIONAL',
      category: 'hazmat',
      severity: 'caution',
      freshness: 'aging',
      zoneId: 'Z3'
    });

    list.push({
      id: 'LBL_KALKILAVI',
      code: 'PA',
      label: 'Kalkilavi Protected Area',
      worldPos: [15, getElevation(15, 36) + 1.8, 36],
      priority: 320,
      minLod: 'REGIONAL',
      category: 'lake',
      severity: 'safe',
      freshness: 'live',
      zoneId: 'Z5'
    });

    list.push({
      id: 'LBL_STONEPEAK',
      code: '1250m',
      label: 'Stonepeak (1,250 m)',
      worldPos: [WORLD_CONFIG.STONEPEAK.x, WORLD_CONFIG.STONEPEAK.peakY + 1.5, WORLD_CONFIG.STONEPEAK.z],
      priority: 310,
      minLod: 'REGIONAL',
      category: 'village',
      severity: 'info',
      freshness: 'live',
      zoneId: 'Z1'
    });

    // 6. Settlements / Villages
    settlementsData.settlements.forEach((s) => {
      if (s.name === 'Varunapur City') return; // Covered by Z4 & EOC_1
      const sy = getElevation(s.x, s.z);
      list.push({
        id: `LBL_${s.id}`,
        code: s.name.slice(0, 3).toUpperCase(),
        label: s.name,
        sublabel: `Pop ${s.population.toLocaleString()}`,
        worldPos: [s.x, sy + 1.8, s.z],
        priority: 330,
        minLod: 'REGIONAL',
        category: 'village',
        severity: 'info',
        freshness: 'aging',
        zoneId: s.zoneId
      });
    });

    return list;
  }, [damReleaseCusecs, damGatesOpen, reservoirLevelM, reservoirStoragePercent, failedBridges, hydroField]);

  useFrame(({ clock }) => {
    if (!visible) return;
    const now = clock.getElapsedTime();
    if (now - lastEmitRef.current < 0.05) return; // 20 Hz projection throttle
    lastEmitRef.current = now;

    const lodRank: Record<ZoomLodLevel, number> = {
      DISTRICT: 0,
      REGIONAL: 1,
      URBAN: 2,
      STREET: 3
    };
    const currentRank = lodRank[zoomLod];

    const projected: ProjectedLabel[] = [];
    const v = vecRef.current;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (lodRank[c.minLod] > currentRank) continue;

      v.set(c.worldPos[0], c.worldPos[1], c.worldPos[2]);
      v.project(camera);

      // Behind camera check
      if (v.z < -1 || v.z > 1) continue;

      const sx = (v.x * 0.5 + 0.5) * size.width;
      const sy = (-v.y * 0.5 + 0.5) * size.height;

      // 24px viewport margin culling
      if (sx < 24 || sx > size.width - 24 || sy < 24 || sy > size.height - 24) continue;

      projected.push({
        ...c,
        screenX: sx,
        screenY: sy
      });
    }

    projected.sort((a, b) => b.priority - a.priority);
    onProjected(projected, { w: size.width, h: size.height });
  });

  return null;
};

interface DeclutteredLabelOverlayProps {
  visible: boolean;
  items: ProjectedLabel[];
  zoomLod: ZoomLodLevel;
  onSelectLabel?: (item: ProjectedLabel) => void;
}

interface PlacedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SEV_STYLES: Record<LabelCandidate['severity'], { bg: string; border: string; text: string; dot: string }> = {
  safe: { bg: 'bg-[#011926]/92', border: 'border-[#24a850]', text: 'text-[#e7eef4]', dot: '#24a850' },
  caution: { bg: 'bg-[#011926]/94', border: 'border-[#f6b622]', text: 'text-[#fef08a]', dot: '#f6b622' },
  danger: { bg: 'bg-[#cd0d0d]/95', border: 'border-[#fca5a5]', text: 'text-white', dot: '#cd0d0d' },
  fatal: { bg: 'bg-[#701a75]/95', border: 'border-[#f0abfc]', text: 'text-white', dot: '#d946ef' },
  info: { bg: 'bg-[#011926]/90', border: 'border-[#38bdf8]/75', text: 'text-[#e7eef4]', dot: '#38bdf8' },
  unknown: { bg: 'bg-slate-900/90', border: 'border-slate-500', text: 'text-slate-300', dot: '#64748b' }
};

function overlaps(a: PlacedRect, b: PlacedRect): boolean {
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
}

export const DeclutteredLabelOverlay: React.FC<DeclutteredLabelOverlayProps> = ({
  visible,
  items,
  zoomLod,
  onSelectLabel
}) => {
  if (!visible || items.length === 0) return null;

  const placedBoxes: PlacedRect[] = [];
  const fullLabels: Array<{ item: ProjectedLabel; drawX: number; drawY: number; lifted: boolean }> = [];
  const collapsedDots: ProjectedLabel[] = [];

  const pad = 6;
  const lifts = [0, -28, -56];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const estW = Math.min(200, Math.max(76, item.label.length * 6.4 + 26));
    const estH = zoomLod === 'URBAN' || zoomLod === 'STREET' ? (item.sublabel ? 32 : 22) : 22;

    let placed = false;
    for (let l = 0; l < lifts.length; l++) {
      const cy = item.screenY + lifts[l];
      const rect: PlacedRect = {
        x: item.screenX - estW * 0.5 - pad,
        y: cy - estH * 0.5 - pad,
        w: estW + pad * 2,
        h: estH + pad * 2
      };

      const hits = placedBoxes.some((b) => overlaps(rect, b));
      if (!hits) {
        placedBoxes.push(rect);
        fullLabels.push({ item, drawX: item.screenX, drawY: cy, lifted: l > 0 });
        placed = true;
        break;
      }
    }

    if (!placed) {
      collapsedDots.push(item);
    }
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-10 select-none">
      {/* Vertical leader lines for lifted labels */}
      <svg className="absolute inset-0 w-full h-full">
        {fullLabels.map(
          ({ item, drawX, drawY, lifted }) =>
            lifted && (
              <line
                key={`ldr_${item.id}`}
                x1={item.screenX}
                y1={item.screenY}
                x2={drawX}
                y2={drawY + 10}
                stroke={SEV_STYLES[item.severity].dot}
                strokeOpacity={0.65}
                strokeWidth={1}
              />
            )
        )}
      </svg>

      {/* Compact 14px shape-coded dots for collapsed lower-priority markers */}
      {collapsedDots.map((item) => {
        const st = SEV_STYLES[item.severity];
        return (
          <div
            key={`dot_${item.id}`}
            style={{ left: item.screenX, top: item.screenY }}
            className="group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
            onClick={() => onSelectLabel?.(item)}
            title={item.label}
          >
            <div
              className={`w-3 h-3 rounded-full border border-white/80 shadow`}
              style={{ backgroundColor: st.dot }}
            />
            <div className="hidden group-hover:block absolute left-4 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#011926] border border-sky-400/60 text-[10px] font-mono text-white whitespace-nowrap z-30 shadow-lg">
              {item.label}
            </div>
          </div>
        );
      })}

      {/* Full collision-free labels */}
      {fullLabels.map(({ item, drawX, drawY }) => {
        const st = SEV_STYLES[item.severity];
        const freshColor =
          item.freshness === 'live'
            ? 'bg-emerald-400'
            : item.freshness === 'aging'
            ? 'bg-amber-400'
            : 'bg-slate-500';

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectLabel?.(item)}
            style={{ left: drawX, top: drawY }}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded border shadow-md backdrop-blur-sm font-mono text-left cursor-pointer transition-transform hover:scale-105 ${st.bg} ${st.border} ${st.text}`}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-semibold whitespace-nowrap leading-tight">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${freshColor}`} />
              <span>{item.label}</span>
            </div>
            {(zoomLod === 'URBAN' || zoomLod === 'STREET') && item.sublabel && (
              <div className="text-[8.5px] opacity-85 whitespace-nowrap leading-tight mt-0.5">
                {item.sublabel}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
