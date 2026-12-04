import React, { useMemo } from 'react';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import { getElevation } from '../../spatial/elevation';
import { getDistanceToRiver } from '../../spatial/riverSpline';

interface TerrainMeshProps {
  visible?: boolean;
}

export const TerrainMesh: React.FC<TerrainMeshProps> = ({ visible = true }) => {
  const geometry = useMemo(() => {
    const segX = 120;
    const segZ = 100;
    const geom = new THREE.PlaneGeometry(WORLD_CONFIG.WIDTH, WORLD_CONFIG.DEPTH, segX, segZ);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getElevation(x, z);
      pos.setY(i, y);

      const riverDist = z >= WORLD_CONFIG.DAM_POSITION.z ? getDistanceToRiver(x, z) : 99;

      if (z > WORLD_CONFIG.COASTLINE_Z) {
        // Coastal sand & shallow shelf
        color.setRGB(0.14, 0.24, 0.28);
      } else if (riverDist < 2.1 && z >= WORLD_CONFIG.DAM_POSITION.z) {
        // Riverbed gravel/silt
        color.setRGB(0.13, 0.22, 0.27);
      } else if (y >= 16.5) {
        // High rocky mountain peaks (Stonepeak)
        color.setRGB(0.36, 0.42, 0.47);
      } else if (y >= 9.0) {
        // Western Ghats forested slopes
        color.setRGB(0.13, 0.30, 0.22);
      } else if (y >= 4.2) {
        // Upper river agricultural belt
        color.setRGB(0.18, 0.36, 0.22);
      } else if (y >= 1.6) {
        // Urban & peri-urban plains
        color.setRGB(0.16, 0.24, 0.26);
      } else if (y >= 0.4) {
        // Downstream floodplain & wetlands
        color.setRGB(0.13, 0.28, 0.24);
      } else {
        // Estuary & coastal marsh
        color.setRGB(0.22, 0.30, 0.25);
      }

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    return geom;
  }, []);

  if (!visible) return null;

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        vertexColors
        roughness={0.88}
        metalness={0.05}
        flatShading={false}
      />
    </mesh>
  );
};
