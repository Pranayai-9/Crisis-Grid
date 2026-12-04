import React, { useMemo } from 'react';
import { Line, Html } from '@react-three/drei';
import { VARUNA_ZONES } from '../../spatial/zoneUtils';
import { getElevation } from '../../spatial/elevation';
import { InspectedEntity } from './twinTypes';

interface ZoneOverlayLayerProps {
  visible?: boolean;
  showLabels?: boolean;
  selectedLegacyZoneId: string;
  onSelectZone: (legacyZoneId: string, entity: InspectedEntity) => void;
}

export const ZoneOverlayLayer: React.FC<ZoneOverlayLayerProps> = ({
  visible = true,
  showLabels = true,
  selectedLegacyZoneId,
  onSelectZone
}) => {
  const drapedPolygons = useMemo(() => {
    return VARUNA_ZONES.map((zone) => {
      const pts: [number, number, number][] = [];
      const poly = zone.polygon;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const steps = 16;
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const x = a[0] + (b[0] - a[0]) * t;
          const z = a[1] + (b[1] - a[1]) * t;
          pts.push([x, getElevation(x, z) + 0.18, z]);
        }
      }
      pts.push(pts[0]);

      const lx = zone.labelPosition[0];
      const lz = zone.labelPosition[1];
      const ly = getElevation(lx, lz) + 2.8;

      return { zone, pts, labelPos: [lx, ly, lz] as [number, number, number] };
    });
  }, []);

  if (!visible) return null;

  return (
    <group>
      {drapedPolygons.map(({ zone, pts, labelPos }) => {
        const isSelected =
          zone.legacyPrimaryZoneId === selectedLegacyZoneId ||
          zone.subZoneIds.includes(selectedLegacyZoneId);

        return (
          <group key={zone.id}>
            <Line
              points={pts}
              color={zone.color}
              lineWidth={isSelected ? 3.2 : 1.5}
              transparent
              opacity={isSelected ? 0.95 : 0.55}
              dashed={!isSelected}
              dashSize={1.5}
              gapSize={0.8}
            />
            {showLabels && (
              <Html position={labelPos} center distanceFactor={65} zIndexRange={[10, 0]}>
                <button
                  type="button"
                  onClick={() =>
                    onSelectZone(zone.legacyPrimaryZoneId, {
                      kind: 'ZONE',
                      id: zone.id,
                      name: `${zone.id} · ${zone.name}`,
                      zoneId: zone.id,
                      subZoneId: zone.legacyPrimaryZoneId,
                      status: isSelected ? 'SELECTED' : 'ACTIVE',
                      details: {
                        Region: zone.region,
                        'Sub-Zones': zone.subZoneIds.join(', '),
                        'Vulnerability Weight': zone.floodVulnerabilityWeight
                      }
                    })
                  }
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap border shadow-md transition cursor-pointer ${
                    isSelected
                      ? 'bg-slate-950/95 text-white border-cyan-400 scale-105'
                      : 'bg-slate-950/75 text-slate-200 border-slate-700/80 hover:border-cyan-400'
                  }`}
                  style={{ borderLeftWidth: 3, borderLeftColor: zone.color }}
                >
                  {zone.id} · {zone.name}
                </button>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
