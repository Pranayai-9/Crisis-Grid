import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulation } from '../../context/SimulationContext';
import { getElevation } from '../../spatial/elevation';

interface FloodVisualizationProps {
  visible?: boolean;
  showLabels?: boolean;
  floodStageOffsetY: number;
}

const GAUGE_STATIONS = [
  { id: 'GAUGE_Z2', label: 'Upper River Gauge', x: 5, z: -12 },
  { id: 'GAUGE_Z4', label: 'Varunapur Core Gauge', x: 3, z: 10 },
  { id: 'GAUGE_Z5', label: 'Estuary Tidal Gauge', x: 16, z: 36 }
];

export const FloodVisualization: React.FC<FloodVisualizationProps> = ({
  visible = true,
  showLabels = true,
  floodStageOffsetY
}) => {
  const { hydrologicalTelemetry, floodInputs } = useSimulation();
  const ringRef1 = useRef<THREE.Mesh>(null);
  const ringRef2 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef1.current) {
      const s = 1 + (Math.sin(t * 2.2) * 0.08 + 0.08);
      ringRef1.current.scale.set(s, s, 1);
    }
    if (ringRef2.current) {
      const s = 1 + (Math.cos(t * 2.0) * 0.08 + 0.08);
      ringRef2.current.scale.set(s, s, 1);
    }
  });

  if (!visible) return null;

  const urbanDrainageFloodY =
    getElevation(-2, 8) + Math.max(0.05, (floodInputs.drainageLeakPercent / 100) * 0.85 + floodStageOffsetY * 0.25);
  const showUrbanBackflow =
    floodInputs.drainageLeakPercent >= 25 || hydrologicalTelemetry.riverStageMeters >= 4.2;

  const downstreamFloodY =
    getElevation(-12, 28) + Math.max(0.1, floodStageOffsetY * 0.65);

  return (
    <group>
      {/* Simulated Urban Drainage Backflow Surface (Z4 Varunapur Lowland) */}
      {showUrbanBackflow && (
        <mesh position={[-2, urbanDrainageFloodY, 8]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[7.5 + (floodInputs.drainageLeakPercent / 100) * 5.5, 32]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#0284C7"
            emissiveIntensity={0.35}
            transparent
            opacity={0.42}
          />
        </mesh>
      )}

      {/* Simulated Downstream Floodplain Surge Surface (Z3/Z4 Ananthapur & Pattipalli) */}
      {floodStageOffsetY > 0.35 && (
        <mesh position={[-16, downstreamFloodY, 26]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[10 + floodStageOffsetY * 5.5, 36]} />
          <meshStandardMaterial
            color="#0EA5E9"
            emissive="#0369A1"
            emissiveIntensity={0.3}
            transparent
            opacity={0.45}
          />
        </mesh>
      )}

      {/* Animated Flooded-Area Boundary Rings */}
      {floodStageOffsetY > 0.45 && (
        <mesh
          ref={ringRef1}
          position={[-12, getElevation(-12, 28) + 0.35, 28]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[5.5, 6.2, 36]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.65} side={THREE.DoubleSide} />
        </mesh>
      )}
      {showUrbanBackflow && (
        <mesh
          ref={ringRef2}
          position={[-2, getElevation(-2, 8) + 0.35, 8]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[6.0, 6.6, 36]} />
          <meshBasicMaterial color="#F43F5E" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Water-Level Gauge Indicators */}
      {GAUGE_STATIONS.map((g, idx) => {
        const gy = getElevation(g.x, g.z);
        const stage = (hydrologicalTelemetry.riverStageMeters - idx * 0.35).toFixed(1);
        const isDanger = hydrologicalTelemetry.riverStageMeters >= 5.0;

        return (
          <group key={g.id} position={[g.x, gy + 1.2, g.z]}>
            <mesh>
              <cylinderGeometry args={[0.14, 0.14, 2.4, 8]} />
              <meshStandardMaterial color={isDanger ? '#F43F5E' : '#38BDF8'} />
            </mesh>
            {showLabels && (
              <Html position={[0, 1.6, 0]} center distanceFactor={62} zIndexRange={[10, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border ${
                    isDanger
                      ? 'bg-rose-950/90 border-rose-500 text-rose-200'
                      : 'bg-slate-950/85 border-cyan-500/70 text-cyan-200'
                  }`}
                >
                  {stage}m
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
