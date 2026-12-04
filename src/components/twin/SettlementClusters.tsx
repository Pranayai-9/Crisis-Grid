import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import settlementsData from '../../data/varuna_settlements.json';
import { getElevation } from '../../spatial/elevation';
import { getDistanceToRiver } from '../../spatial/riverSpline';
import { InspectedEntity } from './twinTypes';

interface SettlementClustersProps {
  visible?: boolean;
  showLabels?: boolean;
  floodStageOffsetY: number;
  onSelectEntity: (entity: InspectedEntity) => void;
}

interface BuildingInstance {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotY: number;
  color: THREE.Color;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export const SettlementClusters: React.FC<SettlementClustersProps> = ({
  visible = true,
  showLabels = true,
  floodStageOffsetY,
  onSelectEntity
}) => {
  const ruralMeshRef = useRef<THREE.InstancedMesh>(null);
  const urbanMeshRef = useRef<THREE.InstancedMesh>(null);

  const { ruralBuildings, urbanBuildings } = useMemo(() => {
    const rural: BuildingInstance[] = [];
    const urban: BuildingInstance[] = [];

    // 1. Rural / Settlement clusters (10-24 low-rise structures each)
    settlementsData.settlements.forEach((s, sIdx) => {
      const isUrbanCoastal = s.densityTier === 'URBAN_COASTAL';
      const count = isUrbanCoastal ? 28 : 14;
      const spread = isUrbanCoastal ? 4.2 : 3.2;

      for (let i = 0; i < count; i++) {
        const r1 = seededRand(sIdx * 100 + i * 3 + 1);
        const r2 = seededRand(sIdx * 100 + i * 3 + 2);
        const r3 = seededRand(sIdx * 100 + i * 3 + 3);

        const angle = r1 * Math.PI * 2;
        const dist = (0.4 + r2 * 0.8) * spread;
        const bx = s.position[0] + Math.cos(angle) * dist;
        const bz = s.position[2] + Math.sin(angle) * dist;
        const by = getElevation(bx, bz);

        const h = isUrbanCoastal ? 0.9 + r3 * 1.1 : 0.45 + r3 * 0.55;
        const w = 0.55 + r1 * 0.45;
        const target = isUrbanCoastal ? urban : rural;

        target.push({
          x: bx,
          y: by + h * 0.5,
          z: bz,
          sx: w,
          sy: h,
          sz: w * (0.85 + r2 * 0.3),
          rotY: r1 * Math.PI,
          color: new THREE.Color(isUrbanCoastal ? '#94A3B8' : '#CBD5E1')
        });
      }
    });

    // 2. Dense Urban Cores (Varunapur Z4, Greenfield Z3, East Urban Z5)
    settlementsData.urbanCores.forEach((core, cIdx) => {
      for (let i = 0; i < core.buildingCount; i++) {
        const r1 = seededRand(5000 + cIdx * 300 + i * 4 + 1);
        const r2 = seededRand(5000 + cIdx * 300 + i * 4 + 2);
        const r3 = seededRand(5000 + cIdx * 300 + i * 4 + 3);
        const r4 = seededRand(5000 + cIdx * 300 + i * 4 + 4);

        const gx = core.center[0] + (r1 - 0.5) * 2 * core.radiusX;
        const gz = core.center[2] + (r2 - 0.5) * 2 * core.radiusZ;

        // Keep buildings out of the river channel
        if (getDistanceToRiver(gx, gz) < 2.5) continue;

        const gy = getElevation(gx, gz);
        // Taller near city center
        const centerDist = Math.hypot((gx - core.center[0]) / core.radiusX, (gz - core.center[2]) / core.radiusZ);
        const heightBoost = Math.max(0.25, 1 - centerDist * 0.75);
        const h =
          core.minHeight + (core.maxHeight - core.minHeight) * r3 * heightBoost;
        const w = 0.7 + r4 * 0.75;

        const shade = 0.48 + r3 * 0.28;
        urban.push({
          x: gx,
          y: gy + h * 0.5,
          z: gz,
          sx: w,
          sy: h,
          sz: w * (0.8 + r1 * 0.35),
          rotY: Math.round(r4 * 4) * (Math.PI / 2),
          color: new THREE.Color(shade * 0.85, shade * 0.95, shade * 1.15)
        });
      }
    });

    return { ruralBuildings: rural, urbanBuildings: urban };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (ruralMeshRef.current) {
      ruralBuildings.forEach((b, idx) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.updateMatrix();
        ruralMeshRef.current!.setMatrixAt(idx, dummy.matrix);
        ruralMeshRef.current!.setColorAt(idx, b.color);
      });
      ruralMeshRef.current.instanceMatrix.needsUpdate = true;
      if (ruralMeshRef.current.instanceColor) ruralMeshRef.current.instanceColor.needsUpdate = true;
    }

    if (urbanMeshRef.current) {
      urbanBuildings.forEach((b, idx) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.rotation.set(0, b.rotY, 0);
        dummy.updateMatrix();
        urbanMeshRef.current!.setMatrixAt(idx, dummy.matrix);
        urbanMeshRef.current!.setColorAt(idx, b.color);
      });
      urbanMeshRef.current.instanceMatrix.needsUpdate = true;
      if (urbanMeshRef.current.instanceColor) urbanMeshRef.current.instanceColor.needsUpdate = true;
    }
  }, [ruralBuildings, urbanBuildings]);

  if (!visible) return null;

  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);

  return (
    <group>
      {/* GPU Instanced Rural Buildings */}
      <instancedMesh
        ref={ruralMeshRef}
        args={[undefined, undefined, ruralBuildings.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.75} metalness={0.1} />
      </instancedMesh>

      {/* GPU Instanced Urban Buildings */}
      <instancedMesh
        ref={urbanMeshRef}
        args={[undefined, undefined, urbanBuildings.length]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.55} metalness={0.25} />
      </instancedMesh>

      {/* Interactive Settlement Markers */}
      {settlementsData.settlements.map((s) => {
        const isInundated =
          s.position[2] > 10 && s.elevationY <= floodplainWaterY + 0.25;
        const isAtRisk =
          isInundated ||
          ((s.baselineFloodRisk === 'EXTREME' || s.baselineFloodRisk === 'VERY_HIGH') &&
            floodStageOffsetY > 0.6);

        const pinColor = isInundated ? '#F43F5E' : isAtRisk ? '#F59E0B' : '#38BDF8';

        return (
          <group
            key={s.id}
            position={[s.position[0], s.position[1] + 0.5, s.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'SETTLEMENT',
                id: s.id,
                name: s.name,
                zoneId: s.zoneId,
                subZoneId: s.subZoneId,
                status: isInundated ? 'FLOODED / EVACUATE' : isAtRisk ? 'HIGH ALERT' : 'MONITORING',
                elevationY: s.elevationY,
                details: {
                  Population: s.population.toLocaleString(),
                  'Density Tier': s.densityTier,
                  'Elevation (m)': `${s.elevationMeters}m`,
                  'Baseline Risk': s.baselineFloodRisk,
                  'Road Node': s.nearestRoadNodeId
                }
              });
            }}
          >
            <mesh>
              <cylinderGeometry args={[0.35, 0.35, 0.8, 12]} />
              <meshStandardMaterial
                color={pinColor}
                emissive={pinColor}
                emissiveIntensity={isInundated ? 0.65 : 0.25}
              />
            </mesh>
            {showLabels && (
              <Html position={[0, 1.35, 0]} center distanceFactor={62} zIndexRange={[10, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono whitespace-nowrap border shadow cursor-pointer ${
                    isInundated
                      ? 'bg-rose-950/95 text-rose-200 border-rose-500 font-bold'
                      : isAtRisk
                      ? 'bg-amber-950/90 text-amber-200 border-amber-500'
                      : 'bg-slate-950/80 text-slate-200 border-slate-700'
                  }`}
                >
                  {s.name}
                  {isInundated ? ' · FLOOD' : ''}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
