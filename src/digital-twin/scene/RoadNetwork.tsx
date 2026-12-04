import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import roadGraph from '../../data/varuna_road_graph.json';
import { getElevation } from '../../spatial/elevation';
import { useSimulation } from '../../context/SimulationContext';
import { InspectedEntity } from '../../components/twin/twinTypes';

export interface TwinRoadSegment {
  id: string;
  startNode: string;
  endNode: string;
  distance: number;
  baseTravelTime: number;
  accessibility: number;
  status: 'OPEN' | 'AT_RISK' | 'BLOCKED';
  floodDepth: number;
}

interface RoadNetworkProps {
  visible?: boolean;
  floodStageOffsetY: number;
  manualRoadOverrides: Record<string, 'OPEN' | 'AT_RISK' | 'BLOCKED'>;
  b2Failed?: boolean;
  onSelectEntity: (entity: InspectedEntity) => void;
}

export const RoadNetwork: React.FC<RoadNetworkProps> = ({
  visible = true,
  floodStageOffsetY,
  manualRoadOverrides,
  b2Failed = false,
  onSelectEntity
}) => {
  const { roads: simRoads, nh27Blocked } = useSimulation();

  const nodeMap = useMemo(
    () => new Map(roadGraph.nodes.map((n) => [n.id, n])),
    []
  );

  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);

  const segments = useMemo(() => {
    const anySimBlocked = simRoads.some((r) => r.status === 'BLOCKED');
    const anySimFlooded = simRoads.some((r) => r.status === 'FLOODED');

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
      const rawFloodDepth = Math.max(0, Number((floodplainWaterY - minY).toFixed(2)));
      const isSouthFloodplain = Math.max(a.z, b.z) > 15;

      let status: TwinRoadSegment['status'] = 'OPEN';
      let accessibility = 100;

      if (b2Failed && edge.id === 'E_SH27_B2') {
        status = 'BLOCKED';
        accessibility = 0;
      } else if (nh27Blocked && edge.corridor === 'SH-27') {
        status = 'BLOCKED';
        accessibility = 0;
      } else if (isSouthFloodplain && rawFloodDepth > 0.35) {
        status = 'BLOCKED';
        accessibility = 15;
      } else if (
        (isSouthFloodplain && rawFloodDepth > 0.05) ||
        (edge.corridor === 'NH-48' && anySimFlooded && edge.to === 'N_NH48_SOUTH_DELTA') ||
        (anySimBlocked && edge.id === 'E_SH27_2')
      ) {
        status = 'AT_RISK';
        accessibility = 55;
      }

      const override = manualRoadOverrides[edge.id];
      if (override) {
        status = override;
        accessibility = override === 'OPEN' ? 100 : override === 'AT_RISK' ? 50 : 0;
      }

      const segment: TwinRoadSegment = {
        id: edge.id,
        startNode: edge.from,
        endNode: edge.to,
        distance: edge.weightKm,
        baseTravelTime: Number(((edge.weightKm / (edge.corridor === 'FEEDER' ? 35 : 55)) * 60).toFixed(1)),
        accessibility,
        status,
        floodDepth: rawFloodDepth
      };

      return { edge, segment, pts };
    });
  }, [nodeMap, simRoads, nh27Blocked, floodplainWaterY, manualRoadOverrides, b2Failed]);

  if (!visible) return null;

  return (
    <group>
      {segments.map(({ edge, segment, pts }) => {
        // Open = Green, At risk = Amber, Blocked = Red
        const color =
          segment.status === 'BLOCKED'
            ? '#EF4444'
            : segment.status === 'AT_RISK'
            ? '#F59E0B'
            : '#22C55E';

        const width = edge.corridor === 'NH-48' ? 3.2 : edge.corridor === 'SH-27' ? 2.8 : 1.9;

        return (
          <Line
            key={edge.id}
            points={pts}
            color={color}
            lineWidth={width}
            transparent
            opacity={0.95}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'ROAD',
                id: edge.id,
                name: edge.name,
                zoneId: nodeMap.get(edge.from)?.zoneId ?? 'Z4',
                status: segment.status,
                details: {
                  Corridor: edge.corridor,
                  'Start → End': `${segment.startNode} → ${segment.endNode}`,
                  Distance: `${segment.distance} km`,
                  'Base Travel Time': `${segment.baseTravelTime} min`,
                  Accessibility: `${segment.accessibility}%`,
                  'Flood Depth': `${segment.floodDepth} m`
                }
              });
            }}
          />
        );
      })}
    </group>
  );
};
