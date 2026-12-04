import React, { useMemo } from 'react';
import * as THREE from 'three';
import { VARUNA_ZONES } from '../../spatial/zoneUtils';
import { getElevation } from '../../spatial/elevation';
import { useSimulation } from '../../context/SimulationContext';

interface ZoneSeverityLayerProps {
  visible?: boolean;
}

const SEVERITY_COLORS: Record<string, string> = {
  LOW: '#22C55E',      // Green
  MODERATE: '#EAB308', // Yellow
  HIGH: '#F97316',     // Orange
  CRITICAL: '#EF4444'  // Red
};

/**
 * Builds a subdivided, terrain-draped translucent mesh for a 2D zone polygon.
 */
function buildZoneOverlayGeometry(
  polygon: [number, number][],
  center: [number, number]
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  // Center vertex
  const cx = center[0];
  const cz = center[1];
  positions.push(cx, getElevation(cx, cz) + 0.14, cz);

  // Perimeter vertices (subdivided for smooth terrain draping)
  const ringPts: [number, number][] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      ringPts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }

  for (const [px, pz] of ringPts) {
    // Also add midpoint between center and perimeter for better interior terrain hugging
    const mx = (cx + px) * 0.5;
    const mz = (cz + pz) * 0.5;
    positions.push(mx, getElevation(mx, mz) + 0.14, mz);
    positions.push(px, getElevation(px, pz) + 0.14, pz);
  }

  const ringCount = ringPts.length;
  for (let i = 0; i < ringCount; i++) {
    const next = (i + 1) % ringCount;
    const m1 = 1 + i * 2;
    const p1 = 1 + i * 2 + 1;
    const m2 = 1 + next * 2;
    const p2 = 1 + next * 2 + 1;

    // Inner fan triangle
    indices.push(0, m1, m2);
    // Outer ring quad (2 triangles)
    indices.push(m1, p1, p2);
    indices.push(m1, p2, m2);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export const ZoneSeverityLayer: React.FC<ZoneSeverityLayerProps> = ({ visible = true }) => {
  const { zones: simZones } = useSimulation();

  const zoneGeometries = useMemo(() => {
    return VARUNA_ZONES.map((z) => ({
      zone: z,
      geom: buildZoneOverlayGeometry(z.polygon, z.labelPosition)
    }));
  }, []);

  if (!visible) return null;

  return (
    <group>
      {zoneGeometries.map(({ zone, geom }) => {
        const simZone = simZones.find((sz) => sz.id === zone.legacyPrimaryZoneId);
        const severity = simZone?.severity ?? 'MODERATE';
        const color = SEVERITY_COLORS[severity] ?? '#EAB308';

        return (
          <mesh key={zone.id} geometry={geom}>
            <meshBasicMaterial
              color={color}
              transparent
              opacity={severity === 'CRITICAL' ? 0.22 : 0.15}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
    </group>
  );
};
