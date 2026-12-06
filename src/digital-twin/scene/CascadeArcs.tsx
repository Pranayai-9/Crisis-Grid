import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import infraData from '../../data/varuna_infrastructure.json';
import { getElevation } from '../../spatial/elevation';
import { sampleHydroAt } from '../../spatial/hydroGrid';

export interface CascadeEdgeDef {
  id: string;
  sourceId: string;
  targetId: string;
  type: 'power' | 'water' | 'medical_supply' | 'road_access' | 'hazmat';
  label: string;
  downstreamCount: number;
}

export const CASCADE_EDGES: CascadeEdgeDef[] = [
  { id: 'CAS_DAM_B1', sourceId: 'DAM_1', targetId: 'B1', type: 'water', label: 'Surge Wave -> B1', downstreamCount: 4 },
  { id: 'CAS_B1_H3', sourceId: 'B1', targetId: 'H3', type: 'road_access', label: 'B1 Access -> H3', downstreamCount: 2 },
  { id: 'CAS_EOC_H1', sourceId: 'EOC_1', targetId: 'H1', type: 'medical_supply', label: 'EOC Dispatch -> H1', downstreamCount: 5 },
  { id: 'CAS_W1_H2', sourceId: 'W1', targetId: 'H2', type: 'hazmat', label: 'Greenfield -> H2', downstreamCount: 3 },
  { id: 'CAS_B2_H4', sourceId: 'B2', targetId: 'H4', type: 'road_access', label: 'B2 Corridor -> H4', downstreamCount: 4 },
  { id: 'CAS_W3_H5', sourceId: 'W3', targetId: 'H5', type: 'medical_supply', label: 'W3 Logistics -> H5', downstreamCount: 3 },
  { id: 'CAS_B3_W2', sourceId: 'B3', targetId: 'W2', type: 'road_access', label: 'B3 -> South Depot W2', downstreamCount: 4 },
  { id: 'CAS_FRS_S4', sourceId: 'FRS_1', targetId: 'S4', type: 'power', label: 'FRS_1 -> S4 Stadium', downstreamCount: 2 }
];

interface CascadeArcsProps {
  visible?: boolean;
  hydroField: Float32Array | null;
  failedBridges: Set<string>;
  damReleaseCusecs: number;
}

function getAssetPos(id: string): [number, number, number] | null {
  const f = infraData.facilities.find((item) => item.id === id);
  if (f) return [f.position[0], getElevation(f.position[0], f.position[2]), f.position[2]];
  const b = infraData.bridges.find((item) => item.id === id);
  if (b) return [b.position[0], getElevation(b.position[0], b.position[2]) + 0.6, b.position[2]];
  return null;
}

export const CascadeArcs: React.FC<CascadeArcsProps> = ({
  visible = false,
  hydroField,
  failedBridges,
  damReleaseCusecs
}) => {
  const pulseRefs = useRef<Array<THREE.Mesh | null>>([]);

  const arcs = useMemo(() => {
    return CASCADE_EDGES.map((edge) => {
      const p1 = getAssetPos(edge.sourceId);
      const p2 = getAssetPos(edge.targetId);
      if (!p1 || !p2) return null;

      const midX = (p1[0] + p2[0]) * 0.5;
      const midZ = (p1[2] + p2[2]) * 0.5;
      const dist = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]);
      const midY = Math.max(p1[1], p2[1]) + 3.5 + dist * 0.14;

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(p1[0], p1[1] + 0.8, p1[2]),
        new THREE.Vector3(midX, midY, midZ),
        new THREE.Vector3(p2[0], p2[1] + 0.8, p2[2])
      );
      const points = curve.getPoints(24).map((v) => [v.x, v.y, v.z] as [number, number, number]);

      const srcHydro = sampleHydroAt(hydroField, p1[0], p1[2]);
      const isBridgeFailed = failedBridges.has(edge.sourceId) || failedBridges.has(edge.targetId);
      const isDamSurge = edge.sourceId === 'DAM_1' && damReleaseCusecs >= 35000;

      const severity: 'CRITICAL' | 'CAUTION' | 'NOMINAL' =
        isBridgeFailed || srcHydro.depthM >= 0.50 || (isDamSurge && damReleaseCusecs >= 60000)
          ? 'CRITICAL'
          : srcHydro.depthM >= 0.20 || isDamSurge
          ? 'CAUTION'
          : 'NOMINAL';

      const color =
        severity === 'CRITICAL' ? '#F43F5E' : severity === 'CAUTION' ? '#F6B622' : '#38BDF8';

      return { edge, curve, points, color, severity };
    }).filter((a): a is NonNullable<typeof a> => a !== null);
  }, [hydroField, failedBridges, damReleaseCusecs]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    arcs.forEach((arc, i) => {
      const mesh = pulseRefs.current[i];
      if (!mesh) return;
      const speed = arc.severity === 'CRITICAL' ? 0.65 : arc.severity === 'CAUTION' ? 0.42 : 0.25;
      const u = (t * speed + i * 0.21) % 1.0;
      const pt = arc.curve.getPoint(u);
      mesh.position.copy(pt);
    });
  });

  if (!visible) return null;

  return (
    <group>
      {arcs.map((arc, i) => (
        <group key={arc.edge.id}>
          <Line
            points={arc.points}
            color={arc.color}
            lineWidth={arc.severity === 'CRITICAL' ? 2.4 : 1.6}
            dashed
            dashSize={0.9}
            gapSize={0.45}
            transparent
            opacity={0.85}
          />
          <mesh
            ref={(el) => {
              pulseRefs.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.36, 10, 10]} />
            <meshBasicMaterial color={arc.color} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
