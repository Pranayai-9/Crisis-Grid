import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import {
  HYDRO_COLS,
  HYDRO_ROWS,
  HYDRO_CELL_COUNT,
  getStaticTerrainGrid
} from '../../spatial/hydroGrid';

interface HydroWaterSurfaceProps {
  visible?: boolean;
  hydroField: Float32Array | null;
  showArrivalIsochrones?: boolean;
  showVelocityArrows?: boolean;
  cvdSafeMode?: boolean;
  depthFilterRangeM?: [number, number];
}

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uHydroTex;
  uniform sampler2D uStaticTex;
  uniform float uTime;

  varying vec2 vUv;
  varying float vDepthM;
  varying vec2 vVel;
  varying float vPerm;
  varying float vArrivalNorm;

  void main() {
    vUv = uv;
    vec4 hydro = texture2D(uHydroTex, uv);
    vec4 stat = texture2D(uStaticTex, uv);

    float wse = hydro.r;
    float depthM = hydro.g;
    vec2 vel = hydro.ba;
    float demY = stat.g;
    float perm = stat.r;
    float arrivalNorm = stat.b;

    vDepthM = depthM;
    vVel = vel;
    vPerm = perm;
    vArrivalNorm = arrivalNorm;

    vec3 pos = position;
    // Clamp below dry ground so dry cells never Z-fight
    float targetY = (depthM >= 0.02 || perm > 0.1) ? max(demY - 0.04, wse) : (demY - 0.25);

    // Subtle animated surface ripple scaled by velocity
    float speed = length(vel);
    float ripple = sin(pos.x * 0.9 + uTime * 2.4 + vel.x * 2.0) *
                   cos(pos.z * 0.9 - uTime * 2.0 + vel.y * 2.0) *
                   (0.015 + min(0.04, speed * 0.015));

    pos.y = targetY + (depthM >= 0.02 ? ripple : 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uShowIsochrones;
  uniform float uCvdSafe;
  uniform vec2 uDepthRange;

  varying vec2 vUv;
  varying float vDepthM;
  varying vec2 vVel;
  varying float vPerm;
  varying float vArrivalNorm;

  void main() {
    bool isPerm = vPerm > 0.1;

    // Discard dry cells cleanly — zero floating ribbons!
    if (vDepthM < 0.02 && !isPerm) {
      discard;
    }

    // Copernicus-compliant darker permanent hydrography
    vec3 permColor = vec3(0.047, 0.165, 0.259); // #0c2a42
    float permAlpha = 0.86;

    // Dark-mode luminance-inverted, CVD-safe flood depth ramp
    // 0.02-0.30m: #1e6f9f | 0.30-0.60m: #06b6d4 | 0.60-1.20m: #67e8f9 | >1.20m: #d946ef
    vec3 cShallow = vec3(0.118, 0.435, 0.624);
    vec3 cHazard  = vec3(0.024, 0.714, 0.831);
    vec3 cSevere  = vec3(0.404, 0.910, 0.976);
    vec3 cFatal   = uCvdSafe > 0.5 ? vec3(0.960, 0.620, 0.043) : vec3(0.851, 0.275, 0.937);

    vec3 floodColor = cShallow;
    float floodAlpha = 0.62;

    if (vDepthM >= 1.20) {
      floodColor = mix(cSevere, cFatal, clamp((vDepthM - 1.20) / 0.8, 0.0, 1.0));
      floodAlpha = 0.92;
    } else if (vDepthM >= 0.60) {
      floodColor = mix(cHazard, cSevere, (vDepthM - 0.60) / 0.60);
      floodAlpha = 0.86;
    } else if (vDepthM >= 0.30) {
      floodColor = mix(cShallow, cHazard, (vDepthM - 0.30) / 0.30);
      floodAlpha = 0.78;
    }

    // Blend permanent water vs overbank flood
    float overbankFactor = isPerm ? smoothstep(0.65, 1.35, vDepthM) : 1.0;
    vec3 baseCol = mix(permColor, floodColor, overbankFactor);
    float alpha = mix(permAlpha, floodAlpha, overbankFactor);

    // Dim outside dual-handle depth filter range when filtering is active
    if (!isPerm && (vDepthM < uDepthRange.x || vDepthM > uDepthRange.y)) {
      alpha *= 0.18;
    }

    // Advected flow streaks along (vx, vz)
    float speed = length(vVel);
    if (speed > 0.15) {
      vec2 dir = normalize(vVel);
      float streakCoord = dot(vUv * 95.0, dir) - uTime * (1.2 + speed * 0.9);
      float streak = smoothstep(0.65, 0.95, sin(streakCoord) * 0.5 + 0.5);
      baseCol += vec3(0.14, 0.24, 0.30) * streak * min(1.0, speed * 0.45);
    }

    // Animated shoreline foam on shallow leading edge (0.02 - 0.22m)
    if (!isPerm && vDepthM >= 0.02 && vDepthM < 0.24) {
      float foamBand = 1.0 - smoothstep(0.02, 0.24, vDepthM);
      float foamWave = 0.55 + 0.45 * sin(vUv.x * 160.0 + vUv.y * 160.0 - uTime * 3.2);
      baseCol = mix(baseCol, vec3(0.86, 0.95, 1.0), foamBand * foamWave * 0.55);
    }

    // Toggleable Flood-Wave Arrival Isochrones (30m, 60m, 120m, 240m)
    if (uShowIsochrones > 0.5 && !isPerm && vArrivalNorm > 0.01) {
      float mins = vArrivalNorm * 300.0;
      float ring = 0.0;
      if (abs(mins - 30.0) < 4.5 || abs(mins - 60.0) < 5.5 || abs(mins - 120.0) < 7.0 || abs(mins - 240.0) < 9.0) {
        ring = 1.0;
      }
      baseCol = mix(baseCol, vec3(0.98, 0.80, 0.18), ring * 0.85);
    }

    gl_FragColor = vec4(baseCol, alpha);
  }
`;

export const HydroWaterSurface: React.FC<HydroWaterSurfaceProps> = ({
  visible = true,
  hydroField,
  showArrivalIsochrones = false,
  showVelocityArrows = true,
  cvdSafeMode = false,
  depthFilterRangeM = [0, 3.0]
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const arrowsRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(() => {
    const geom = new THREE.PlaneGeometry(
      WORLD_CONFIG.WIDTH,
      WORLD_CONFIG.DEPTH,
      HYDRO_COLS - 1,
      HYDRO_ROWS - 1
    );
    geom.rotateX(-Math.PI / 2);
    return geom;
  }, []);

  const hydroTex = useMemo(() => {
    const data = new Float32Array(HYDRO_CELL_COUNT * 4);
    const tex = new THREE.DataTexture(
      data,
      HYDRO_COLS,
      HYDRO_ROWS,
      THREE.RGBAFormat,
      THREE.FloatType
    );
    tex.colorSpace = THREE.NoColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const staticTex = useMemo(() => {
    const staticGrid = getStaticTerrainGrid();
    const data = new Float32Array(HYDRO_CELL_COUNT * 4);
    for (let i = 0; i < HYDRO_CELL_COUNT; i++) {
      data[i * 4] = staticGrid.permanentMask[i] > 0 ? 1.0 : 0.0;
      data[i * 4 + 1] = staticGrid.demY[i];
      data[i * 4 + 2] = 0.0;
      data[i * 4 + 3] = 1.0;
    }
    const tex = new THREE.DataTexture(
      data,
      HYDRO_COLS,
      HYDRO_ROWS,
      THREE.RGBAFormat,
      THREE.FloatType
    );
    tex.colorSpace = THREE.NoColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, []);

  // Update GPU textures when hydroField arrives from Web Worker
  useEffect(() => {
    if (!hydroField || hydroField.length < HYDRO_CELL_COUNT * 5) return;

    const hData = hydroTex.image.data as Float32Array;
    const sData = staticTex.image.data as Float32Array;
    for (let i = 0; i < HYDRO_CELL_COUNT; i++) {
      const src = i * 5;
      const dst = i * 4;
      hData[dst] = hydroField[src];       // WSE
      hData[dst + 1] = hydroField[src + 1]; // depthM
      hData[dst + 2] = hydroField[src + 2]; // vx
      hData[dst + 3] = hydroField[src + 3]; // vz
      const arr = hydroField[src + 4];
      sData[dst + 2] = arr >= 0 ? Math.min(1, arr / 300) : 0;
    }
    hydroTex.needsUpdate = true;
    staticTex.needsUpdate = true;
  }, [hydroField, hydroTex, staticTex]);

  // Update Instanced Velocity Tracer Arrows
  useEffect(() => {
    if (!arrowsRef.current || !hydroField || !showVelocityArrows) return;
    const dummy = new THREE.Object3D();
    let count = 0;
    const maxArrows = 600;

    for (let row = 4; row < HYDRO_ROWS - 4 && count < maxArrows; row += 5) {
      for (let col = 4; col < HYDRO_COLS - 4 && count < maxArrows; col += 5) {
        const idx = (row * HYDRO_COLS + col) * 5;
        const wse = hydroField[idx];
        const depthM = hydroField[idx + 1];
        const vx = hydroField[idx + 2];
        const vz = hydroField[idx + 3];
        const speed = Math.hypot(vx, vz);

        if (depthM < 0.18 || speed < 0.35) continue;

        const u = col / (HYDRO_COLS - 1);
        const v = row / (HYDRO_ROWS - 1);
        const x = WORLD_CONFIG.X_MIN + u * WORLD_CONFIG.WIDTH;
        const z = WORLD_CONFIG.Z_MIN + v * WORLD_CONFIG.DEPTH;

        dummy.position.set(x, wse + 0.16, z);
        dummy.rotation.set(0, Math.atan2(vx, vz), 0);
        const s = 0.65 + Math.min(0.85, speed * 0.35);
        dummy.scale.set(s, 1, s);
        dummy.updateMatrix();
        arrowsRef.current.setMatrixAt(count, dummy.matrix);
        count++;
      }
    }

    arrowsRef.current.count = count;
    arrowsRef.current.instanceMatrix.needsUpdate = true;
  }, [hydroField, showVelocityArrows]);

  const arrowGeom = useMemo(() => {
    const g = new THREE.ConeGeometry(0.22, 0.72, 4);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      arrowGeom.dispose();
      hydroTex.dispose();
      staticTex.dispose();
    };
  }, [geometry, arrowGeom, hydroTex, staticTex]);

  const uniforms = useMemo(
    () => ({
      uHydroTex: { value: hydroTex },
      uStaticTex: { value: staticTex },
      uTime: { value: 0 },
      uShowIsochrones: { value: showArrivalIsochrones ? 1.0 : 0.0 },
      uCvdSafe: { value: cvdSafeMode ? 1.0 : 0.0 },
      uDepthRange: { value: new THREE.Vector2(depthFilterRangeM[0], depthFilterRangeM[1]) }
    }),
    [hydroTex, staticTex]
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    matRef.current.uniforms.uShowIsochrones.value = showArrivalIsochrones ? 1.0 : 0.0;
    matRef.current.uniforms.uCvdSafe.value = cvdSafeMode ? 1.0 : 0.0;
    matRef.current.uniforms.uDepthRange.value.set(depthFilterRangeM[0], depthFilterRangeM[1]);
  });

  if (!visible) return null;

  return (
    <group>
      <mesh geometry={geometry} renderOrder={2}>
        <shaderMaterial
          ref={matRef}
          vertexShader={WATER_VERTEX_SHADER}
          fragmentShader={WATER_FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {showVelocityArrows && (
        <instancedMesh ref={arrowsRef} args={[arrowGeom, undefined, 600]} renderOrder={3}>
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.75} />
        </instancedMesh>
      )}
    </group>
  );
};
