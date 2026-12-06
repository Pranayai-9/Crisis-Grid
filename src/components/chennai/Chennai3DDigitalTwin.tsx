import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Camera,
  Contrast,
  Layers,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import {
  CHENNAI_15_GCC_ZONES,
  CHENNAI_CORRIDORS_3D,
  CHENNAI_RESERVOIRS_3D,
  ChennaiGccZone3D,
  projectLatLonTo3D,
} from '../../data/chennai15Zones';
import {
  ChennaiDepot,
  ChennaiDispatchResponse,
  ChennaiFacility,
  ChennaiMapLayersResponse,
  ChennaiRiskResponse,
} from '../../services/chennaiApi';

interface Chennai3DDigitalTwinProps {
  riskData: ChennaiRiskResponse | null;
  dispatchData: ChennaiDispatchResponse | null;
  mapLayers: ChennaiMapLayersResponse | null;
  facilities: ChennaiFacility[];
  depots: ChennaiDepot[];
  unavailableDepots: string[];
}

type ChennaiCameraPresetId = 'CITY' | 'PILOT' | 'CENTRAL' | 'NORTH' | 'SOUTH';

const CHENNAI_CAMERA_PRESETS: Array<{
  id: ChennaiCameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}> = [
  { id: 'CITY', label: '15-Zone City', position: [58, 72, 68], target: [-2, 0, 4] },
  { id: 'PILOT', label: 'Adyar–Velachery', position: [34, 34, 48], target: [4, 0, 22] },
  { id: 'CENTRAL', label: 'Cooum / Anna Salai', position: [32, 32, 24], target: [2, 0, 2] },
  { id: 'NORTH', label: 'North / Reservoirs', position: [36, 42, -14], target: [-10, 0, -38] },
  { id: 'SOUTH', label: 'OMR / Pallikaranai', position: [36, 36, 66], target: [2, 0, 44] },
];

interface Inspected3DAsset {
  kind: string;
  title: string;
  subtitle: string;
  details: Array<{ label: string; value: string }>;
}

const CameraRig: React.FC<{
  presetId: ChennaiCameraPresetId;
}> = ({ presetId }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isAnimating = useRef(false);
  const targetPos = useRef(new THREE.Vector3(58, 72, 68));
  const targetLook = useRef(new THREE.Vector3(-2, 0, 4));

  useEffect(() => {
    const p = CHENNAI_CAMERA_PRESETS.find((x) => x.id === presetId) ?? CHENNAI_CAMERA_PRESETS[0];
    targetPos.current.set(...p.position);
    targetLook.current.set(...p.target);
    isAnimating.current = true;
  }, [presetId]);

  useFrame((_, delta) => {
    if (!isAnimating.current || !controlsRef.current) return;
    const step = Math.min(1, delta * 4.2);
    camera.position.lerp(targetPos.current, step);
    controlsRef.current.target.lerp(targetLook.current, step);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(targetPos.current) < 0.3 &&
      controlsRef.current.target.distanceTo(targetLook.current) < 0.3
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={18}
      maxDistance={155}
      maxPolarAngle={Math.PI / 2.15}
    />
  );
};

/** Procedural flat-coastal Chennai terrain + Bay of Bengal ocean shelf */
const ChennaiTerrainAndOcean: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(140, 150, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Gentle coastal slope from west (+1.2m) down toward Bay of Bengal (east > +26)
      let y = Math.max(-0.4, (18 - x) * 0.025);
      // Slight depression along Adyar (z~12), Cooum (z~-3), Pallikaranai (x~-8, z~39)
      const marshDist = Math.hypot(x + 8, z - 39);
      if (marshDist < 12) y -= (12 - marshDist) * 0.04;
      if (x > 24) y = -0.35; // Bay of Bengal seabed
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <group>
      {/* Coastal Plain Terrain */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          color={isDark ? '#0D141F' : '#E2E8F0'}
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {/* Bay of Bengal Water Plane (East Coast) */}
      <mesh position={[44, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[52, 160]} />
        <meshStandardMaterial
          color={isDark ? '#082F49' : '#0284C7'}
          transparent
          opacity={0.86}
          roughness={0.2}
          metalness={0.35}
        />
      </mesh>
    </group>
  );
};

/** Extruded 3D GCC Zone Plate (Zones I–XV) */
const ZoneExtrusion: React.FC<{
  zone: ChennaiGccZone3D;
  riskScore?: number;
  floodDepthCm?: number;
  showLabels: boolean;
  onSelect: (z: ChennaiGccZone3D) => void;
}> = ({ zone, riskScore, floodDepthCm, showLabels, onSelect }) => {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    zone.polygon.forEach(([x, z], idx) => {
      // Shape is in XY before rotateX(PI/2) -> (x, -z) maps to (x, z)
      if (idx === 0) s.moveTo(x, -z);
      else s.lineTo(x, -z);
    });
    s.closePath();
    return s;
  }, [zone.polygon]);

  const extrudeHeight = riskScore ? 0.35 + (riskScore / 100) * 0.65 : 0.35;

  const borderPts = useMemo(() => {
    const pts: Array<[number, number, number]> = zone.polygon.map(([x, z]) => [
      x,
      extrudeHeight + 0.08,
      z,
    ]);
    pts.push(pts[0]);
    return pts;
  }, [zone.polygon, extrudeHeight]);

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.05, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(zone);
        }}
      >
        <extrudeGeometry args={[shape, { depth: extrudeHeight, bevelEnabled: false }]} />
        <meshStandardMaterial
          color={zone.color}
          transparent
          opacity={zone.pilotZoneId ? 0.42 : 0.25}
          roughness={0.7}
        />
      </mesh>

      <Line
        points={borderPts}
        color={zone.pilotZoneId ? '#F8FAFC' : zone.color}
        lineWidth={zone.pilotZoneId ? 1.8 : 1.1}
        transparent
        opacity={0.85}
      />

      {/* Blue-Ramp 3D Flood Inundation Volume for active Pilot Zones */}
      {floodDepthCm !== undefined && floodDepthCm > 25 && (
        <mesh position={[zone.center[0], extrudeHeight + 0.14, zone.center[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[Math.min(11, 4.5 + floodDepthCm * 0.04), 28]} />
          <meshStandardMaterial
            color={floodDepthCm >= 100 ? '#1E3A8A' : floodDepthCm >= 50 ? '#2563EB' : '#38BDF8'}
            transparent
            opacity={0.62}
            roughness={0.15}
            metalness={0.25}
          />
        </mesh>
      )}

      {showLabels && (
        <Html position={[zone.center[0], extrudeHeight + 1.4, zone.center[1]]} center distanceFactor={68}>
          <button
            type="button"
            onClick={() => onSelect(zone)}
            className="px-1.5 py-0.5 rounded bg-[#070B12]/85 border border-white/20 text-[9px] font-mono text-white whitespace-nowrap shadow cursor-pointer hover:border-sky-400"
          >
            <span className="font-bold text-amber-300">{zone.roman}</span> {zone.name}
            {riskScore !== undefined ? ` · ${riskScore.toFixed(0)}` : ''}
          </button>
        </Html>
      )}
    </group>
  );
};

/** Procedural 3D Urban Building Clusters across the 15 GCC Zones */
const UrbanBuildingsCluster: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const buildings = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
    CHENNAI_15_GCC_ZONES.forEach((z, zi) => {
      const count = z.buildingDensity * 14;
      for (let i = 0; i < count; i++) {
        // Deterministic pseudo-random offset around zone center
        const angle = ((zi * 37 + i * 73) % 360) * (Math.PI / 180);
        const dist = 1.5 + ((zi * 19 + i * 29) % 75) * 0.09;
        const bx = z.center[0] + Math.cos(angle) * dist;
        const bz = z.center[1] + Math.sin(angle) * dist;
        const h = 0.7 + ((zi + i * 3) % 7) * (z.roman === 'IX' || z.roman === 'XIII' || z.roman === 'XIV' ? 0.55 : 0.32);
        const w = 0.65 + ((i * 5) % 4) * 0.18;
        list.push({ pos: [bx, h / 2 + 0.35, bz], scale: [w, h, w] });
      }
    });
    return list;
  }, []);

  return (
    <group>
      {buildings.map((b, idx) => (
        <mesh key={idx} position={b.pos} castShadow>
          <boxGeometry args={b.scale} />
          <meshStandardMaterial
            color={isDark ? '#334155' : '#94A3B8'}
            roughness={0.8}
            metalness={0.15}
          />
        </mesh>
      ))}
    </group>
  );
};

export const Chennai3DDigitalTwin: React.FC<Chennai3DDigitalTwinProps> = ({
  riskData,
  dispatchData,
  facilities,
  depots,
  unavailableDepots,
}) => {
  const [preset, setPreset] = useState<ChennaiCameraPresetId>('CITY');
  const [isDark, setIsDark] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showBuildings, setShowBuildings] = useState<boolean>(true);
  const [showWaterways, setShowWaterways] = useState<boolean>(true);
  const [showRoads, setShowRoads] = useState<boolean>(true);
  const [showDispatchArcs, setShowDispatchArcs] = useState<boolean>(true);
  const [inspected, setInspected] = useState<Inspected3DAsset | null>(null);

  const riskByZone = useMemo(() => {
    const map: Record<string, { score: number; depth: number; rank: number; cls: string }> = {};
    (riskData?.zones || []).forEach((z) => {
      map[z.zone_id] = {
        score: z.current_risk_score,
        depth: z.flood_depth_cm,
        rank: z.priority_rank,
        cls: z.risk_classification,
      };
    });
    return map;
  }, [riskData]);

  const waterwayColor = useMemo(() => {
    const stage = riskData?.adyar_river_stage_pct ?? 70;
    if (stage >= 90) return '#EF4444';
    if (stage >= 72) return '#F59E0B';
    return '#22D3EE';
  }, [riskData]);

  const nodeLookup3D = useMemo(() => {
    const m: Record<string, [number, number]> = {};
    (dispatchData?.nodes || []).forEach((n) => {
      m[n.node_id] = projectLatLonTo3D(n.lat, n.lon);
    });
    return m;
  }, [dispatchData]);

  return (
    <div
      className={`relative rounded-xl border overflow-hidden flex flex-col ${
        isFullscreen ? 'fixed inset-3 z-50' : 'h-[620px]'
      } ${isDark ? 'bg-[#060A10] border-[#223044]' : 'bg-slate-100 border-slate-300'}`}
    >
      {/* Top 3D Control Toolbar */}
      <div className="z-10 px-3 py-2 bg-[#0B121D]/95 border-b border-[#223044] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px] font-bold">
            CHENNAI 3D GIS TWIN (15 GCC ZONES)
          </span>
          {CHENNAI_CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-2 py-1 rounded text-[11px] font-mono border flex items-center gap-1 cursor-pointer ${
                preset === p.id
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/50'
                  : 'bg-[#0D1624] text-[#94A3B8] border-[#243245] hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" />
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['Buildings', showBuildings, () => setShowBuildings((v) => !v)],
              ['Waterways', showWaterways, () => setShowWaterways((v) => !v)],
              ['Roads', showRoads, () => setShowRoads((v) => !v)],
              ['Dispatch Arcs', showDispatchArcs, () => setShowDispatchArcs((v) => !v)],
              ['Labels', showLabels, () => setShowLabels((v) => !v)],
            ] as Array<[string, boolean, () => void]>
          ).map(([lbl, active, toggle]) => (
            <button
              key={lbl}
              type="button"
              onClick={toggle}
              className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                active
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#0D1624] text-[#64748B] border-[#243245]'
              }`}
            >
              <Layers className="w-2.5 h-2.5 inline mr-1" />
              {lbl}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="px-2 py-1 rounded text-[10px] font-mono border bg-[#0D1624] text-amber-300 border-[#243245] cursor-pointer flex items-center gap-1"
          >
            <Contrast className="w-3 h-3" />
            {isDark ? 'Light' : 'Dark'}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="p-1.5 rounded border bg-[#0D1624] text-[#A3B2C5] border-[#243245] hover:text-white cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D Twin'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 3D R3F Canvas */}
      <div className="flex-1 relative">
        <Canvas
          shadows
          camera={{ position: [58, 72, 68], fov: 44, near: 0.5, far: 400 }}
        >
          <color attach="background" args={[isDark ? '#05080E' : '#DCE7F3']} />
          <fog attach="fog" args={[isDark ? '#05080E' : '#DCE7F3', 95, 220]} />

          <ambientLight intensity={isDark ? 0.65 : 0.85} />
          <directionalLight position={[40, 80, 30]} intensity={1.15} castShadow />
          <pointLight position={[0, 30, 15]} intensity={0.45} color="#38BDF8" />

          <CameraRig presetId={preset} />
          <ChennaiTerrainAndOcean isDark={isDark} />

          {/* 15 Extruded GCC Zones */}
          {CHENNAI_15_GCC_ZONES.map((z) => {
            const pInfo = z.pilotZoneId ? riskByZone[z.pilotZoneId] : undefined;
            return (
              <ZoneExtrusion
                key={z.roman}
                zone={z}
                riskScore={pInfo?.score}
                floodDepthCm={pInfo?.depth}
                showLabels={showLabels}
                onSelect={(zoneObj) =>
                  setInspected({
                    kind: `GCC ZONE ${zoneObj.roman}`,
                    title: zoneObj.name,
                    subtitle: `Wards ${zoneObj.wards} ${zoneObj.pilotZoneId ? `· Pilot ${zoneObj.pilotZoneId}` : ''}`,
                    details: [
                      { label: 'Ward Range', value: zoneObj.wards },
                      { label: 'Priority Score', value: pInfo ? `${pInfo.score.toFixed(1)} (#${pInfo.rank})` : 'City Baseline' },
                      { label: 'Flood Depth', value: pInfo ? `${pInfo.depth} cm` : 'N/A (Outside Pilot)' },
                    ],
                  })
                }
              />
            );
          })}

          {/* 4 Upstream Reservoirs + Pallikaranai Marsh */}
          {CHENNAI_RESERVOIRS_3D.map((res) => (
            <group key={res.id} position={[res.pos[0], 0.35, res.pos[1]]}>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                scale={[res.radius[0], res.radius[1], 1]}
                onClick={() =>
                  setInspected({
                    kind: res.capacityMcft > 0 ? 'RESERVOIR' : 'WETLAND',
                    title: res.name,
                    subtitle: res.capacityMcft > 0 ? `Capacity: ${res.capacityMcft} Mcft` : 'Southern Floodplain Basin',
                    details: [
                      { label: 'Coordinates', value: `${res.lat}°N, ${res.lon}°E` },
                      { label: 'Source', value: 'CMWSSB / GCC' },
                    ],
                  })
                }
              >
                <circleGeometry args={[1, 24]} />
                <meshStandardMaterial
                  color={res.capacityMcft > 0 ? '#0284C7' : '#0369A1'}
                  transparent
                  opacity={0.82}
                  roughness={0.2}
                />
              </mesh>
              {showLabels && (
                <Html position={[0, 1.4, 0]} center distanceFactor={85}>
                  <div className="px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/50 text-[9px] font-mono text-sky-200 whitespace-nowrap">
                    {res.name}
                  </div>
                </Html>
              )}
            </group>
          ))}

          {/* 3 Rivers + Buckingham Canal + Major Arterial Corridors */}
          {showWaterways &&
            CHENNAI_CORRIDORS_3D.filter((c) => c.kind === 'RIVER' || c.kind === 'CANAL').map((c) => (
              <Line
                key={c.id}
                points={c.points.map(([x, z]) => [x, 0.55, z])}
                color={c.kind === 'CANAL' ? '#06B6D4' : waterwayColor}
                lineWidth={c.kind === 'CANAL' ? 2.2 : 3.8}
                dashed={c.kind === 'CANAL'}
                dashScale={2}
              />
            ))}

          {showRoads &&
            CHENNAI_CORRIDORS_3D.filter((c) => c.kind === 'ARTERIAL').map((c) => (
              <Line
                key={c.id}
                points={c.points.map(([x, z]) => [x, 0.65, z])}
                color="#F59E0B"
                lineWidth={2.4}
              />
            ))}

          {/* Live Pilot Road & Bridge Network */}
          {showRoads &&
            (dispatchData?.road_edges || []).map((edge) => {
              const p1 = nodeLookup3D[edge.start_node];
              const p2 = nodeLookup3D[edge.end_node];
              if (!p1 || !p2) return null;
              const col =
                edge.accessibility_status === 'INACCESSIBLE'
                  ? '#EF4444'
                  : edge.accessibility_status === 'CAUTION'
                  ? '#F59E0B'
                  : '#94A3B8';
              return (
                <Line
                  key={edge.road_id}
                  points={[
                    [p1[0], 0.85, p1[1]],
                    [p2[0], 0.85, p2[1]],
                  ]}
                  color={col}
                  lineWidth={edge.accessibility_status === 'INACCESSIBLE' ? 3.2 : 2}
                  dashed={edge.accessibility_status === 'INACCESSIBLE'}
                />
              );
            })}

          {/* 3D Animated/Elevated MILP Dispatch Arcs */}
          {showDispatchArcs &&
            (dispatchData?.routes || [])
              .filter((r) => r.accessible && r.node_path.length >= 2)
              .slice(0, 10)
              .map((rt) => {
                const pts: Array<[number, number, number]> = [];
                rt.node_path.forEach((nid, idx) => {
                  const p = nodeLookup3D[nid];
                  if (p) {
                    const arcY = 1.1 + Math.sin((idx / Math.max(1, rt.node_path.length - 1)) * Math.PI) * 3.5;
                    pts.push([p[0], arcY, p[1]]);
                  }
                });
                if (pts.length < 2) return null;
                return (
                  <Line
                    key={`${rt.depot_id}-${rt.zone_id}`}
                    points={pts}
                    color={rt.rerouted ? '#A855F7' : '#22D3EE'}
                    lineWidth={rt.rerouted ? 3 : 2.2}
                    dashed={rt.rerouted}
                  />
                );
              })}

          {/* Urban Buildings */}
          {showBuildings && <UrbanBuildingsCluster isDark={isDark} />}

          {/* Critical Facilities (Hospitals, Fire Stations, Shelters) & Staging Depots */}
          {facilities.map((f) => {
            const [fx, fz] = projectLatLonTo3D(f.lat, f.lon);
            const isHosp = f.facility_type === 'HOSPITAL' || f.facility_type === 'HEALTH_CENTRE';
            const isFire = f.facility_type === 'FIRE_STATION';
            return (
              <mesh
                key={f.facility_id}
                position={[fx, 1.4, fz]}
                onClick={() =>
                  setInspected({
                    kind: f.facility_type,
                    title: f.name,
                    subtitle: `${f.ownership} · ${f.zone_id}`,
                    details: [
                      { label: 'State Type', value: f.operational_state_type },
                      { label: 'Source', value: f.source },
                    ],
                  })
                }
              >
                {isHosp ? (
                  <boxGeometry args={[1.1, 2.2, 1.1]} />
                ) : isFire ? (
                  <coneGeometry args={[0.85, 2.0, 4]} />
                ) : (
                  <sphereGeometry args={[0.8, 16, 16]} />
                )}
                <meshStandardMaterial
                  color={isHosp ? '#38BDF8' : isFire ? '#F97316' : '#10B981'}
                  emissive={isHosp ? '#0284C7' : isFire ? '#EA580C' : '#059669'}
                  emissiveIntensity={0.4}
                />
              </mesh>
            );
          })}

          {depots.map((d) => {
            const [dx, dz] = projectLatLonTo3D(d.lat, d.lon);
            const off = unavailableDepots.includes(d.depot_id);
            return (
              <mesh
                key={d.depot_id}
                position={[dx, 1.6, dz]}
                onClick={() =>
                  setInspected({
                    kind: 'STAGING DEPOT',
                    title: d.name,
                    subtitle: `${d.depot_id} · ${off ? 'OFFLINE' : 'ACTIVE'}`,
                    details: [
                      { label: 'Inventory', value: d.inventory_status },
                      { label: 'Rescue Boats', value: `${d.stock.rescue_boats ?? 0}` },
                    ],
                  })
                }
              >
                <boxGeometry args={[1.5, 1.8, 1.5]} />
                <meshStandardMaterial
                  color={off ? '#64748B' : '#A855F7'}
                  emissive={off ? '#000000' : '#7E22CE'}
                  emissiveIntensity={0.45}
                />
              </mesh>
            );
          })}
        </Canvas>

        {/* Bottom-Left Legend Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 bg-[#080D14]/90 border border-[#223044] rounded-lg px-3 py-2 text-[10px] font-mono text-[#CBD5E1] space-y-1">
          <div className="text-sky-300 font-bold">CHENNAI 3D GIS LEGEND</div>
          <div className="flex items-center gap-3 flex-wrap">
            <span><span className="text-cyan-400">━━</span> Rivers / Approved Route</span>
            <span><span className="text-purple-400">┄┄</span> Rerouted Detour</span>
            <span><span className="text-amber-400">━━</span> Major Arterials</span>
            <span><span className="text-rose-400">┄┄</span> Blocked Corridor</span>
            <span><span className="text-blue-400">●</span> Blue-Ramp Inundation</span>
          </div>
        </div>

        {/* Top-Right 3D Asset Inspector Overlay */}
        {inspected && (
          <div className="absolute top-3 right-3 w-64 bg-[#0B121D]/95 border border-sky-500/40 rounded-xl p-3 text-xs text-white shadow-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                {inspected.kind}
              </span>
              <button
                type="button"
                onClick={() => setInspected(null)}
                className="text-[#8FA2B8] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <div className="font-semibold">{inspected.title}</div>
              <div className="text-[10px] text-[#8FA2B8]">{inspected.subtitle}</div>
            </div>
            <div className="space-y-1">
              {inspected.details.map((d) => (
                <div key={d.label} className="flex justify-between text-[10px] bg-[#070B12] px-2 py-1 rounded">
                  <span className="text-[#8FA2B8]">{d.label}</span>
                  <span className="font-mono font-semibold">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
