import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { GraphRouteResult, INFRA_ROAD_EDGES } from '../network/routingEngine';

interface RouteOverlayLayerProps {
  visible?: boolean;
  routes: GraphRouteResult[];
}

// Distinct cyan-white palette for Live Dispatch Routes (never amber/yellow)
const ROUTE_COLORS = ['#38BDF8', '#E0F2FE', '#22D3EE'];

export const RouteOverlayLayer: React.FC<RouteOverlayLayerProps> = ({
  visible = true,
  routes
}) => {
  const edgeMap = useMemo(
    () => new Map(INFRA_ROAD_EDGES.map((e) => [e.id, e])),
    []
  );
  const groupRef = useRef<any>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.traverse((obj: any) => {
      if (obj.material && typeof obj.material.dashOffset === 'number') {
        obj.material.dashOffset -= delta * 2.8;
      }
    });
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {routes.map((route, idx) => {
        if (!route.reachable || route.pathEdgeIds.length === 0) return null;
        const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];

        return (
          <group key={route.id}>
            {route.pathEdgeIds.map((eid) => {
              const edge = edgeMap.get(eid);
              if (!edge) return null;
              const pts = edge.geometry.map(
                (p) => [p.x, p.y + 0.34 + idx * 0.04, p.z] as [number, number, number]
              );
              return (
                <Line
                  key={`${route.id}_${eid}`}
                  points={pts}
                  color={color}
                  lineWidth={3.8}
                  dashed
                  dashSize={1.4}
                  gapSize={0.7}
                  transparent
                  opacity={0.96}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
};
