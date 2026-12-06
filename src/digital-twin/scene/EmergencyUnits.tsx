import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { GraphRouteResult, INFRA_ROAD_EDGES } from '../network/routingEngine';

interface EmergencyUnitsProps {
  visible?: boolean;
  routes: GraphRouteResult[];
}

const UNIT_META = [
  { callsign: 'AMB-01', color: '#38BDF8', shape: 'box' as const },
  { callsign: 'NDRF-BOAT-02', color: '#E0F2FE', shape: 'cone' as const },
  { callsign: 'FIRE-03', color: '#F97316', shape: 'box' as const }
];

export const EmergencyUnits: React.FC<EmergencyUnitsProps> = ({
  visible = true,
  routes
}) => {
  const unitRefs = useRef<Array<THREE.Mesh | null>>([]);

  const routePaths = useMemo(() => {
    const edgeMap = new Map(INFRA_ROAD_EDGES.map((e) => [e.id, e]));
    return routes
      .filter((r) => r.reachable && r.pathEdgeIds.length > 0)
      .slice(0, 3)
      .map((route, idx) => {
        const pts: THREE.Vector3[] = [];
        route.pathEdgeIds.forEach((eid) => {
          const edge = edgeMap.get(eid);
          if (!edge) return;
          edge.geometry.forEach((p) => {
            pts.push(new THREE.Vector3(p.x, p.y + 0.55, p.z));
          });
        });
        if (pts.length < 2) return null;
        const curve = new THREE.CatmullRomCurve3(pts);
        return {
          id: route.id,
          curve,
          meta: UNIT_META[idx % UNIT_META.length]
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }, [routes]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    routePaths.forEach((rp, idx) => {
      const mesh = unitRefs.current[idx];
      if (!mesh) return;
      const u = (t * 0.085 + idx * 0.33) % 1.0;
      const pos = rp.curve.getPointAt(u);
      const lookAt = rp.curve.getPointAt(Math.min(1, u + 0.01));
      mesh.position.copy(pos);
      mesh.lookAt(lookAt);
    });
  });

  if (!visible || routePaths.length === 0) return null;

  return (
    <group>
      {routePaths.map((rp, idx) => (
        <mesh
          key={rp.id}
          ref={(el) => {
            unitRefs.current[idx] = el;
          }}
          castShadow
        >
          {rp.meta.shape === 'cone' ? (
            <coneGeometry args={[0.38, 1.15, 6]} />
          ) : (
            <boxGeometry args={[0.62, 0.48, 1.15]} />
          )}
          <meshStandardMaterial
            color={rp.meta.color}
            emissive={rp.meta.color}
            emissiveIntensity={0.65}
            roughness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
};
