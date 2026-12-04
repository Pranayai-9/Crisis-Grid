import React, { useMemo } from 'react';
import { Line, Html } from '@react-three/drei';
import drainageRaw from '../../data/varuna-infrastructure/drainage_network.json';
import { DrainageEdge, DrainageNode } from '../network/types';
import { InspectedEntity } from '../../components/twin/twinTypes';
import { ZoomLodLevel } from './DetailedRoadLayer';

const DRAINAGE_NODES: DrainageNode[] = drainageRaw.nodes as DrainageNode[];
const DRAINAGE_EDGES: DrainageEdge[] = drainageRaw.edges as DrainageEdge[];

interface DrainageNetworkLayerProps {
  visible?: boolean;
  showLabels?: boolean;
  zoomLod: ZoomLodLevel;
  drainageEffectiveness: number;
  onSelectEntity: (entity: InspectedEntity) => void;
}

export const DrainageNetworkLayer: React.FC<DrainageNetworkLayerProps> = ({
  visible = false,
  showLabels = true,
  zoomLod,
  drainageEffectiveness,
  onSelectEntity
}) => {
  const nodeMap = useMemo(
    () => new Map(DRAINAGE_NODES.map((n) => [n.id, n])),
    []
  );

  if (!visible) return null;

  const isOverwhelmed = drainageEffectiveness < 40;
  const isDegraded = drainageEffectiveness < 70;
  const channelColor = isOverwhelmed ? '#F43F5E' : isDegraded ? '#F59E0B' : '#06B6D4';

  return (
    <group>
      {DRAINAGE_EDGES.map((edge) => {
        const pts = edge.geometry.map(
          (p) => [p.x, p.y + 0.25, p.z] as [number, number, number]
        );
        const fromNode = nodeMap.get(edge.fromNodeId);
        const toNode = nodeMap.get(edge.toNodeId);

        return (
          <Line
            key={edge.id}
            points={pts}
            color={channelColor}
            lineWidth={edge.channelType === 'PRIMARY_CHANNEL' ? 3.0 : 2.0}
            dashed
            dashSize={0.9}
            gapSize={0.4}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'FACILITY',
                id: edge.id,
                name: edge.name,
                zoneId: edge.zoneId,
                status: isOverwhelmed ? 'OVERWHELMED' : isDegraded ? 'DEGRADED' : 'OPERATIONAL',
                details: {
                  Type: edge.channelType,
                  Upstream: fromNode?.name ?? edge.fromNodeId,
                  Downstream: toNode?.name ?? edge.toNodeId,
                  Capacity: `${edge.capacityM3s} m³/s`,
                  'Drainage Eff.': `${drainageEffectiveness}%`
                }
              });
            }}
          />
        );
      })}

      {DRAINAGE_NODES.map((dn) => {
        const status = isOverwhelmed ? 'OVERWHELMED' : isDegraded ? 'DEGRADED' : dn.status;
        const color =
          dn.assetType === 'PUMP_STATION'
            ? isOverwhelmed
              ? '#EF4444'
              : '#10B981'
            : dn.assetType === 'CULVERT'
            ? '#F59E0B'
            : '#06B6D4';

        return (
          <group
            key={dn.id}
            position={[dn.position[0], dn.position[1] + 0.4, dn.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'FACILITY',
                id: dn.id,
                name: dn.name,
                zoneId: dn.zoneId,
                status,
                elevationY: dn.position[1],
                details: {
                  Asset: dn.assetType,
                  Capacity: `${dn.capacityM3s} m³/s`,
                  Blockage: `${Math.min(95, dn.blockagePct + Math.round((100 - drainageEffectiveness) * 0.5))}%`
                }
              });
            }}
          >
            <mesh>
              <cylinderGeometry args={[0.45, 0.55, 0.7, 8]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
            </mesh>
            {showLabels && (zoomLod === 'URBAN' || zoomLod === 'STREET') && (
              <Html position={[0, 1.0, 0]} center distanceFactor={55} zIndexRange={[5, 0]}>
                <div className="px-1 py-0.5 rounded bg-cyan-950/90 border border-cyan-500/60 text-cyan-200 text-[8px] font-mono whitespace-nowrap pointer-events-none">
                  {dn.id}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
