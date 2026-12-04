import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { getElevation } from '../../spatial/elevation';
import { WORLD_CONFIG } from '../../spatial/worldConfig';

interface MountainsProps {
  visible?: boolean;
  showLabels?: boolean;
}

interface RidgeSpec {
  id: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  extraHeight: number;
  seed: number;
  rockColor: string;
  forestColor: string;
}

const RIDGE_FORMATIONS: RidgeSpec[] = [
  // Main Stonepeak upstream catchment range (NW of reservoir)
  {
    id: 'stonepeak-range',
    cx: -24,
    cz: -38,
    width: 30,
    depth: 22,
    extraHeight: 4.8,
    seed: 1.7,
    rockColor: '#7D7B75',
    forestColor: '#1B4332'
  },
  // Far-west highland ridge (above Pine Valley & Ridgeview)
  {
    id: 'west-ghats-ridge',
    cx: -48,
    cz: -30,
    width: 22,
    depth: 30,
    extraHeight: 3.4,
    seed: 3.3,
    rockColor: '#6D6B64',
    forestColor: '#1E4A35'
  },
  // Reservoir eastern catchment hill formation
  {
    id: 'east-catchment-hills',
    cx: 24,
    cz: -40,
    width: 24,
    depth: 18,
    extraHeight: 2.8,
    seed: 5.1,
    rockColor: '#69655C',
    forestColor: '#23533A'
  },
  // Smaller foothill spur framing the upper valley
  {
    id: 'valley-spur',
    cx: -36,
    cz: -14,
    width: 18,
    depth: 14,
    extraHeight: 1.9,
    seed: 7.4,
    rockColor: '#5B5952',
    forestColor: '#275A3E'
  }
];

function ridgeNoise(x: number, z: number, seed: number): number {
  const a = Math.sin(x * 0.28 + seed) * Math.cos(z * 0.24 - seed * 0.7);
  const b = Math.sin((x + z) * 0.45 + seed * 1.9) * 0.5;
  // Ridged multifractal-like absolute fold (1 - |n|) for realistic mountain crests
  const ridge = 1 - Math.abs(a * 0.65 + b * 0.35);
  return ridge * ridge;
}

export const Mountains: React.FC<MountainsProps> = ({
  visible = true,
  showLabels = true
}) => {
  const ridgeMeshes = useMemo(() => {
    return RIDGE_FORMATIONS.map((spec) => {
      const segX = 28;
      const segZ = 24;
      const geom = new THREE.PlaneGeometry(spec.width, spec.depth, segX, segZ);
      geom.rotateX(-Math.PI / 2);

      const pos = geom.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const rockCol = new THREE.Color(spec.rockColor);
      const forestCol = new THREE.Color(spec.forestColor);
      const tmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        const wx = spec.cx + lx;
        const wz = spec.cz + lz;

        const nx = lx / (spec.width * 0.5);
        const nz = lz / (spec.depth * 0.5);
        const radial = Math.sqrt(nx * nx + nz * nz);
        const falloff = Math.max(0, 1 - radial);
        const smoothFalloff = falloff * falloff * (3 - 2 * falloff);

        const crest = ridgeNoise(wx, wz, spec.seed);
        const baseTerrainY = getElevation(wx, wz);
        const addY = spec.extraHeight * smoothFalloff * (0.45 + 0.65 * crest);

        // Sink edges slightly below terrain so there are no floating seams
        const y = baseTerrainY - 0.15 + addY;
        pos.setY(i, y);

        const rockMix = Math.min(1, Math.max(0, (addY / spec.extraHeight - 0.32) * 1.6));
        tmp.copy(forestCol).lerp(rockCol, rockMix);
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }

      geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geom.computeVertexNormals();
      return { spec, geom };
    });
  }, []);

  if (!visible) return null;

  const sp = WORLD_CONFIG.STONEPEAK;
  const spY = getElevation(sp.x, sp.z) + 5.2;

  return (
    <group>
      {ridgeMeshes.map(({ spec, geom }) => (
        <mesh key={spec.id} geometry={geom} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.92} metalness={0.03} />
        </mesh>
      ))}

      {showLabels && (
        <Html position={[sp.x, spY, sp.z]} center distanceFactor={68} zIndexRange={[10, 0]}>
          <div className="px-2 py-0.5 rounded bg-slate-950/90 border border-slate-600 text-slate-200 text-[9px] font-mono font-bold whitespace-nowrap">
            Stonepeak (1,250m)
          </div>
        </Html>
      )}
    </group>
  );
};
