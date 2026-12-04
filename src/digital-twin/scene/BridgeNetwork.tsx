import React from 'react';
import { Html } from '@react-three/drei';
import infraData from '../../data/varuna_infrastructure.json';
import { useSimulation } from '../../context/SimulationContext';
import { InspectedEntity } from '../../components/twin/twinTypes';

interface BridgeNetworkProps {
  visible?: boolean;
  showLabels?: boolean;
  floodStageOffsetY: number;
  failedBridges?: Set<string>;
  onSelectEntity: (entity: InspectedEntity) => void;
}

export const BridgeNetwork: React.FC<BridgeNetworkProps> = ({
  visible = true,
  showLabels = true,
  floodStageOffsetY,
  failedBridges,
  onSelectEntity
}) => {
  const { bridges: simBridges } = useSimulation();

  if (!visible) return null;

  return (
    <group>
      {infraData.bridges.map((bridge) => {
        const simBridge = simBridges.find(
          (sb) => sb.code === bridge.id || sb.name.toLowerCase().includes(bridge.id.toLowerCase())
        );
        const riverLocalWaterY = bridge.position[1] - 0.65 + floodStageOffsetY * 0.65;
        const isImpassable =
          Boolean(failedBridges?.has(bridge.id)) ||
          riverLocalWaterY >= bridge.floodThresholdY ||
          simBridge?.status === 'SUBMERGED' ||
          simBridge?.status === 'CLOSED';
        const isAtRisk =
          !isImpassable &&
          (riverLocalWaterY >= bridge.floodThresholdY - 0.35 || simBridge?.status === 'CAUTION');

        const deckColor = isImpassable ? '#EF4444' : isAtRisk ? '#F59E0B' : '#E2E8F0';
        const statusText = isImpassable ? 'BLOCKED (SUBMERGED)' : isAtRisk ? 'AT_RISK' : 'OPEN';

        return (
          <group
            key={bridge.id}
            position={[bridge.position[0], bridge.position[1] + 0.2, bridge.position[2]]}
            rotation={[0, -bridge.angleRad, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'BRIDGE',
                id: bridge.id,
                name: simBridge?.name ?? bridge.name,
                zoneId: bridge.zoneId,
                subZoneId: bridge.subZoneId,
                status: statusText,
                elevationY: bridge.position[1],
                details: {
                  'Road Edge': bridge.edgeId,
                  'Clearance (m)': simBridge ? `${simBridge.clearanceAboveWaterM.toFixed(1)} m` : 'N/A',
                  'Flood Threshold Y': bridge.floodThresholdY,
                  'Current River Y': Number(riverLocalWaterY.toFixed(2))
                }
              });
            }}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[bridge.width, 0.3, 1.35]} />
              <meshStandardMaterial
                color={deckColor}
                emissive={isImpassable ? '#DC2626' : isAtRisk ? '#D97706' : '#0F172A'}
                emissiveIntensity={isImpassable ? 0.55 : isAtRisk ? 0.35 : 0.1}
                roughness={0.5}
              />
            </mesh>
            <mesh position={[-bridge.width * 0.35, -0.5, 0]}>
              <boxGeometry args={[0.35, 1.0, 1.0]} />
              <meshStandardMaterial color="#475569" />
            </mesh>
            <mesh position={[bridge.width * 0.35, -0.5, 0]}>
              <boxGeometry args={[0.35, 1.0, 1.0]} />
              <meshStandardMaterial color="#475569" />
            </mesh>

            {showLabels && (
              <Html position={[0, 1.2, 0]} center distanceFactor={55} zIndexRange={[10, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border cursor-pointer ${
                    isImpassable
                      ? 'bg-rose-950/95 text-rose-200 border-rose-500 animate-pulse'
                      : isAtRisk
                      ? 'bg-amber-950/95 text-amber-200 border-amber-500'
                      : 'bg-slate-900/90 text-slate-200 border-slate-600'
                  }`}
                >
                  {bridge.id} {isImpassable ? '· BLOCKED' : isAtRisk ? '· AT RISK' : ''}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
