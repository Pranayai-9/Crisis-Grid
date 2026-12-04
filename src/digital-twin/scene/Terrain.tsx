import React, { useMemo } from 'react';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import { getElevation } from '../../spatial/elevation';
import { getDistanceToRiver } from '../../spatial/riverSpline';
import { getZoneAt } from '../../spatial/zoneUtils';

interface TerrainProps {
  visible?: boolean;
}

export const Terrain: React.FC<TerrainProps> = ({ visible = true }) => {
  const geometry = useMemo(() => {
    const segX = 160;
    const segZ = 140;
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
      const { macroZoneId } = getZoneAt(x, z);

      if (z > WORLD_CONFIG.COASTLINE_Z) {
        // Coastal shelf & blue seabed
        color.set('#143B4D');
      } else if (riverDist < 2.2 && z >= WORLD_CONFIG.DAM_POSITION.z) {
        // Blue-slate riverbed & wet banks
        color.set('#1C3D4D');
      } else if (riverDist < 3.6 && z >= WORLD_CONFIG.DAM_POSITION.z) {
        // Identifiable earthy riverbank
        color.set('#6E6251');
      } else if (y >= 17.5) {
        // High rocky mountain peaks & ridges (brown/grey)
        color.set('#7A7872');
      } else if (y >= 14.2) {
        // Upper rocky slopes (earthy brown-grey)
        color.set('#5E584F');
      } else if (y >= 8.8) {
        // Dense vegetation & forested mountain slopes (darker green)
        color.set('#1E4631');
      } else if (y >= 4.1) {
        // Central agricultural valley (lighter green)
        color.set('#3E733B');
      } else if (macroZoneId === 'Z3' || macroZoneId === 'Z4') {
        // Urban ground & exposed soil (earthy slate/ochre tones)
        const urbanBlend = Math.hypot(x, z - 5) < 16 ? '#4A5154' : '#5E574A';
        color.set(urbanBlend);
      } else if (y >= 0.7) {
        // Downstream floodplain & peri-urban plains
        color.set('#325B3E');
      } else {
        // Coastal wetlands & sandy estuary shore
        color.set(z > 42 ? '#787158' : '#254C42');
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
      <meshStandardMaterial vertexColors roughness={0.9} metalness={0.04} />
    </mesh>
  );
};
