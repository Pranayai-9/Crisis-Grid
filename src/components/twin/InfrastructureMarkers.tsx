import React from 'react';
import { Html } from '@react-three/drei';
import infraData from '../../data/varuna_infrastructure.json';
import { InspectedEntity } from './twinTypes';

interface InfrastructureMarkersProps {
  visible?: boolean;
  showLabels?: boolean;
  floodStageOffsetY: number;
  damReleaseCusecs: number;
  onSelectEntity: (entity: InspectedEntity) => void;
  hideDam?: boolean;
}

const TYPE_STYLE: Record<
  string,
  { color: string; short: string; labelBg: string }
> = {
  HOSPITAL: { color: '#EF4444', short: 'H', labelBg: 'bg-rose-950/90 border-rose-500 text-rose-200' },
  SHELTER: { color: '#10B981', short: 'S', labelBg: 'bg-emerald-950/90 border-emerald-500 text-emerald-200' },
  WAREHOUSE: { color: '#8B5CF6', short: 'W', labelBg: 'bg-violet-950/90 border-violet-500 text-violet-200' },
  EOC: { color: '#06B6D4', short: 'EOC', labelBg: 'bg-cyan-950/95 border-cyan-400 text-cyan-100' },
  FIRE_STATION: { color: '#F97316', short: 'FRS', labelBg: 'bg-orange-950/90 border-orange-500 text-orange-200' }
};

export const InfrastructureMarkers: React.FC<InfrastructureMarkersProps> = ({
  visible = true,
  showLabels = true,
  floodStageOffsetY,
  damReleaseCusecs,
  onSelectEntity,
  hideDam = false
}) => {
  if (!visible) return null;

  const damFacility = infraData.facilities.find((f) => f.id === 'DAM_1');
  const pointFacilities = infraData.facilities.filter(
    (f) => f.type !== 'DAM' && f.type !== 'RESERVOIR' && f.type !== 'WETLAND_COAST'
  );

  const spillwayRatio = Math.min(1, damReleaseCusecs / 85000);
  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);

  return (
    <group>
      {/* Varuna Dam 3D Structure + Spillway Release Plume */}
      {!hideDam && damFacility && (
        <group
          position={[damFacility.position[0], damFacility.position[1] + 0.6, damFacility.position[2]]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectEntity({
              kind: 'FACILITY',
              id: damFacility.id,
              name: damFacility.name,
              zoneId: damFacility.zoneId,
              subZoneId: damFacility.subZoneId,
              status: damReleaseCusecs > 55000 ? 'EMERGENCY SPILLWAY' : 'CONTROLLED RELEASE',
              elevationY: damFacility.position[1],
              details: {
                'Outflow (cusecs)': damReleaseCusecs.toLocaleString(),
                'Road Node': damFacility.nearestRoadNodeId
              }
            });
          }}
        >
          {/* Dam Wall */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[12.5, 3.2, 1.8]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.6} metalness={0.2} />
          </mesh>
          {/* Spillway Gates */}
          <mesh position={[0, 0.3, 0.95]}>
            <boxGeometry args={[6.4, 1.6, 0.25]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          {/* Active Spillway Discharge Plume */}
          {damReleaseCusecs > 0 && (
            <mesh position={[0, -0.5, 1.8 + spillwayRatio * 1.4]} rotation={[-0.35, 0, 0]}>
              <boxGeometry args={[4.5 + spillwayRatio * 2.5, 0.35, 2.2 + spillwayRatio * 3.0]} />
              <meshStandardMaterial
                color="#7DD3FC"
                emissive="#38BDF8"
                emissiveIntensity={0.4 + spillwayRatio * 0.5}
                transparent
                opacity={0.75 + spillwayRatio * 0.2}
              />
            </mesh>
          )}
          {showLabels && (
            <Html position={[0, 2.5, 0]} center distanceFactor={60} zIndexRange={[10, 0]}>
              <div className="px-2 py-0.5 rounded bg-slate-950/95 border border-sky-400 text-sky-200 text-[10px] font-mono font-bold whitespace-nowrap">
                VARUNA DAM · {(damReleaseCusecs / 1000).toFixed(0)}k cusecs
              </div>
            </Html>
          )}
        </group>
      )}

      {/* Point Facilities: Hospitals, Shelters, Warehouses, EOC, Fire Station */}
      {pointFacilities.map((f) => {
        const style = TYPE_STYLE[f.type] ?? {
          color: '#CBD5E1',
          short: f.id,
          labelBg: 'bg-slate-900 border-slate-600 text-slate-200'
        };
        const isAtRisk =
          f.position[2] > 10 && f.position[1] + 0.55 <= floodplainWaterY + floodStageOffsetY * 0.25;

        return (
          <group
            key={f.id}
            position={[f.position[0], f.position[1] + 0.7, f.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'FACILITY',
                id: f.id,
                name: f.name,
                zoneId: f.zoneId,
                subZoneId: f.subZoneId,
                status: isAtRisk ? 'FLOOD EXPOSURE RISK' : f.status,
                elevationY: f.position[1],
                details: {
                  Type: f.type,
                  Capacity: f.capacity,
                  'Flood Threshold Y': f.floodElevationThreshold,
                  'Road Node': f.nearestRoadNodeId
                }
              });
            }}
          >
            {f.type === 'HOSPITAL' && (
              <mesh castShadow>
                <boxGeometry args={[1.3, 1.3, 1.3]} />
                <meshStandardMaterial
                  color={style.color}
                  emissive={isAtRisk ? '#F43F5E' : style.color}
                  emissiveIntensity={isAtRisk ? 0.7 : 0.25}
                />
              </mesh>
            )}
            {f.type === 'SHELTER' && (
              <mesh castShadow>
                <coneGeometry args={[0.85, 1.3, 6]} />
                <meshStandardMaterial
                  color={style.color}
                  emissive={style.color}
                  emissiveIntensity={0.25}
                />
              </mesh>
            )}
            {f.type === 'WAREHOUSE' && (
              <mesh castShadow>
                <boxGeometry args={[1.6, 1.0, 1.2]} />
                <meshStandardMaterial
                  color={style.color}
                  emissive={style.color}
                  emissiveIntensity={0.25}
                />
              </mesh>
            )}
            {(f.type === 'EOC' || f.type === 'FIRE_STATION') && (
              <mesh castShadow>
                <octahedronGeometry args={[0.95, 0]} />
                <meshStandardMaterial
                  color={style.color}
                  emissive={style.color}
                  emissiveIntensity={0.4}
                />
              </mesh>
            )}

            {showLabels && (
              <Html position={[0, 1.35, 0]} center distanceFactor={60} zIndexRange={[10, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border cursor-pointer ${
                    isAtRisk ? 'bg-rose-950/95 border-rose-400 text-rose-100 animate-pulse' : style.labelBg
                  }`}
                >
                  {f.id}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
