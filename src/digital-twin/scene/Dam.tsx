import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import { getElevation } from '../../spatial/elevation';
import { InspectedEntity } from '../../components/twin/twinTypes';

interface DamProps {
  visible?: boolean;
  showLabels?: boolean;
  damReleaseCusecs: number;
  damGatesOpen: number;
  reservoirLevelM: number;
  reservoirStoragePercent: number;
  onSelectEntity?: (entity: InspectedEntity) => void;
}

export const Dam: React.FC<DamProps> = ({
  visible = true,
  showLabels = true,
  damReleaseCusecs,
  damGatesOpen,
  reservoirLevelM,
  reservoirStoragePercent,
  onSelectEntity
}) => {
  const plumeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sprayRef = useRef<THREE.InstancedMesh>(null);
  const dummy = React.useMemo(() => new THREE.Object3D(), []);
  const sprayCount = 48;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (plumeMatRef.current) {
      const flowSpeed = 2.0 + (damReleaseCusecs / 85000) * 6.0;
      plumeMatRef.current.emissiveIntensity = 0.45 + Math.sin(t * flowSpeed) * 0.15;
    }
    if (sprayRef.current && damReleaseCusecs > 0) {
      const activeCount = Math.max(8, Math.round((damGatesOpen / 6) * sprayCount));
      const speed = 1.6 + (damReleaseCusecs / 60000) * 2.4;
      for (let i = 0; i < sprayCount; i++) {
        if (i >= activeCount) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          sprayRef.current.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const phase = ((t * speed + i * 0.17) % 1.0);
        const gateSpread = ((i % Math.max(1, damGatesOpen)) - (Math.max(1, damGatesOpen) - 1) * 0.5) * 1.15;
        const px = gateSpread + Math.sin(i * 3.1 + t * 4.0) * 0.28;
        const pz = 1.15 + phase * (3.2 + (damReleaseCusecs / 80000) * 2.5);
        const py = 0.35 - phase * 1.35 + Math.sin(phase * Math.PI) * 0.45;
        const s = (1.0 - phase * 0.45) * (0.18 + (damReleaseCusecs / 100000) * 0.16);
        dummy.position.set(px, py, pz);
        dummy.scale.set(s, s * 0.75, s * 1.4);
        dummy.updateMatrix();
        sprayRef.current.setMatrixAt(i, dummy.matrix);
      }
      sprayRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  if (!visible) return null;

  const dx = WORLD_CONFIG.DAM_POSITION.x;
  const dz = WORLD_CONFIG.DAM_POSITION.z;
  const baseY = getElevation(dx, dz);
  const spillwayRatio = Math.min(1, damReleaseCusecs / 85000);

  const releaseStatus =
    damReleaseCusecs >= 60000
      ? 'EMERGENCY SPILLWAY'
      : damReleaseCusecs >= 30000
      ? 'SURGE RELEASE'
      : damReleaseCusecs > 0
      ? 'CONTROLLED RELEASE'
      : 'GATES CLOSED';

  return (
    <group
      position={[dx, baseY + 1.0, dz]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectEntity?.({
          kind: 'FACILITY',
          id: 'DAM_1',
          name: 'Varuna Dam & Spillway',
          zoneId: 'Z1',
          subZoneId: 'zone-a',
          status: releaseStatus,
          elevationY: baseY,
          details: {
            'Reservoir Level': `${reservoirLevelM} m MSL`,
            'Storage': `${reservoirStoragePercent}%`,
            'Spillway Gates': `${damGatesOpen} / 6 Open`,
            'Outflow': `${damReleaseCusecs.toLocaleString()} cusecs`
          }
        });
      }}
    >
      {/* Main Concrete Retaining Wall */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[14.5, 3.6, 2.0]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.65} metalness={0.18} />
      </mesh>

      {/* Crest Roadway */}
      <mesh position={[0, 1.9, 0]} castShadow>
        <boxGeometry args={[14.8, 0.22, 2.3]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>

      {/* 6 Spillway Radial Gates */}
      {[-3.0, -1.8, -0.6, 0.6, 1.8, 3.0].map((gx, idx) => {
        const isOpen = idx < damGatesOpen && damReleaseCusecs > 0;
        return (
          <mesh key={idx} position={[gx, isOpen ? 0.65 : 0.15, 1.02]}>
            <boxGeometry args={[0.9, 1.4, 0.25]} />
            <meshStandardMaterial color={isOpen ? '#38BDF8' : '#1E293B'} />
          </mesh>
        );
      })}

      {/* Animated Spillway Water Plume & Spray Particles */}
      {damReleaseCusecs > 0 && (
        <group>
          <mesh position={[0, -0.55, 1.9 + spillwayRatio * 1.2]} rotation={[-0.42, 0, 0]}>
            <boxGeometry args={[4.2 + spillwayRatio * 2.6, 0.25, 2.2 + spillwayRatio * 2.8]} />
            <meshStandardMaterial
              ref={plumeMatRef}
              color="#7dd3fc"
              emissive="#0284c7"
              emissiveIntensity={0.45}
              transparent
              opacity={0.72 + spillwayRatio * 0.2}
              depthWrite={false}
            />
          </mesh>
          <instancedMesh ref={sprayRef} args={[undefined, undefined, sprayCount]}>
            <icosahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.78} depthWrite={false} />
          </instancedMesh>
        </group>
      )}

      {showLabels && (
        <Html position={[0, 3.0, 0]} center distanceFactor={62} zIndexRange={[10, 0]}>
          <div
            className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border shadow cursor-pointer ${
              damReleaseCusecs >= 60000
                ? 'bg-rose-950/95 border-rose-400 text-rose-100 animate-pulse'
                : damReleaseCusecs >= 30000
                ? 'bg-amber-950/95 border-amber-400 text-amber-200'
                : 'bg-slate-950/90 border-sky-400 text-sky-200'
            }`}
          >
            VARUNA DAM · {releaseStatus} ({(damReleaseCusecs / 1000).toFixed(0)}k cusecs · {damGatesOpen}/6 gates)
          </div>
        </Html>
      )}
    </group>
  );
};
