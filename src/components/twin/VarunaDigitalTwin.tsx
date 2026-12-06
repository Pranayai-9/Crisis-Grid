import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Layers,
  Camera,
  Maximize2,
  Minimize2,
  X,
  Route,
  MapPin,
  AlertOctagon,
  Eye,
  GitBranch,
  Waves,
  Navigation,
  Contrast
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { formatSimTime, TWIN_SCENARIOS } from '../../simulation/stepSimulation';
import settlementsData from '../../data/varuna_settlements.json';
import { DistrictScene } from '../../digital-twin/scene/DistrictScene';
import { ZoomLodLevel } from '../../digital-twin/scene/DetailedRoadLayer';
import { DeclutteredLabelOverlay, ProjectedLabel } from '../../digital-twin/scene/LabelManager';
import { Minimap2D } from '../../digital-twin/scene/Minimap2D';
import { computeHydroField, sampleHydroAt } from '../../spatial/hydroGrid';
import { getElevation } from '../../spatial/elevation';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import {
  INFRA_ROAD_EDGES,
  INFRA_ROAD_NODES,
  LiveEdgeState,
  analyzeSettlementNetwork,
  computeLiveEmergencyRoutes
} from '../../digital-twin/network/routingEngine';
import {
  SimulationControlsPanel,
  SimulationPlaybackBar
} from '../../digital-twin/controls/SimulationControls';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  InspectedEntity,
  TwinLayerVisibility
} from './twinTypes';

const CameraRig: React.FC<{
  activePreset: CameraPresetId;
  focusTarget: { position: [number, number, number]; target: [number, number, number] } | null;
  onLodChange: (lod: ZoomLodLevel) => void;
}> = ({ activePreset, focusTarget, onLodChange }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isAnimating = useRef(false);
  const lastLod = useRef<ZoomLodLevel>('DISTRICT');
  const targetPos = useRef(new THREE.Vector3(0, 62, 74));
  const targetLook = useRef(new THREE.Vector3(0, 2, 2));

  useEffect(() => {
    if (focusTarget) {
      targetPos.current.set(...focusTarget.position);
      targetLook.current.set(...focusTarget.target);
      isAnimating.current = true;
      return;
    }
    const preset = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
    targetPos.current.set(...preset.position);
    targetLook.current.set(...preset.target);
    isAnimating.current = true;
  }, [activePreset, focusTarget]);

  useFrame((_, delta) => {
    if (controlsRef.current) {
      const dist = camera.position.distanceTo(controlsRef.current.target);
      const nextLod: ZoomLodLevel =
        dist > 68 ? 'DISTRICT' : dist > 38 ? 'REGIONAL' : dist > 22 ? 'URBAN' : 'STREET';
      if (nextLod !== lastLod.current) {
        lastLod.current = nextLod;
        onLodChange(nextLod);
      }
    }

    if (!isAnimating.current || !controlsRef.current) return;
    const step = Math.min(1, delta * 4.5);
    camera.position.lerp(targetPos.current, step);
    controlsRef.current.target.lerp(targetLook.current, step);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(targetPos.current) < 0.25 &&
      controlsRef.current.target.distanceTo(targetLook.current) < 0.25
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.05}
      minDistance={10}
      maxDistance={135}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
};

export const VarunaDigitalTwin: React.FC = () => {
  const {
    zones,
    selectedZone,
    selectedZoneId,
    selectZone,
    resources,
    nh27Blocked,
    hydrologicalTelemetry,
    twinSimState,
    updateRoadStatus,
    setActiveTab
  } = useSimulation();

  const [layers, setLayers] = useState<TwinLayerVisibility>({
    terrain: true,
    water: true,
    zones: true,
    flood: true,
    primaryRoads: true,
    secondaryRoads: true,
    localRoads: true,
    intersections: true,
    roadAccessibility: true,
    routes: true,
    drainage: true,
    settlements: true,
    infrastructure: true,
    incidents: true,
    alarms: true,
    labels: true
  });

  const [zoomLod, setZoomLod] = useState<ZoomLodLevel>('DISTRICT');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [selectedSettlementId, setSelectedSettlementId] = useState<string>('');
  const [focusTarget, setFocusTarget] = useState<{
    position: [number, number, number];
    target: [number, number, number];
  } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [inspected, setInspected] = useState<InspectedEntity | null>(null);
  const [manualRoadOverrides, setManualRoadOverrides] = useState<
    Record<string, 'OPEN' | 'AT_RISK' | 'BLOCKED'>
  >({});
  const [manualFailedBridges, setManualFailedBridges] = useState<Set<string>>(() => new Set());

  // Advanced 4D GIS & Hydrodynamic State
  const [xrayDrainageMode, setXrayDrainageMode] = useState(false);
  const [showCascadeArcs, setShowCascadeArcs] = useState(false);
  const [showArrivalIsochrones, setShowArrivalIsochrones] = useState(false);
  const [showVelocityArrows, setShowVelocityArrows] = useState(true);
  const [cvdSafeMode, setCvdSafeMode] = useState(false);
  const [coastalTideSurgeM, setCoastalTideSurgeM] = useState(0.6);
  const [depthFilterMinM, setDepthFilterMinM] = useState(0.0);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number; z: number } | null>(null);
  const [cameraTarget, setCameraTarget] = useState<{ x: number; z: number }>({ x: 0, z: 2 });
  const [hydroField, setHydroField] = useState<Float32Array | null>(() =>
    computeHydroField({
      damReleaseCusecs: 38000,
      damGatesOpen: 2,
      reservoirStoragePct: 91,
      rainfallMmHr: 65,
      coastalTideSurgeM: 0.6,
      drainageEffectiveness: 60,
      floodStageOffsetY: 0.4,
      forecastStepMin: 45
    })
  );
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  const handleProjectedLabels = useCallback((items: ProjectedLabel[]) => {
    setProjectedLabels(items);
  }, []);

  const toggleLayer = (key: keyof TwinLayerVisibility) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  const toggleBridgeFailure = (bridgeId: 'B1' | 'B2' | 'B3') => {
    setManualFailedBridges((prev) => {
      const next = new Set(prev);
      const willFail = !next.has(bridgeId);
      if (willFail) next.add(bridgeId);
      else next.delete(bridgeId);
      if (bridgeId === 'B2') {
        updateRoadStatus('road-b2-approach', willFail ? 'BLOCKED' : 'CLEAR', willFail ? 85 : 0);
      }
      return next;
    });
  };

  const handleZoomToSettlement = (settlementId: string) => {
    setSelectedSettlementId(settlementId);
    if (!settlementId) {
      setFocusTarget(null);
      return;
    }
    const s = settlementsData.settlements.find((st) => st.id === settlementId);
    if (!s) return;
    setFocusTarget({
      position: [s.position[0] - 8, s.position[1] + 16, s.position[2] + 18],
      target: [s.position[0], s.position[1], s.position[2]]
    });
  };

  // Single reactive state variable driving river/floodplain water level in 3D
  const floodStageOffsetY = Math.max(0, (twinSimState.riverLevel - 1.8) * 0.3);
  const damReleaseCusecs = Math.round((twinSimState.damRelease / 100) * 85000);
  const activeScenario =
    TWIN_SCENARIOS.find((s) => s.id === twinSimState.scenarioId) ?? TWIN_SCENARIOS[0];

  // Off-thread Web Worker hydrodynamic simulation
  useEffect(() => {
    try {
      const w = new Worker(new URL('../../workers/hydroSim.worker.ts', import.meta.url), {
        type: 'module'
      });
      w.onmessage = (e: MessageEvent<{ type: string; field: Float32Array }>) => {
        if (e.data?.type === 'HYDRO_FRAME' && e.data.field) {
          setHydroField(e.data.field);
        }
      };
      workerRef.current = w;
      return () => {
        w.terminate();
        workerRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    const params = {
      damReleaseCusecs,
      damGatesOpen: hydrologicalTelemetry.damGatesOpen,
      reservoirStoragePct: twinSimState.reservoirLevel,
      rainfallMmHr: twinSimState.rainfallIntensity,
      coastalTideSurgeM,
      drainageEffectiveness: twinSimState.drainageEffectiveness,
      floodStageOffsetY,
      forecastStepMin: Math.round((twinSimState.simulationTime ?? 0) * 60)
    };
    if (workerRef.current) {
      requestIdRef.current += 1;
      workerRef.current.postMessage({ type: 'STEP', params, requestId: requestIdRef.current });
    } else {
      setHydroField(computeHydroField(params));
    }
  }, [
    damReleaseCusecs,
    hydrologicalTelemetry.damGatesOpen,
    twinSimState.reservoirLevel,
    twinSimState.rainfallIntensity,
    coastalTideSurgeM,
    twinSimState.drainageEffectiveness,
    floodStageOffsetY,
    twinSimState.simulationTime
  ]);

  // Hover probe readout
  const hoverProbe = useMemo(() => {
    if (!hoverPoint) return null;
    const elevM = Math.round(getElevation(hoverPoint.x, hoverPoint.z) * WORLD_CONFIG.METERS_PER_Y_UNIT);
    const hydro = sampleHydroAt(hydroField, hoverPoint.x, hoverPoint.z);
    const rfil =
      hydro.depthM >= 0.50 ? 'RFIL 4 (BLOCKED)' : hydro.depthM >= 0.30 ? 'RFIL 3 (CAUTION)' : hydro.depthM >= 0.15 ? 'RFIL 2 (SLOW)' : 'RFIL 1 (OPEN)';
    return { elevM, depthM: hydro.depthM, speedMs: hydro.speedMs, rfil };
  }, [hoverPoint, hydroField]);

  const zoneResources = resources.filter(
    (r) => r.assignedZoneId === selectedZone.id || r.currentZoneId === selectedZone.id
  );

  // Live Road Graph Edge States, Failed Bridges, Dijkstra Routes & Selected Village Network
  const { edgeStates, failedBridges, liveRoutes, villageReport } = useMemo(() => {
    const nodeMap = new Map(INFRA_ROAD_NODES.map((n) => [n.id, n]));
    const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);
    const failed = new Set<string>(manualFailedBridges);
    if (twinSimState.riverLevel >= 5.5) failed.add('B3');

    const map = new Map<string, LiveEdgeState>();
    for (const edge of INFRA_ROAD_EDGES) {
      const a = nodeMap.get(edge.startNodeId);
      const b = nodeMap.get(edge.endNodeId);
      const minY = Math.min(a?.position.y ?? 2, b?.position.y ?? 2);
      const isSouthFloodplain = Math.max(a?.position.z ?? 0, b?.position.z ?? 0) > 15;
      const floodDepth = Math.max(0, Number((floodplainWaterY - minY).toFixed(2)));

      let status: LiveEdgeState['status'] = 'OPEN';
      if (edge.bridgeId && failed.has(edge.bridgeId)) {
        status = 'BLOCKED';
      } else if (nh27Blocked && edge.roadClass === 'STATE_HIGHWAY') {
        status = 'BLOCKED';
      } else if (isSouthFloodplain && floodDepth > 0.35) {
        status = 'BLOCKED';
      } else if (isSouthFloodplain && floodDepth > 0.05) {
        status = 'AT_RISK';
      }

      const override = manualRoadOverrides[edge.id];
      if (override) status = override;

      map.set(edge.id, { status, floodDepth });
    }

    const baseRoutes = computeLiveEmergencyRoutes(map, failed);
    let report = null;
    if (selectedSettlementId) {
      const s = settlementsData.settlements.find((st) => st.id === selectedSettlementId);
      if (s) {
        report = analyzeSettlementNetwork(s.id, s.name, s.nearestRoadNodeId, map, failed);
      }
    }

    const combinedRoutes = report
      ? [
          ...(report.nearestHospital ? [report.nearestHospital] : []),
          ...(report.nearestShelter ? [report.nearestShelter] : []),
          ...(report.nearestWarehouse ? [report.nearestWarehouse] : [])
        ]
      : baseRoutes;

    return { edgeStates: map, failedBridges: failed, liveRoutes: combinedRoutes, villageReport: report };
  }, [floodStageOffsetY, manualFailedBridges, twinSimState.riverLevel, nh27Blocked, manualRoadOverrides, selectedSettlementId]);

  return (
    <div
      className={`flex flex-col rounded-xl border border-[#2A2F3A] bg-[#0B0D10] overflow-hidden ${
        fullscreen ? 'fixed inset-2 z-50 shadow-2xl' : 'h-full min-h-[600px]'
      }`}
    >
      {/* Top Command-Centre Header */}
      <div className="px-3 py-2 bg-[#121419] border-b border-[#2A2F3A] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="font-bold tracking-wider text-zinc-100">
            CRISISGRID | VARUNA DIGITAL TWIN
          </span>
          <span className="text-zinc-600">|</span>
          <span className="text-amber-300 font-semibold">{activeScenario.name}</span>
          <span className="text-zinc-600">|</span>
          <span className="text-orange-300 font-bold">
            {formatSimTime(twinSimState.simulationTime)}
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
              twinSimState.isRunning
                ? 'bg-emerald-950/90 border-emerald-500 text-emerald-300'
                : 'bg-zinc-800 border-zinc-600 text-zinc-300'
            }`}
          >
            {twinSimState.isRunning ? `LIVE · ${twinSimState.speed}x` : 'PAUSED'}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#171A21] border border-[#2A2F3A] text-[10px] text-zinc-300">
            LOD: {zoomLod}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Camera Presets + Village Zoom */}
          <div className="flex items-center gap-1 bg-[#171A21] border border-[#2A2F3A] rounded-lg p-0.5">
            <Camera className="w-3.5 h-3.5 text-amber-400 ml-1.5 mr-0.5" />
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setFocusTarget(null);
                  setCameraPreset(p.id);
                }}
                className={`px-2 py-1 rounded text-[10px] font-mono transition cursor-pointer ${
                  !focusTarget && cameraPreset === p.id
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#171A21] border border-[#2A2F3A] rounded-lg px-1.5 py-0.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <select
              aria-label="Zoom to Village"
              value={selectedSettlementId}
              onChange={(e) => handleZoomToSettlement(e.target.value)}
              className="bg-transparent text-[10px] font-mono text-zinc-200 cursor-pointer focus:outline-none"
            >
              <option value="" className="bg-[#121419]">
                Zoom to Village...
              </option>
              {settlementsData.settlements.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#121419]">
                  {s.name} ({s.zoneId})
                </option>
              ))}
            </select>
          </div>

          {/* Layer Toggle Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLayerMenu((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#171A21] border border-[#2A2F3A] text-[11px] font-mono text-zinc-200 hover:border-amber-500/60 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Layers</span>
            </button>
            {showLayerMenu && (
              <div className="absolute right-0 mt-1 w-56 max-h-80 overflow-y-auto rounded-lg bg-[#121419] border border-[#2A2F3A] shadow-xl p-2 z-30 space-y-1">
                {(
                  [
                    ['terrain', 'Terrain & Relief'],
                    ['water', 'River, Reservoir & Sea'],
                    ['flood', 'Simulated Flood Progression'],
                    ['zones', 'Zone Severity (Z1–Z5)'],
                    ['primaryRoads', 'NH-48 / SH-27 & Bridges'],
                    ['secondaryRoads', 'Arterial & Secondary Roads'],
                    ['localRoads', 'Local, Rural & Service'],
                    ['intersections', 'Road Intersections'],
                    ['roadAccessibility', 'Road Accessibility Colors'],
                    ['routes', 'Dijkstra Emergency Routes'],
                    ['drainage', 'Drainage & Pump Network'],
                    ['settlements', '358 Building Footprints'],
                    ['infrastructure', 'Hospitals, Shelters & Dam'],
                    ['incidents', 'Active Incidents'],
                    ['alarms', '3D Alarm Signs & Alerts'],
                    ['labels', 'Auto-LOD Map Labels']
                  ] as [keyof TwinLayerVisibility, string][]
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 px-2 py-1 rounded hover:bg-zinc-800/70 text-[11px] font-mono text-zinc-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={() => toggleLayer(key)}
                      className="accent-amber-400"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('zonal')}
            className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/60 text-[11px] font-mono text-amber-200 hover:bg-amber-500/25 cursor-pointer"
          >
            Zonal Maps &amp; Brief Box
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="p-1.5 rounded-lg bg-[#171A21] border border-[#2A2F3A] text-zinc-300 hover:text-white cursor-pointer"
            title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* FEMA 8-Lifelines Strip & 4D GIS Mode Controls */}
      <div className="px-3 py-1.5 bg-[#011926] border-b border-[#1e3a5f] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Safety', status: 'info', detail: 'EOC_1 Live' },
            { label: 'Water', status: damReleaseCusecs >= 35000 ? 'danger' : 'caution', detail: `${hydrologicalTelemetry.damGatesOpen}/6 Gates` },
            { label: 'Health', status: 'danger', detail: 'H1 Stressed' },
            { label: 'Transport', status: failedBridges.size > 0 || nh27Blocked ? 'danger' : 'caution', detail: `${failedBridges.size} Brdg Out` },
            { label: 'Shelter', status: 'safe', detail: 'S1-S7 Ready' },
            { label: 'Energy', status: twinSimState.drainageEffectiveness < 55 ? 'caution' : 'safe', detail: `${twinSimState.drainageEffectiveness}% Pump` },
            { label: 'Hazmat', status: 'caution', detail: 'Z3 Monitored' },
            { label: 'Comms', status: 'unknown', detail: 'No Field Feed' }
          ].map((lf) => {
            const pillCls =
              lf.status === 'danger'
                ? 'bg-[#cd0d0d]/25 border-[#cd0d0d] text-rose-200'
                : lf.status === 'caution'
                ? 'bg-[#f6b622]/15 border-[#f6b622]/70 text-amber-200'
                : lf.status === 'safe'
                ? 'bg-[#24a850]/15 border-[#24a850]/70 text-emerald-200'
                : lf.status === 'unknown'
                ? 'bg-slate-800/80 border-slate-500 text-slate-300'
                : 'bg-sky-950/70 border-sky-500/70 text-sky-200';
            return (
              <span
                key={lf.label}
                className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${pillCls}`}
                title={`FEMA Lifeline: ${lf.label} (${lf.detail})`}
              >
                <span className="font-bold">{lf.label}</span>
                <span className="opacity-80">· {lf.detail}</span>
              </span>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setXrayDrainageMode((v) => !v)}
            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
              xrayDrainageMode ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
            title="LoD4 Subsurface Drainage X-Ray"
          >
            <Eye className="w-3 h-3" /> X-Ray
          </button>
          <button
            type="button"
            onClick={() => setShowCascadeArcs((v) => !v)}
            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
              showCascadeArcs ? 'bg-rose-500/20 border-rose-400 text-rose-200' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
            title="Cascading Infrastructure Dependency Arcs"
          >
            <GitBranch className="w-3 h-3" /> Cascade
          </button>
          <button
            type="button"
            onClick={() => setShowArrivalIsochrones((v) => !v)}
            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
              showArrivalIsochrones ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
            title="Flood-Wave Arrival Isochrones (30m/1h/2h/4h)"
          >
            <Waves className="w-3 h-3" /> Isochrones
          </button>
          <button
            type="button"
            onClick={() => setShowVelocityArrows((v) => !v)}
            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
              showVelocityArrows ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
            title="Flow Velocity Vectors"
          >
            <Navigation className="w-3 h-3" /> Vectors
          </button>
          <button
            type="button"
            onClick={() => setCvdSafeMode((v) => !v)}
            className={`px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
              cvdSafeMode ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-[#04283d] border-[#1e3a5f] text-[#92e6e4]'
            }`}
            title="Color-Vision-Deficiency High-Contrast Mode"
          >
            <Contrast className="w-3 h-3" /> CVD
          </button>
          <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#04283d] border border-[#1e3a5f] text-[#e7eef4]">
            <span>Tide +{coastalTideSurgeM.toFixed(1)}m</span>
            <input
              type="range"
              min={0}
              max={3}
              step={0.2}
              value={coastalTideSurgeM}
              onChange={(e) => setCoastalTideSurgeM(Number(e.target.value))}
              className="w-14 accent-cyan-400 cursor-pointer"
            />
          </label>
          <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#04283d] border border-[#1e3a5f] text-[#e7eef4]">
            <span>Depth ≥{depthFilterMinM.toFixed(1)}m</span>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.15}
              value={depthFilterMinM}
              onChange={(e) => setDepthFilterMinM(Number(e.target.value))}
              className="w-14 accent-fuchsia-400 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Main 3-Column Command Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Column: Simulation Controls */}
        <div className="w-full lg:w-64 shrink-0 max-h-60 lg:max-h-none overflow-y-auto">
          <SimulationControlsPanel
            failedBridges={failedBridges}
            onToggleBridgeFailure={toggleBridgeFailure}
          />
        </div>

        {/* Center Column: 3D Varuna District */}
        <div className="relative flex-1 min-h-[340px] bg-[#04283d]">
          <Canvas
            shadows
            dpr={[1, 2]}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            camera={{ position: [0, 62, 74], fov: 45, near: 1.5, far: 450 }}
            onPointerMissed={() => setInspected(null)}
          >
            <color attach="background" args={['#04283d']} />
            <fog attach="fog" args={['#04283d', 120, 260]} />

            <ambientLight intensity={0.62} />
            <directionalLight
              position={[45, 75, 35]}
              intensity={1.35}
              castShadow
              shadow-mapSize-width={2048}
              shadow-mapSize-height={2048}
              shadow-camera-left={-65}
              shadow-camera-right={65}
              shadow-camera-top={55}
              shadow-camera-bottom={-55}
            />
            <hemisphereLight args={['#38BDF8', '#0F172A', 0.35]} />

            <CameraRig
              activePreset={cameraPreset}
              focusTarget={focusTarget}
              onLodChange={setZoomLod}
            />

            <DistrictScene
              layers={layers}
              zoomLod={zoomLod}
              floodStageOffsetY={floodStageOffsetY}
              reservoirStoragePercent={twinSimState.reservoirLevel}
              reservoirLevelM={hydrologicalTelemetry.reservoirLevelM}
              damReleaseCusecs={damReleaseCusecs}
              damGatesOpen={hydrologicalTelemetry.damGatesOpen}
              drainageEffectiveness={twinSimState.drainageEffectiveness}
              selectedZoneId={selectedZoneId}
              edgeStates={edgeStates}
              liveRoutes={liveRoutes}
              failedBridges={failedBridges}
              alarms={twinSimState.activeAlarms ?? []}
              nh27Blocked={nh27Blocked}
              hydroField={hydroField}
              xrayDrainageMode={xrayDrainageMode}
              showCascadeArcs={showCascadeArcs}
              showArrivalIsochrones={showArrivalIsochrones}
              showVelocityArrows={showVelocityArrows}
              cvdSafeMode={cvdSafeMode}
              depthFilterRangeM={[depthFilterMinM, 3.0]}
              useDeclutteredLabels
              onProjectedLabels={handleProjectedLabels}
              onHoverTerrain={setHoverPoint}
              onSelectZone={(legacyId, entity) => {
                selectZone(legacyId);
                setInspected(entity);
              }}
              onSelectEntity={setInspected}
            />
          </Canvas>

          {/* Zero-Collision Screen-Space Label Overlay */}
          <DeclutteredLabelOverlay
            visible={layers.labels}
            items={projectedLabels}
            zoomLod={zoomLod}
            onSelectLabel={(item) => {
              const targetY = item.worldPos[1];
              setCameraTarget({ x: item.worldPos[0], z: item.worldPos[2] });
              setFocusTarget({
                position: [item.worldPos[0] - 8, targetY + 18, item.worldPos[2] + 20],
                target: [item.worldPos[0], targetY, item.worldPos[2]]
              });
            }}
          />

          {/* Live Terrain / Water Telemetry Probe */}
          {hoverProbe && (
            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded bg-[#011926]/92 border border-[#1e3a5f] text-[10px] font-mono text-[#e7eef4] flex items-center gap-3 pointer-events-none z-20 shadow">
              <span>Elev: {hoverProbe.elevM}m</span>
              <span className={hoverProbe.depthM >= 0.3 ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
                Depth: {hoverProbe.depthM.toFixed(2)}m
              </span>
              <span>Vel: {hoverProbe.speedMs.toFixed(2)}m/s</span>
              <span className="text-amber-300">{hoverProbe.rfil}</span>
            </div>
          )}

          {/* Bottom-Right Synchronized 2D Tactical Minimap */}
          <div className="absolute bottom-3 right-3 z-20 hidden sm:block">
            <Minimap2D
              hydroField={hydroField}
              cameraTarget={cameraTarget}
              onTeleport={(wx, wz) => {
                const wy = getElevation(wx, wz);
                setCameraTarget({ x: wx, z: wz });
                setFocusTarget({
                  position: [wx - 10, wy + 24, wz + 26],
                  target: [wx, wy, wz]
                });
              }}
            />
          </div>

          {/* Unambiguous Dual-Encoded Legend Chip */}
          <div className="absolute bottom-3 left-3 px-2.5 py-1.5 rounded-lg bg-[#011926]/92 border border-[#1e3a5f] text-[10px] font-mono text-[#e7eef4] flex flex-wrap items-center gap-3 pointer-events-none z-20 shadow">
            <span className="text-[#92e6e4] font-bold">N ↑</span>
            <span className="text-[#24a850]">━━ Open (&lt;0.15m)</span>
            <span className="text-[#f6b622]">╍╍ At Risk (0.15-0.30m)</span>
            <span className="text-[#cd0d0d]">━━ Blocked (≥0.50m)</span>
            <span className="text-[#38bdf8] font-bold">┄┄ Live Route</span>
            <span className="border-l border-[#1e3a5f] pl-2 flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-sm bg-[#1e6f9f]" />0.05m
              <span className="inline-block w-2 h-2 rounded-sm bg-[#06b6d4]" />0.30m
              <span className="inline-block w-2 h-2 rounded-sm bg-[#67e8f9]" />0.60m
              <span className="inline-block w-2 h-2 rounded-sm bg-[#d946ef]" />1.20m+
            </span>
          </div>
        </div>

        {/* Right Column: Zone, Route & Entity Inspector */}
        <div className="w-full lg:w-64 shrink-0 bg-[#121419] border-l border-[#2A2F3A] p-3 overflow-y-auto font-mono text-xs space-y-3">
          {/* Selected Entity Card (if clicked in 3D) */}
          {inspected ? (
            <div className="rounded-lg bg-[#171A21] border border-cyan-500/40 p-2.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-amber-400">
                    {inspected.kind} · {inspected.zoneId}
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5">{inspected.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspected(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="inline-block px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-amber-300 border border-slate-700">
                {inspected.status}
              </div>
              <div className="space-y-1 border-t border-slate-800 pt-2 text-[10px]">
                {Object.entries(inspected.details).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <span className="text-slate-400">{k}</span>
                    <span className="text-slate-200 font-semibold text-right">{String(v)}</span>
                  </div>
                ))}
              </div>
              {inspected.kind === 'ROAD' && (
                <div className="pt-2 border-t border-slate-800 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setManualRoadOverrides((prev) => ({ ...prev, [inspected.id]: 'OPEN' }));
                      setInspected((prev) => (prev ? { ...prev, status: 'OPEN' } : null));
                    }}
                    className="flex-1 py-1 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-200 text-[10px] cursor-pointer"
                  >
                    Open Road
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualRoadOverrides((prev) => ({ ...prev, [inspected.id]: 'BLOCKED' }));
                      setInspected((prev) => (prev ? { ...prev, status: 'BLOCKED' } : null));
                    }}
                    className="flex-1 py-1 rounded bg-rose-950/90 border border-rose-500/60 text-rose-200 text-[10px] cursor-pointer"
                  >
                    Close Road
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {/* Multi-Level Active Alarms Feed */}
          {(twinSimState.activeAlarms?.length ?? 0) > 0 && (
            <div className="rounded-lg bg-rose-950/35 border border-rose-500/40 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-rose-300 font-bold">
                <span className="flex items-center gap-1">
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-400" />
                  <span>Active Alarms ({twinSimState.activeAlarms?.length})</span>
                </span>
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                {twinSimState.activeAlarms?.slice(0, 6).map((alm) => (
                  <div
                    key={alm.id}
                    className="p-1.5 rounded bg-[#0B0D10] border border-rose-900/60 text-[10px]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[8px] px-1 py-0.2 rounded bg-rose-950 text-rose-300 border border-rose-700/60">
                        {alm.category}
                      </span>
                      <span className="text-[9px] text-slate-400">{alm.zoneId}</span>
                    </div>
                    <div className="text-rose-200 font-bold mt-0.5">{alm.title}</div>
                    <div className="text-slate-400 text-[9px]">{alm.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Graph Dispatch Routes (or Selected Village Emergency Access) */}
          <div className="rounded-lg bg-[#171A21] border border-[#2A2F3A] p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-amber-400 font-bold">
              <Route className="w-3.5 h-3.5" />
              <span>
                {villageReport ? `${villageReport.settlementName} Lifeline Routes` : 'Dijkstra Dispatch Routes'}
              </span>
            </div>
            {villageReport?.isolated && (
              <div className="p-1.5 rounded bg-rose-950/90 border border-rose-500 text-rose-200 text-[10px] font-bold">
                ⛔ VILLAGE ISOLATED — NO REACHABLE LIFELINE ROUTES
              </div>
            )}
            <div className="space-y-1.5">
              {liveRoutes.map((rt) => (
                <div key={rt.id} className="p-1.5 rounded bg-[#0B0D10] border border-slate-800 text-[10px]">
                  <div className="text-slate-200 font-semibold truncate">{rt.label}</div>
                  {rt.reachable ? (
                    <div className="flex justify-between text-amber-300 mt-0.5">
                      <span>{(rt.totalDistanceMeters / 1000).toFixed(1)} km</span>
                      <span>ETA {rt.estimatedMinutes} min</span>
                    </div>
                  ) : (
                    <div className="text-rose-400 font-bold mt-0.5">UNREACHABLE (BLOCKED)</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Zone Inspector */}
          <div className="rounded-lg bg-[#171A21] border border-[#2A2F3A] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">
                Zone Inspector
              </div>
              <div className="flex gap-1">
                {zones.slice(0, 5).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => selectZone(z.id)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      selectedZone.id === z.id
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-[#0B0D10] border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {z.code}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-bold text-white">
                {selectedZone.code} · {selectedZone.name}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Priority Rank #{selectedZone.priorityRank} (Score {selectedZone.priorityScore})
              </div>
            </div>
            <div className="space-y-1 border-t border-slate-800 pt-2 text-[10px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Severity</span>
                <strong
                  className={
                    selectedZone.severity === 'CRITICAL'
                      ? 'text-rose-400'
                      : selectedZone.severity === 'HIGH'
                      ? 'text-orange-400'
                      : 'text-amber-300'
                  }
                >
                  {selectedZone.severity}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Exposed Pop.</span>
                <strong className="text-slate-100">
                  {selectedZone.populationExposed.toLocaleString()}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Water Level</span>
                <strong className="text-amber-300">{selectedZone.waterLevelMeters} m</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Incidents</span>
                <strong className="text-amber-300">{selectedZone.activeIncidents}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Road Access</span>
                <strong className="text-slate-100">{selectedZone.roadAccessibilityPercent}%</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Assigned Units</span>
                <strong className="text-emerald-300">{zoneResources.length}</strong>
              </div>
            </div>
            {selectedZone.reasoning.length > 0 && (
              <div className="border-t border-slate-800 pt-2 space-y-1">
                <div className="text-[9px] uppercase text-slate-400 font-bold">
                  Contributing Factors
                </div>
                <ul className="space-y-1 text-[10px] text-slate-300 list-disc pl-3.5">
                  {selectedZone.reasoning.slice(0, 3).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Simulation Event History */}
          <div className="rounded-lg bg-[#171A21] border border-[#2A2F3A] p-2.5 space-y-1.5">
            <div className="text-[10px] uppercase tracking-widest text-slate-300 font-bold">
              Simulation Event Log
            </div>
            <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
              {twinSimState.eventHistory.map((evt) => (
                <div
                  key={evt.id}
                  className="p-1.5 rounded bg-[#0B0D10] border border-slate-800 text-[10px]"
                >
                  <span className="text-amber-400 font-bold mr-1">
                    {formatSimTime(evt.timeMinutes)}
                  </span>
                  <span className="text-slate-300">{evt.title}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Playback & Timeline Bar */}
      <SimulationPlaybackBar />
    </div>
  );
};
