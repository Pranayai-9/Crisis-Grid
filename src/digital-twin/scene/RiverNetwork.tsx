import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import {
  RIVER_SPINE_SAMPLES,
  ESTUARY_WEST_SAMPLES,
  ESTUARY_SOUTH_SAMPLES,
  TRIBUTARY_KAVADI_SAMPLES,
  TRIBUTARY_EAST_SAMPLES,
  RiverPoint
} from '../../spatial/riverSpline';

interface RiverNetworkProps {
  visible?: boolean;
  floodStageOffsetY: number;
  damReleaseCusecs: number;
}

function buildSplineRibbon(
  samples: RiverPoint[],
  widthScale = 1.0,
  yOffset = 0.18
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < samples.length; i++) {
    const curr = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    const halfW = curr.width * 0.52 * widthScale;
    const waterY = curr.y + yOffset;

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

function buildRiverbankEdges(samples: RiverPoint[], bankSide: -1 | 1): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < samples.length; i++) {
    const curr = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = (-tz / len) * bankSide;
    const nz = (tx / len) * bankSide;

    const innerDist = curr.width * 0.54;
    const outerDist = curr.width * 0.85;
    const bankY = curr.y + 0.34;

    positions.push(curr.x + nx * innerDist, bankY, curr.z + nz * innerDist);
    positions.push(curr.x + nx * outerDist, curr.y + 0.1, curr.z + nz * outerDist);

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

export const RiverNetwork: React.FC<RiverNetworkProps> = ({
  visible = true,
  floodStageOffsetY,
  damReleaseCusecs
}) => {
  const mainMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const mainRiverGeom = useMemo(() => buildSplineRibbon(RIVER_SPINE_SAMPLES, 1.04, 0.18), []);
  const westBankGeom = useMemo(() => buildRiverbankEdges(RIVER_SPINE_SAMPLES, -1), []);
  const eastBankGeom = useMemo(() => buildRiverbankEdges(RIVER_SPINE_SAMPLES, 1), []);
  const westEstuaryGeom = useMemo(() => buildSplineRibbon(ESTUARY_WEST_SAMPLES, 1.0, 0.16), []);
  const southEstuaryGeom = useMemo(() => buildSplineRibbon(ESTUARY_SOUTH_SAMPLES, 1.0, 0.16), []);
  const kavadiTribGeom = useMemo(() => buildSplineRibbon(TRIBUTARY_KAVADI_SAMPLES, 0.95, 0.2), []);
  const eastTribGeom = useMemo(() => buildSplineRibbon(TRIBUTARY_EAST_SAMPLES, 0.95, 0.2), []);

  useFrame(({ clock }) => {
    if (mainMatRef.current) {
      const freq = 1.3 + damReleaseCusecs / 45000;
      mainMatRef.current.emissiveIntensity = 0.22 + Math.sin(clock.getElapsedTime() * freq) * 0.05;
    }
  });

  if (!visible) return null;

  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);
  const isHighFlood = floodStageOffsetY > 0.85;

  return (
    <group>
      {/* Sculpted Riverbanks */}
      <mesh geometry={westBankGeom} receiveShadow>
        <meshStandardMaterial color="#6D5E4B" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={eastBankGeom} receiveShadow>
        <meshStandardMaterial color="#6D5E4B" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>

      {/* Main Varuna River + Estuary Distributaries (reactive to floodStageOffsetY) */}
      <group position={[0, floodStageOffsetY * 0.65, 0]}>
        <mesh geometry={mainRiverGeom}>
          <meshStandardMaterial
            ref={mainMatRef}
            color={isHighFlood ? '#38BDF8' : '#0EA5E9'}
            emissive="#0284C7"
            emissiveIntensity={0.22}
            roughness={0.18}
            metalness={0.32}
            transparent
            opacity={0.88}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={westEstuaryGeom}>
          <meshStandardMaterial
            color="#0EA5E9"
            emissive="#0369A1"
            emissiveIntensity={0.18}
            roughness={0.2}
            transparent
            opacity={0.84}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={southEstuaryGeom}>
          <meshStandardMaterial
            color="#0EA5E9"
            emissive="#0369A1"
            emissiveIntensity={0.18}
            roughness={0.2}
            transparent
            opacity={0.84}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Upstream Tributaries (Kavadi Falls & Eastern Foothill Stream) */}
      <mesh geometry={kavadiTribGeom}>
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#0369A1"
          emissiveIntensity={0.2}
          roughness={0.2}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={eastTribGeom}>
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#0369A1"
          emissiveIntensity={0.2}
          roughness={0.2}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>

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
            opacity={0.86}
          />
        </mesh>
      ))}

      {/* Coastal Sea & Reactive Floodplain Water Surface */}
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
