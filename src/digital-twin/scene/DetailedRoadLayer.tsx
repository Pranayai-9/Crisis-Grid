import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { INFRA_ROAD_EDGES, INFRA_ROAD_NODES, LiveEdgeState } from '../network/routingEngine';
import { InfraRoadEdge } from '../network/types';
import { InspectedEntity } from '../../components/twin/twinTypes';

export type ZoomLodLevel = 'DISTRICT' | 'REGIONAL' | 'URBAN' | 'STREET';

interface DetailedRoadLayerProps {
  showPrimary: boolean;
  showSecondary: boolean;
  showLocal: boolean;
  showIntersections: boolean;
  showAccessibilityColors: boolean;
  zoomLod: ZoomLodLevel;
  edgeStates: Map<string, LiveEdgeState>;
  onSelectEntity: (entity: InspectedEntity) => void;
}

function buildCarriagewayGeometry(
  pts: Array<{ x: number; y: number; z: number }>,
  width: number,
  yLift = 0.16
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const halfW = width * 0.5;

  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    positions.push(curr.x - nx * halfW, curr.y + yLift, curr.z - nz * halfW);
    positions.push(curr.x + nx * halfW, curr.y + yLift, curr.z + nz * halfW);

    if (i < pts.length - 1) {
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

export const DetailedRoadLayer: React.FC<DetailedRoadLayerProps> = ({
  showPrimary,
  showSecondary,
  showLocal,
  showIntersections,
  showAccessibilityColors,
  zoomLod,
  edgeStates,
  onSelectEntity
}) => {
  const nodeMap = useMemo(
    () => new Map(INFRA_ROAD_NODES.map((n) => [n.id, n])),
    []
  );

  const edgeGeometries = useMemo(() => {
    return INFRA_ROAD_EDGES.map((edge) => {
      const carriageway = buildCarriagewayGeometry(edge.geometry, edge.widthMeters, 0.16);
      const centerLinePts = edge.geometry.map(
        (p) => [p.x, p.y + 0.21, p.z] as [number, number, number]
      );
      return { edge, carriageway, centerLinePts };
    });
  }, []);

  const isEdgeVisible = (edge: InfraRoadEdge) => {
    if (edge.roadClass === 'HIGHWAY' || edge.roadClass === 'STATE_HIGHWAY') return showPrimary;
    if (edge.roadClass === 'ARTERIAL' || edge.roadClass === 'SECONDARY') {
      return showSecondary && (zoomLod !== 'DISTRICT' || edge.roadClass === 'ARTERIAL');
    }
    // TERTIARY, RURAL, SERVICE
    if (!showLocal) return false;
    return zoomLod === 'URBAN' || zoomLod === 'STREET' || edge.roadClass === 'RURAL';
  };

  const showMarkings = zoomLod === 'URBAN' || zoomLod === 'STREET';

  return (
    <group>
      {edgeGeometries.map(({ edge, carriageway, centerLinePts }) => {
        if (!isEdgeVisible(edge)) return null;

        const live = edgeStates.get(edge.id);
        const status = live?.status ?? edge.status;
        const floodDepth = live?.floodDepth ?? edge.floodDepth;

        let color = '#334155';
        if (showAccessibilityColors) {
          color =
            status === 'BLOCKED'
              ? '#CD0D0D'
              : status === 'AT_RISK'
              ? '#92400E'
              : edge.roadClass === 'HIGHWAY'
              ? '#1E5E3E'
              : edge.roadClass === 'STATE_HIGHWAY'
              ? '#1F6B47'
              : '#24A850';
        } else {
          color =
            edge.roadClass === 'HIGHWAY'
              ? '#475569'
              : edge.roadClass === 'STATE_HIGHWAY'
              ? '#334155'
              : '#1E293B';
        }

        const markingColor =
          status === 'BLOCKED'
            ? '#FCA5A5'
            : status === 'AT_RISK'
            ? '#F6B622'
            : edge.roadClass === 'HIGHWAY'
            ? '#86EFAC'
            : '#E2E8F0';

        const startNode = nodeMap.get(edge.startNodeId);
        const endNode = nodeMap.get(edge.endNodeId);

        return (
          <group key={edge.id}>
            <mesh
              geometry={carriageway}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                onSelectEntity({
                  kind: 'ROAD',
                  id: edge.id,
                  name: edge.name,
                  zoneId: edge.zoneId,
                  status,
                  details: {
                    Class: `${edge.roadClass} (${edge.laneCount} lanes, ${edge.widthMeters}m)`,
                    'Connected Nodes': `${startNode?.id ?? edge.startNodeId} ↔ ${endNode?.id ?? edge.endNodeId}`,
                    Distance: `${(edge.distanceMeters / 1000).toFixed(2)} km`,
                    'Base Speed': `${edge.baseSpeedKmh} km/h`,
                    'Flood Depth': `${floodDepth} m`,
                    ...(edge.bridgeId ? { Bridge: edge.bridgeId } : {})
                  }
                });
              }}
            >
              <meshStandardMaterial
                color={color}
                roughness={0.85}
                metalness={0.08}
                side={THREE.DoubleSide}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-4}
              />
            </mesh>

            {/* Center lane markings at Urban / Street zoom */}
            {showMarkings && (edge.laneCount >= 2 || status !== 'OPEN') && (
              <Line
                points={centerLinePts}
                color={markingColor}
                lineWidth={1.2}
                dashed={edge.roadClass !== 'HIGHWAY'}
                dashSize={0.8}
                gapSize={0.6}
                transparent
                opacity={0.85}
              />
            )}
          </group>
        );
      })}

      {/* Explicit Intersection & Junction Nodes */}
      {showIntersections &&
        (zoomLod === 'URBAN' || zoomLod === 'STREET' || zoomLod === 'REGIONAL') &&
        INFRA_ROAD_NODES.filter((n) => n.nodeType !== 'FACILITY_ACCESS').map((node) => (
          <mesh
            key={node.id}
            position={[node.position.x, node.position.y + 0.19, node.position.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'ROAD',
                id: node.id,
                name: node.name,
                zoneId: node.zoneId,
                status: node.nodeType,
                details: {
                  'Node Type': node.nodeType,
                  Position: `(${node.position.x}, ${node.position.z})`,
                  'Elevation Y': node.position.y
                }
              });
            }}
          >
            <circleGeometry
              args={[
                node.nodeType === 'BRIDGE_ENTRY' || node.nodeType === 'BRIDGE_EXIT' ? 0.65 : 0.45,
                12
              ]}
            />
            <meshStandardMaterial
              color={
                node.nodeType === 'BRIDGE_ENTRY' || node.nodeType === 'BRIDGE_EXIT'
                  ? '#38BDF8'
                  : '#94A3B8'
              }
            />
          </mesh>
        ))}
    </group>
  );
};
