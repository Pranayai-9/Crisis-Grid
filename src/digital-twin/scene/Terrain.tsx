import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import { getElevation } from '../../spatial/elevation';
import { getDistanceToRiver } from '../../spatial/riverSpline';
import { getZoneAt } from '../../spatial/zoneUtils';

interface TerrainProps {
  visible?: boolean;
  xrayDrainageMode?: boolean;
  onHoverPoint?: (pt: { x: number; y: number; z: number } | null) => void;
}

export const Terrain: React.FC<TerrainProps> = ({
  visible = true,
  xrayDrainageMode = false,
  onHoverPoint
}) => {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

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

      // Subdued dark-mode EOC biome palette for high figure-ground contrast
      if (z > WORLD_CONFIG.COASTLINE_Z) {
        color.set('#0b2232'); // Coastal shelf & deep seabed
      } else if (riverDist < 2.2 && z >= WORLD_CONFIG.DAM_POSITION.z) {
        color.set('#132c3a'); // Carved riverbed
      } else if (riverDist < 3.6 && z >= WORLD_CONFIG.DAM_POSITION.z) {
        color.set('#3d382f'); // Riverbank embankment
      } else if (y >= 17.5) {
        color.set('#4c4f54'); // Stonepeak high rocky ridges
      } else if (y >= 14.2) {
        color.set('#3a3e42'); // Upper rocky slopes
      } else if (y >= 8.8) {
        color.set('#1a3529'); // Forested Z1 mountain slopes
      } else if (y >= 4.1) {
        color.set('#26422c'); // Z2 agricultural terraces
      } else if (macroZoneId === 'Z3' || macroZoneId === 'Z4') {
        const urbanBlend = Math.hypot(x, z - 5) < 16 ? '#262d36' : '#2d3135';
        color.set(urbanBlend); // Z3/Z4 urban slate-asphalt
      } else if (y >= 0.7) {
        color.set('#21382d'); // Downstream floodplain & Z5
      } else {
        color.set(z > 42 ? '#3f3d33' : '#18332d'); // Kalkilavi wetlands & sandy shore
      }

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const onBeforeCompile = useMemo(() => {
    return (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vTerrainY;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vTerrainY = position.y;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vTerrainY;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Crisp anti-aliased topographic contours via screen-space derivatives
          float minorStep = 0.5;  // 25m
          float majorStep = 2.0;  // 100m
          float coordMinor = vTerrainY / minorStep;
          float coordMajor = vTerrainY / majorStep;
          float fwMinor = max(fwidth(coordMinor), 0.0001);
          float fwMajor = max(fwidth(coordMajor), 0.0001);
          float lineMinor = 1.0 - smoothstep(0.0, 1.35, abs(fract(coordMinor - 0.5) - 0.5) / fwMinor);
          float lineMajor = 1.0 - smoothstep(0.0, 1.5, abs(fract(coordMajor - 0.5) - 0.5) / fwMajor);
          if (vTerrainY > 0.15) {
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.45, 0.56), lineMinor * 0.16);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.65, 0.78), lineMajor * 0.30);
          }`
        );
    };
  }, []);

  if (!visible) return null;

  return (
    <mesh
      geometry={geometry}
      receiveShadow
      onPointerMove={
        onHoverPoint
          ? (e) => {
              onHoverPoint({ x: e.point.x, y: e.point.y, z: e.point.z });
            }
          : undefined
      }
      onPointerOut={onHoverPoint ? () => onHoverPoint(null) : undefined}
    >
      <meshStandardMaterial
        ref={matRef}
        vertexColors
        roughness={0.92}
        metalness={0.05}
        transparent={xrayDrainageMode}
        opacity={xrayDrainageMode ? 0.28 : 1.0}
        depthWrite={!xrayDrainageMode}
        onBeforeCompile={onBeforeCompile}
      />
    </mesh>
  );
};
