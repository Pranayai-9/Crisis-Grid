import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { WORLD_CONFIG } from '../../spatial/worldConfig';

interface ReservoirProps {
  visible?: boolean;
  showLabels?: boolean;
  reservoirStoragePercent: number;
  reservoirLevelM: number;
}

export const Reservoir: React.FC<ReservoirProps> = ({
  visible = true,
  showLabels = true,
  reservoirStoragePercent,
  reservoirLevelM
}) => {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.emissiveIntensity = 0.22 + Math.sin(clock.getElapsedTime() * 1.1) * 0.04;
    }
  });

  if (!visible) return null;

  const surfaceY =
    WORLD_CONFIG.RESERVOIR_BED_Y + 0.9 + (reservoirStoragePercent / 100) * 1.85;
  const isOvertoppingRisk = reservoirStoragePercent >= 98;

  return (
    <group>
      <mesh
        position={[WORLD_CONFIG.RESERVOIR_CENTER.x, surfaceY, WORLD_CONFIG.RESERVOIR_CENTER.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[WORLD_CONFIG.RESERVOIR_RADIUS_X * 0.96, WORLD_CONFIG.RESERVOIR_RADIUS_Z * 0.96, 1]}
        receiveShadow
      >
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial
          ref={matRef}
          color={isOvertoppingRisk ? '#38BDF8' : '#0284C7'}
          emissive={isOvertoppingRisk ? '#0284C7' : '#0369A1'}
          emissiveIntensity={0.24}
          roughness={0.16}
          metalness={0.38}
          transparent
          opacity={0.9}
        />
      </mesh>

      {showLabels && (
        <Html
          position={[WORLD_CONFIG.RESERVOIR_CENTER.x, surfaceY + 1.8, WORLD_CONFIG.RESERVOIR_CENTER.z]}
          center
          distanceFactor={65}
          zIndexRange={[10, 0]}
        >
          <div
            className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border shadow ${
              isOvertoppingRisk
                ? 'bg-amber-950/95 border-amber-400 text-amber-200 animate-pulse'
                : 'bg-slate-950/90 border-sky-500/70 text-sky-200'
            }`}
          >
            Varuna Reservoir · {reservoirLevelM}m ({reservoirStoragePercent}%)
          </div>
        </Html>
      )}
    </group>
  );
};
