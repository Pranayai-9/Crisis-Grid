import { useDecision } from '../../services/useDecision';
import React, { useState, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  Radio,
  TrendingUp,
  Globe,
  BarChart3,
  Boxes,
  Navigation,
  Film,
  ArrowRight,
  Shield,
  Play,
  Layers,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { DistrictScene } from '../../digital-twin/scene/DistrictScene';
import {
  INFRA_ROAD_EDGES,
  INFRA_ROAD_NODES,
  LiveEdgeState,
  computeLiveEmergencyRoutes
} from '../../digital-twin/network/routingEngine';
import { TwinLayerVisibility } from '../twin/twinTypes';

const CAPABILITIES = [
  {
    icon: Radio,
    title: 'Situational Awareness',
    desc: 'Consolidated weather, hydrological, incident, and infrastructure signals in one operational picture.'
  },
  {
    icon: TrendingUp,
    title: 'Predictive Intelligence',
    desc: 'Short-term T+30m flood impact and emergency demand forecasting benchmarked against baselines.'
  },
  {
    icon: Globe,
    title: 'Geospatial Intelligence',
    desc: '3D Digital Twin of Varuna District showing terrain, buildings, drainage, and population exposure.'
  },
  {
    icon: BarChart3,
    title: 'Priority Intelligence',
    desc: 'Transparent multi-factor zone scoring and ranking with explainable contributing factors.'
  },
  {
    icon: Boxes,
    title: 'Resource Optimization',
    desc: 'Constrained MILP allocation matching rescue, medical, and relief units to urgent needs.'
  },
  {
    icon: Navigation,
    title: 'Route Intelligence',
    desc: 'Dijkstra hazard-aware graph routing that dynamically bypasses flooded roads and failed bridges.'
  },
  {
    icon: Film,
    title: 'Simulation & Replay',
    desc: 'Deterministic scenario control, fixed-step progression, and historical mission replay.'
  }
];

const WORKFLOW_STAGES = [
  { step: '01', name: 'Observe', detail: 'Ingest rainfall, river gauges, incidents & road states' },
  { step: '02', name: 'Understand', detail: 'Fuse into zonal & infrastructure exposure models' },
  { step: '03', name: 'Predict', detail: 'Project T+30m impact & rising demand trajectories' },
  { step: '04', name: 'Prioritize', detail: 'Rank zones Z1–Z5 with transparent weightings' },
  { step: '05', name: 'Optimize', detail: 'Compute constrained resource & route assignments' },
  { step: '06', name: 'Respond', detail: 'Surface explainable recommendations to operators' },
  { step: '07', name: 'Replan', detail: 'Recalculate immediately on bridge or flood changes' }
];

export const LandingPage: React.FC = () => {
  const { setPortalView, enterReadOnlyDemo } = useAuth();
  const {
    selectedZoneId,
    selectZone,
    hydrologicalTelemetry,
    twinSimState,
    nh27Blocked
  } = useSimulation();

  const [previewFloodBoost, setPreviewFloodBoost] = useState(false);

  const previewLayers: TwinLayerVisibility = {
    terrain: true,
    water: true,
    zones: true,
    flood: true,
    primaryRoads: true,
    secondaryRoads: true,
    localRoads: false,
    intersections: false,
    roadAccessibility: true,
    routes: true,
    drainage: false,
    settlements: true,
    infrastructure: true,
    incidents: true,
    alarms: true,
    labels: true
  };

  const edgeStates = useMemo(() => {
    const map = new Map<string, LiveEdgeState>();
    const nodeMap = new Map(INFRA_ROAD_NODES.map((n) => [n.id, n]));
    for (const edge of INFRA_ROAD_EDGES) {
      const a = nodeMap.get(edge.startNodeId);
      const isSouth = (a?.position.z ?? 0) > 18;
      map.set(edge.id, {
        status: previewFloodBoost && isSouth ? 'AT_RISK' : 'OPEN',
        floodDepth: previewFloodBoost && isSouth ? 0.3 : 0
      });
    }
    return map;
  }, [previewFloodBoost]);

  const preview = useDecision<{routes:ReturnType<typeof computeLiveEmergencyRoutes>}>(
    '/cities/varuna/routes', {edges:[...edgeStates], failedBridges:[]}
  );
  const liveRoutes = preview.data?.routes ?? [];
  const floodOffset = previewFloodBoost ? 1.15 : 0.45;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F3F4F6] flex flex-col font-sans">
      {/* Public Portal Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#121419]/95 backdrop-blur border-b border-[#2A2F3A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#171A21] border border-[#2A2F3A] flex items-center justify-center">
              <Shield className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-white">CRISISGRID</span>
                <span className="px-1.5 py-0.5 rounded bg-[#1E222B] border border-[#2A2F3A] text-[10px] font-mono text-amber-400">
                  PROTOTYPE V1
                </span>
              </div>
              <div className="text-[10px] font-mono text-[#6E7685] uppercase tracking-widest">
                Disaster Decision Intelligence
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-mono text-[#A1A8B3]">
            <a href="#capabilities" className="hover:text-amber-300 transition">
              Capabilities
            </a>
            <a href="#preview" className="hover:text-amber-300 transition">
              3D Varuna Preview
            </a>
            <a href="#workflow" className="hover:text-amber-300 transition">
              How It Works
            </a>
            <a href="#about" className="hover:text-amber-300 transition">
              About
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={enterReadOnlyDemo}
              className="px-3 py-1.5 rounded-lg bg-[#171A21] border border-[#2A2F3A] text-xs font-mono text-zinc-200 hover:border-amber-500/60 transition cursor-pointer"
            >
              Explore Demo
            </button>
            <button
              type="button"
              onClick={() => setPortalView('LOGIN')}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D10] text-xs font-mono font-bold transition cursor-pointer"
            >
              Operator Access
            </button>
          </div>
        </div>
      </header>

      {/* Module 1 — Hero Section */}
      <section className="relative overflow-hidden border-b border-[#2A2F3A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#171A21] border border-amber-500/30 text-[11px] font-mono text-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              SYNTHETIC VARUNA DISTRICT · DIGITAL TWIN + MILP + ML
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
              CRISISGRID
              <span className="block text-xl sm:text-2xl font-medium text-amber-400 mt-2">
                The Decision Intelligence Layer for Disaster Response.
              </span>
            </h1>
            <p className="text-base text-[#A1A8B3] max-w-xl leading-relaxed">
              From fragmented disaster data to prioritized, optimized action. Integrate hydrological
              telemetry, 3D infrastructure networks, and constrained dispatch optimization into one
              explainable command workflow.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={enterReadOnlyDemo}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0D10] font-mono text-xs font-bold transition cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Explore CrisisGrid (Demo)</span>
              </button>
              <button
                type="button"
                onClick={() => setPortalView('LOGIN')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-[#2A2F3A] hover:border-amber-500/50 text-white font-mono text-xs font-semibold transition cursor-pointer"
              >
                <span>Access Command Centre</span>
                <ArrowRight className="w-4 h-4 text-amber-400" />
              </button>
            </div>
          </div>

          {/* Hero 3D Varuna Overview Card */}
          <div className="lg:col-span-6 rounded-2xl border border-[#2A2F3A] bg-[#121419] p-3 shadow-2xl">
            <div className="flex items-center justify-between px-2 pb-2 text-[11px] font-mono text-[#A1A8B3]">
              <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
                <Globe className="w-3.5 h-3.5" />
                Varuna District · 5 Zones · 73 Road Nodes · 358 Buildings
              </span>
              <span className="text-emerald-400">INTERACTIVE PREVIEW</span>
            </div>
            <div className="h-[320px] sm:h-[360px] rounded-xl overflow-hidden bg-[#0B0D10] border border-[#2A2F3A]">
              <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 58, 70], fov: 44 }}>
                <color attach="background" args={['#0B0D10']} />
                <fog attach="fog" args={['#0B0D10', 110, 220]} />
                <ambientLight intensity={0.65} />
                <directionalLight position={[40, 70, 35]} intensity={1.3} />
                <OrbitControls
                  enableDamping
                  autoRotate
                  autoRotateSpeed={0.45}
                  maxPolarAngle={Math.PI / 2 - 0.08}
                  minDistance={25}
                  maxDistance={120}
                />
                <DistrictScene
                  layers={previewLayers}
                  zoomLod="REGIONAL"
                  floodStageOffsetY={floodOffset}
                  reservoirStoragePercent={twinSimState.reservoirLevel}
                  reservoirLevelM={hydrologicalTelemetry.reservoirLevelM}
                  damReleaseCusecs={42000}
                  damGatesOpen={3}
                  drainageEffectiveness={twinSimState.drainageEffectiveness}
                  selectedZoneId={selectedZoneId}
                  edgeStates={edgeStates}
                  liveRoutes={liveRoutes}
                  failedBridges={new Set()}
                  alarms={twinSimState.activeAlarms ?? []}
                  nh27Blocked={nh27Blocked}
                  onSelectZone={(id) => selectZone(id)}
                  onSelectEntity={() => {}}
                />
              </Canvas>
            </div>
          </div>
        </div>
      </section>

      {/* Module 2 — Platform Capabilities */}
      <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            Platform Capabilities
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            End-to-End Decision Intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-xl border border-[#2A2F3A] bg-[#171A21] p-5 space-y-2.5 hover:border-amber-500/40 transition"
              >
                <div className="w-9 h-9 rounded-lg bg-[#1E222B] border border-[#2A2F3A] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-amber-400" />
                </div>
                <h3 className="text-sm font-semibold text-white">{cap.title}</h3>
                <p className="text-xs text-[#A1A8B3] leading-relaxed">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Module 3 — Interactive Digital Twin Preview Controls */}
      <section id="preview" className="border-y border-[#2A2F3A] bg-[#121419]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
              Interactive Digital Twin Preview
            </div>
            <h2 className="text-2xl font-bold text-white">
              Inspect Varuna District in 3D Before Signing In
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A8B3]">
              Rotate the district above, toggle simulated flood escalation, inspect villages,
              bridges, and drainage networks, or launch the full read-only interactive
              demonstration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewFloodBoost((v) => !v)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-mono font-semibold transition cursor-pointer ${
                previewFloodBoost
                  ? 'bg-rose-950/60 border-rose-500 text-rose-200'
                  : 'bg-[#171A21] border-[#2A2F3A] text-zinc-200 hover:border-amber-500/60'
              }`}
            >
              <Layers className="w-4 h-4 text-amber-400" />
              <span>{previewFloodBoost ? 'Reset Preview Flood' : 'Simulate Flood Surge'}</span>
            </button>
            <button
              type="button"
              onClick={enterReadOnlyDemo}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0D10] text-xs font-mono font-bold transition cursor-pointer"
            >
              <span>Launch Complete Demo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Module 4 — How CrisisGrid Works */}
      <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            Operational Cycle
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Observe → Understand → Predict → Prioritize → Optimize → Respond → Replan
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {WORKFLOW_STAGES.map((st) => (
            <div
              key={st.step}
              className="rounded-xl border border-[#2A2F3A] bg-[#171A21] p-4 flex flex-col justify-between space-y-2"
            >
              <span className="text-[11px] font-mono font-bold text-amber-400">{st.step}</span>
              <div className="text-sm font-bold text-white">{st.name}</div>
              <p className="text-[11px] text-[#A1A8B3] leading-snug">{st.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Module 5 — About the Platform */}
      <footer id="about" className="border-t border-[#2A2F3A] bg-[#121419] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#A1A8B3]">
          <div className="space-y-2">
            <div className="font-mono font-bold text-white uppercase tracking-wider">
              About CrisisGrid
            </div>
            <p className="leading-relaxed">
              CrisisGrid is an academic research prototype (BAI506) exploring transparent
              prioritization, MILP resource allocation, and graph-based routing for flood
              disaster response.
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-mono font-bold text-white uppercase tracking-wider">
              Institutional Alignment
            </div>
            <p className="leading-relaxed">
              Designed strictly as an analytical decision-support layer that complements national
              platforms such as ERSS-112, SACHET, IDRN, NDMIS, and NDEM without replacing them.
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Synthetic Environment Notice</span>
            </div>
            <p className="leading-relaxed">
              Varuna District is a fictional synthetic demonstration environment. Simulated
              hydrology, ML forecasts, and routes are for research and prototype evaluation.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
