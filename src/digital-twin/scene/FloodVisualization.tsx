import React from 'react';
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
  showLabels = true
}) => {
  const { hydrologicalTelemetry } = useSimulation();

  if (!visible) return null;

  return (
    <group>
      {/* Water-Level Gauge Indicators (flood surface is rendered by HydroWaterSurface) */}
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
