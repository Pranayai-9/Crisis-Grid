import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { GraphRouteResult, INFRA_ROAD_EDGES } from '../network/routingEngine';

interface RouteOverlayLayerProps {
  visible?: boolean;
  routes: GraphRouteResult[];
}

const ROUTE_COLORS = ['#22D3EE', '#A855F7', '#FACC15'];

export const RouteOverlayLayer: React.FC<RouteOverlayLayerProps> = ({
  visible = true,
  routes
}) => {
  const edgeMap = useMemo(
    () => new Map(INFRA_ROAD_EDGES.map((e) => [e.id, e])),
    []
  );

  if (!visible) return null;

  return (
    <group>
      {routes.map((route, idx) => {
        if (!route.reachable || route.pathEdgeIds.length === 0) return null;
        const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];

        return (
          <group key={route.id}>
            {route.pathEdgeIds.map((eid) => {
              const edge = edgeMap.get(eid);
              if (!edge) return null;
              const pts = edge.geometry.map(
                (p) => [p.x, p.y + 0.32 + idx * 0.04, p.z] as [number, number, number]
              );
              return (
                <Line
                  key={`${route.id}_${eid}`}
                  points={pts}
                  color={color}
                  lineWidth={3.6}
                  transparent
                  opacity={0.95}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
};
