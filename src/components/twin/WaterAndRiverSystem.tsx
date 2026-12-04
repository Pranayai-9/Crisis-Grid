import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import {
  RIVER_SPINE_SAMPLES,
  ESTUARY_WEST_SAMPLES,
  ESTUARY_SOUTH_SAMPLES,
  RiverPoint
} from '../../spatial/riverSpline';

interface WaterAndRiverSystemProps {
  visible?: boolean;
  floodStageOffsetY: number;
  reservoirStoragePercent: number;
  damReleaseCusecs: number;
}

function buildRiverRibbonGeometry(samples: RiverPoint[], widthScale = 1.0): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < samples.length; i++) {
    const curr = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    // Perpendicular in XZ plane
    const nx = -tz / len;
    const nz = tx / len;

    const halfW = (curr.width * 0.52) * widthScale;
    const waterY = curr.y + 0.18;

    positions.push(curr.x - nx * halfW, waterY, curr.z - nz * halfW);
    positions.push(curr.x + nx * halfW, waterY, curr.z + nz * halfW);

    if (i < samples.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export const WaterAndRiverSystem: React.FC<WaterAndRiverSystemProps> = ({
  visible = true,
  floodStageOffsetY,
  reservoirStoragePercent,
  damReleaseCusecs
}) => {
  const riverMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const mainRiverGeom = useMemo(() => buildRiverRibbonGeometry(RIVER_SPINE_SAMPLES, 1.05), []);
  const westEstuaryGeom = useMemo(() => buildRiverRibbonGeometry(ESTUARY_WEST_SAMPLES, 1.0), []);
  const southEstuaryGeom = useMemo(() => buildRiverRibbonGeometry(ESTUARY_SOUTH_SAMPLES, 1.0), []);

  // Animate subtle water shimmer scaled by dam discharge
  useFrame(({ clock }) => {
    if (riverMatRef.current) {
      const pulse = Math.sin(clock.getElapsedTime() * (1.2 + damReleaseCusecs / 45000)) * 0.05;
      riverMatRef.current.emissiveIntensity = 0.22 + pulse;
    }
  });

  if (!visible) return null;

  const reservoirY =
    WORLD_CONFIG.RESERVOIR_BED_Y + 0.9 + (reservoirStoragePercent / 100) * 1.8;

  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);
  const isHighFlood = floodStageOffsetY > 0.85;

  return (
    <group>
      {/* Varuna Reservoir Surface */}
      <mesh
        position={[WORLD_CONFIG.RESERVOIR_CENTER.x, reservoirY, WORLD_CONFIG.RESERVOIR_CENTER.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[WORLD_CONFIG.RESERVOIR_RADIUS_X * 0.95, WORLD_CONFIG.RESERVOIR_RADIUS_Z * 0.95, 1]}
      >
        <circleGeometry args={[1, 40]} />
        <meshStandardMaterial
          color={reservoirStoragePercent > 95 ? '#0EA5E9' : '#0284C7'}
          emissive="#0369A1"
          emissiveIntensity={0.25}
          roughness={0.18}
          metalness={0.35}
          transparent
          opacity={0.88}
        />
      </mesh>

      {/* Varuna River Main Ribbon (lifts with floodStageOffsetY) */}
      <group position={[0, floodStageOffsetY * 0.65, 0]}>
        <mesh geometry={mainRiverGeom}>
          <meshStandardMaterial
            ref={riverMatRef}
            color={isHighFlood ? '#38BDF8' : '#0EA5E9'}
            emissive="#0284C7"
            emissiveIntensity={0.22}
            roughness={0.2}
            metalness={0.3}
            transparent
            opacity={0.86}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={westEstuaryGeom}>
          <meshStandardMaterial
            color="#0EA5E9"
            emissive="#0369A1"
            emissiveIntensity={0.18}
            roughness={0.22}
            transparent
            opacity={0.82}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={southEstuaryGeom}>
          <meshStandardMaterial
            color="#0EA5E9"
            emissive="#0369A1"
            emissiveIntensity={0.18}
            roughness={0.22}
            transparent
            opacity={0.82}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Lakes 1, 2, 3 */}
      {WORLD_CONFIG.LAKES.map((lake) => (
        <mesh
          key={lake.id}
          position={[lake.x, lake.surfaceY + floodStageOffsetY * 0.45, lake.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[lake.rx, lake.rz, 1]}
        >
          <circleGeometry args={[1, 32]} />
          <meshStandardMaterial
            color="#0284C7"
            emissive="#075985"
            emissiveIntensity={0.2}
            roughness={0.2}
            transparent
            opacity={0.84}
          />
        </mesh>
      ))}

      {/* Coastal Sea + Reactive Floodplain Inundation Plane */}
      <mesh position={[0, floodplainWaterY, 32]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WORLD_CONFIG.WIDTH, 38]} />
        <meshStandardMaterial
          color={isHighFlood ? '#0EA5E9' : '#0369A1'}
          emissive="#0C4A6E"
          emissiveIntensity={isHighFlood ? 0.28 : 0.15}
          roughness={0.15}
          metalness={0.35}
          transparent
          opacity={isHighFlood ? 0.68 : 0.52}
        />
      </mesh>
    </group>
  );
};
