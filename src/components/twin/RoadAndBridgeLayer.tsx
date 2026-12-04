import React, { useMemo } from 'react';
import { Line, Html } from '@react-three/drei';
import roadGraph from '../../data/varuna_road_graph.json';
import infraData from '../../data/varuna_infrastructure.json';
import { getElevation } from '../../spatial/elevation';
import { InspectedEntity } from './twinTypes';

interface RoadAndBridgeLayerProps {
  visible?: boolean;
  showLabels?: boolean;
  floodStageOffsetY: number;
  nh27Blocked: boolean;
  onSelectEntity: (entity: InspectedEntity) => void;
}

export const RoadAndBridgeLayer: React.FC<RoadAndBridgeLayerProps> = ({
  visible = true,
  showLabels = true,
  floodStageOffsetY,
  nh27Blocked,
  onSelectEntity
}) => {
  const nodeMap = useMemo(
    () => new Map(roadGraph.nodes.map((n) => [n.id, n])),
    []
  );

  const drapedEdges = useMemo(() => {
    return roadGraph.edges.map((edge) => {
      const a = nodeMap.get(edge.from)!;
      const b = nodeMap.get(edge.to)!;
      const pts: [number, number, number][] = [];
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        pts.push([x, getElevation(x, z) + 0.16, z]);
      }
      const minY = Math.min(a.y, b.y);
      return { edge, pts, minY };
    });
  }, [nodeMap]);

  if (!visible) return null;

  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);

  return (
    <group>
      {/* Draped Road Network */}
      {drapedEdges.map(({ edge, pts, minY }) => {
        const isFloodedRoad = minY < floodplainWaterY && edge.corridor !== 'NH-48';
        const isSh27Blocked = nh27Blocked && edge.corridor === 'SH-27';

        let color = '#64748B';
        let width = 1.6;
        if (edge.corridor === 'NH-48') {
          color = '#F59E0B';
          width = 3.0;
        } else if (edge.corridor === 'SH-27') {
          color = '#38BDF8';
          width = 2.6;
        }
        if (isFloodedRoad || isSh27Blocked) {
          color = '#F43F5E';
        }

        return (
          <Line
            key={edge.id}
            points={pts}
            color={color}
            lineWidth={width}
            transparent
            opacity={0.92}
          />
        );
      })}

      {/* Dynamically Computed Bridges (B1, B2, B3) */}
      {infraData.bridges.map((bridge) => {
        const riverLocalWaterY = bridge.position[1] - 0.65 + floodStageOffsetY * 0.65;
        const isImpassable = riverLocalWaterY >= bridge.floodThresholdY;
        const deckColor = isImpassable ? '#F43F5E' : '#E2E8F0';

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
                name: bridge.name,
                zoneId: bridge.zoneId,
                subZoneId: bridge.subZoneId,
                status: isImpassable ? 'IMPASSABLE (FLOODED)' : 'OPERATIONAL',
                elevationY: bridge.position[1],
                details: {
                  'Edge ID': bridge.edgeId,
                  'Flood Threshold Y': bridge.floodThresholdY,
                  'Current River Y': Number(riverLocalWaterY.toFixed(2)),
                  Span: `${bridge.width}u`
                }
              });
            }}
          >
            {/* Bridge Deck */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[bridge.width, 0.28, 1.3]} />
              <meshStandardMaterial
                color={deckColor}
                emissive={isImpassable ? '#BE123C' : '#0F172A'}
                emissiveIntensity={isImpassable ? 0.55 : 0.1}
                roughness={0.5}
              />
            </mesh>
            {/* Piers */}
            <mesh position={[-bridge.width * 0.35, -0.5, 0]}>
              <boxGeometry args={[0.35, 1.0, 1.0]} />
              <meshStandardMaterial color="#475569" />
            </mesh>
            <mesh position={[bridge.width * 0.35, -0.5, 0]}>
              <boxGeometry args={[0.35, 1.0, 1.0]} />
              <meshStandardMaterial color="#475569" />
            </mesh>

            {showLabels && (
              <Html position={[0, 1.15, 0]} center distanceFactor={55} zIndexRange={[10, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border ${
                    isImpassable
                      ? 'bg-rose-950/95 text-rose-200 border-rose-500 animate-pulse'
                      : 'bg-slate-900/90 text-slate-200 border-slate-600'
                  }`}
                >
                  {bridge.id} {isImpassable ? '· BLOCKED' : ''}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
