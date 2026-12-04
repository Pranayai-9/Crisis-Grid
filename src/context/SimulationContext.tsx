import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  Zone,
  Hospital,
  Shelter,
  Resource,
  Incident,
  RoadSegment,
  WeatherSignal,
  ForecastPoint,
  PriorityWeights,
  Recommendation,
  DecisionLogEntry,
  RouteOption,
  IncidentStatus,
  HistoricalWeatherPoint,
  HistoricalWaterLevelPoint,
  SimulationTimelineEvent,
  SimulationMode,
  SimulationSnapshot,
  Warehouse,
  BridgeInfrastructure,
  DrainageInfrastructure,
  FloodSimulationInputs,
  HydrologicalTelemetry,
  FloodSimulationPreset
} from '../types';
import {
  INITIAL_ZONES,
  INITIAL_HOSPITALS,
  INITIAL_SHELTERS,
  INITIAL_RESOURCES,
  INITIAL_INCIDENTS,
  INITIAL_ROADS,
  INITIAL_WEATHER_SIGNALS,
  FORECAST_SERIES,
  SCENARIO_PRESETS,
  INITIAL_DECISION_LOG,
  HISTORICAL_WEATHER_OBSERVATIONS,
  HISTORICAL_WATER_OBSERVATIONS,
  SIMULATION_TIMELINE_STAGES,
  INITIAL_WAREHOUSES,
  INITIAL_BRIDGES,
  INITIAL_DRAINAGE_NODES
} from '../data/mockData';
import {
  updateZonePriorities,
  runAllocationOptimization,
  evaluateRoutes,
  generatePrimaryRecommendation,
  OptimizationResult
} from '../simulation/engine';
import { buildCanonicalSnapshots } from '../simulation/snapshots';
import {
  calculateHydrologicalTelemetry,
  calculateDynamicRoadStates,
  calculateDynamicBridgeStates,
  DEFAULT_FLOOD_INPUTS,
  FLOOD_SIMULATION_PRESETS
} from '../simulation/hydrology';
import {
  stepSimulation,
  TWIN_SCENARIOS,
  TwinScenarioId,
  TwinSimulationState
} from '../simulation/stepSimulation';
import { checkBackendHealth, BackendHealthResponse } from '../services/apiClient';
import { simulationApi, BackendSimulationState, BackendZoneState } from '../services/simulationApi';
import { riskApi, RiskRankingResponse, ZoneRiskPrediction } from '../services/riskApi';
import { dispatchApi, DispatchOptimizationResponse } from '../services/dispatchApi';

const CANONICAL_FRONTEND_ZONE_IDS = new Set(['zone-a', 'zone-h', 'zone-b', 'zone-c', 'zone-e']);
const CANONICAL_INITIAL_ZONES = INITIAL_ZONES.filter((z) => CANONICAL_FRONTEND_ZONE_IDS.has(z.id));

export interface AlertNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'WARNING' | 'CRITICAL' | 'SUCCESS' | 'INFO';
  requiresReplanning?: boolean;
}

interface SimulationContextType {
  currentMode: SimulationMode;
  setSimulationMode: (mode: SimulationMode) => void;
  snapshots: SimulationSnapshot[];
  activeSnapshot: SimulationSnapshot;
  replayIndex: number;
  setReplayIndex: (index: number) => void;
  replayIsPlaying: boolean;
  replaySpeed: 1 | 2 | 4;
  setReplaySpeed: (speed: 1 | 2 | 4) => void;
  toggleReplayPlay: () => void;
  nextReplayStep: () => void;
  prevReplayStep: () => void;
  jumpToReplaySnapshot: (index: number) => void;
  forkFromReplay: () => void;
  triggerSimulationEvent: (
    eventKey:
      | 'CLOUDBURST'
      | 'RIVER_BREACH'
      | 'ROAD_BLOCK'
      | 'ROAD_BLOCK_NH27'
      | 'FLEET_STRAIN'
      | 'RESOURCE_SHORTAGE'
      | 'DEMAND_SURGE'
      | 'REPLAN'
  ) => void;
  zones: Zone[];
  hospitals: Hospital[];
  shelters: Shelter[];
  resources: Resource[];
  incidents: Incident[];
  roads: RoadSegment[];
  weatherSignals: WeatherSignal[];
  forecastSeries: ForecastPoint[];
  decisionLog: DecisionLogEntry[];
  priorityWeights: PriorityWeights;
  selectedZone: Zone;
  selectedZoneId: string;
  selectedIncident: Incident | null;
  activeTab: string;
  isPaused: boolean;
  simulationTime: string;
  lastUpdated: string;
  currentScenarioName: string;
  currentScenarioId: string;
  nh27Blocked: boolean;
  activeAlert: AlertNotification | null;
  currentRecommendation: Recommendation | null;
  optimizationResult: { baseline: OptimizationResult; crisisGrid: OptimizationResult };
  isOptimizing: boolean;
  backendConnected: boolean;
  backendHealth: BackendHealthResponse | null;
  backendLoading: boolean;
  backendSimulationId: string | null;
  backendState: BackendSimulationState | null;
  backendRisk: RiskRankingResponse | null;
  backendDispatch: DispatchOptimizationResponse | null;
  backendError: string | null;
  stepBackendSimulation: (steps?: number, roadOverrides?: Record<string, number>) => Promise<void>;
  startBackendScenario: (params: {
    scenario_id: string;
    rainfall_peak_mm_hr?: number;
    dam_release_cusecs?: number;
    initial_reservoir_pct?: number;
    drainage_blockage_pct?: number;
    initial_soil_saturation_pct?: number;
    inventory_scale_factor?: number;
  }) => Promise<void>;
  activeRoutes: RouteOption[];
  showIntroModal: boolean;
  showDemoModal: boolean;
  demoStep: number;
  showPresentationMode: boolean;
  simTimeCode: string;
  timelineStages: SimulationTimelineEvent[];
  historicalWeather: HistoricalWeatherPoint[];
  historicalWaterLevels: HistoricalWaterLevelPoint[];
  warehouses: Warehouse[];
  bridges: BridgeInfrastructure[];
  drainageNodes: DrainageInfrastructure[];
  floodInputs: FloodSimulationInputs;
  hydrologicalTelemetry: HydrologicalTelemetry;
  kpis: {
    activeIncidents: number;
    criticalZonesCount: number;
    resourcesDeployedCount: number;
    totalResourcesCount: number;
    unmetDemandPercent: number;
    roadsBlockedCount: number;
    forecastStress: 'MODERATE' | 'HIGH' | 'CRITICAL';
  };
  
  // Handlers
  selectZone: (zoneId: string) => void;
  selectIncident: (incidentId: string | null) => void;
  setActiveTab: (tab: string) => void;
  setPriorityWeights: (weights: PriorityWeights) => void;
  applyScenarioPreset: (presetId: string) => void;
  updateFloodInputs: (inputs: Partial<FloodSimulationInputs>) => void;
  applyFloodPreset: (presetId: string) => void;
  runHydrologySimulation: () => void;
  updateConditionSliders: (params: {
    rainfallMultiplier?: number;
    waterLevelOffset?: number;
    incidentMultiplier?: number;
    resourceAvailabilityPercent?: number;
  }) => void;
  runOptimization: () => void;
  acceptRecommendation: (notes?: string) => void;
  modifyRecommendation: (modifiedTargetZoneId: string, notes?: string) => void;
  rejectRecommendation: (reason: string) => void;
  simulateRoadBlockEvent: () => void;
  runReplanning: () => void;
  simulateIncidentSurge: () => void;
  simulateWaterLevelRise: () => void;
  simulateResourceShortage: () => void;
  escalateIncident: (incidentId: string) => void;
  updateRoadStatus: (roadId: string, status: 'CLEAR' | 'CAUTION' | 'FLOODED' | 'BLOCKED', depthCm?: number) => void;
  acknowledgeIncident: (incidentId: string) => void;
  resolveIncident: (incidentId: string) => void;
  assignResourceToIncident: (incidentId: string, resourceId: string) => void;
  dismissAlert: () => void;
  togglePause: () => void;
  resetSimulation: () => void;
  startDemo: () => void;
  nextDemoEvent: () => void;
  prevDemoEvent: () => void;
  setDemoStep: (step: number) => void;
  closeDemo: () => void;
  setShowIntroModal: (show: boolean) => void;
  setShowPresentationMode: (show: boolean) => void;

  // Phase 7-8 Deterministic Twin Simulation Control System
  twinSimState: TwinSimulationState;
  startTwinSim: () => void;
  pauseTwinSim: () => void;
  resumeTwinSim: () => void;
  resetTwinSim: () => void;
  stepTwinSim: (deltaMinutes?: number) => void;
  setTwinSimSpeed: (speed: 1 | 2 | 5 | 10) => void;
  selectTwinScenario: (scenarioId: TwinScenarioId) => void;
  updateTwinEnvControls: (params: {
    rainfallIntensity?: number;
    damRelease?: number;
    drainageEffectiveness?: number;
    riverLevelOffset?: number;
  }) => void;
}

const SimulationContext = createContext<SimulationContextType | undefined>(undefined);

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Base Data State
  const [hospitals] = useState<Hospital[]>(INITIAL_HOSPITALS);
  const [shelters] = useState<Shelter[]>(INITIAL_SHELTERS);
  const [resources, setResources] = useState<Resource[]>(INITIAL_RESOURCES);
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [roads, setRoads] = useState<RoadSegment[]>(INITIAL_ROADS);
  const [weatherSignals] = useState<WeatherSignal[]>(INITIAL_WEATHER_SIGNALS);
  const [forecastSeries] = useState<ForecastPoint[]>(FORECAST_SERIES);
  const [decisionLog, setDecisionLog] = useState<DecisionLogEntry[]>(INITIAL_DECISION_LOG);
  const [warehouses] = useState<Warehouse[]>(INITIAL_WAREHOUSES);
  const [bridges, setBridges] = useState<BridgeInfrastructure[]>(INITIAL_BRIDGES);
  const [drainageNodes] = useState<DrainageInfrastructure[]>(INITIAL_DRAINAGE_NODES);

  // Flood Simulation Inputs: Heavy Rainfall + Dam Release + Reservoir Condition + Drainage Leak
  const [floodInputs, setFloodInputs] = useState<FloodSimulationInputs>(DEFAULT_FLOOD_INPUTS);

  // Hydrological Telemetry based on multi-parameter simulation model
  const hydrologicalTelemetry = useMemo(() => {
    return calculateHydrologicalTelemetry(floodInputs);
  }, [floodInputs]);

  // Synchronize dynamic road and bridge states with compound hydrology model
  useEffect(() => {
    setRoads(prev => calculateDynamicRoadStates(prev, floodInputs, hydrologicalTelemetry));
    setBridges(prev => calculateDynamicBridgeStates(prev, hydrologicalTelemetry));
  }, [floodInputs, hydrologicalTelemetry]);

  // Simulation Controls & Modifiers
  const [rainfallMultiplier, setRainfallMultiplier] = useState(1.0);
  const [waterLevelOffset, setWaterLevelOffset] = useState(0.0);
  const [incidentMultiplier, setIncidentMultiplier] = useState(1.0);
  const [currentScenarioId, setCurrentScenarioId] = useState('preset-severe-flood');
  const [currentScenarioName, setCurrentScenarioName] = useState('Varuna District Flood — Scenario 01');
  const [isPaused, setIsPaused] = useState(false);
  const [simulationTime] = useState('Day 2 — 15:45');
  const [lastUpdated, setLastUpdated] = useState('Just now');
  const [nh27Blocked, setNh27Blocked] = useState(false);

  // Priority Weights
  const [priorityWeights, setPriorityWeights] = useState<PriorityWeights>({
    exposure: 25,
    incidentGrowth: 25,
    hazardSeverity: 20,
    capacityStress: 20,
    infrastructureRisk: 10
  });

  // UI Selection State
  const [selectedZoneId, setSelectedZoneId] = useState<string>('zone-c');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [activeAlert, setActiveAlert] = useState<AlertNotification | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [showIntroModal, setShowIntroModal] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [showPresentationMode, setShowPresentationMode] = useState(false);

  // Four Operational Modes
  const [currentMode, setCurrentMode] = useState<SimulationMode>('LIVE_COMMAND');
  const [snapshots, setSnapshots] = useState<SimulationSnapshot[]>(() => buildCanonicalSnapshots());
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [replayIsPlaying, setReplayIsPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<1 | 2 | 4>(1);

  // Deterministic Twin Simulation State (Phase 7-8)
  const buildInitialTwinState = useCallback(
    (scenarioId: TwinScenarioId): TwinSimulationState => {
      const sc = TWIN_SCENARIOS.find((s) => s.id === scenarioId) ?? TWIN_SCENARIOS[0];
      const base: TwinSimulationState = {
        scenarioId: sc.id,
        isRunning: false,
        simulationTime: 0,
        speed: 1,
        rainfallIntensity: sc.initialRainfallMmHr,
        damRelease: sc.initialDamReleasePct,
        drainageEffectiveness: sc.initialDrainageEffPct,
        riverLevelOffset: sc.initialRiverOffsetPct,
        reservoirLevel: sc.initialReservoirPct,
        riverLevel: 2.4,
        zones: CANONICAL_INITIAL_ZONES,
        roads: INITIAL_ROADS,
        incidents: INITIAL_INCIDENTS,
        resources: INITIAL_RESOURCES,
        selectedEntityId: null,
        eventHistory: [
          {
            id: `INIT_${sc.id}`,
            timeMinutes: 0,
            title: `Initialized ${sc.name}`,
            severity: 'INFO'
          }
        ]
      };
      return stepSimulation(base, 0, priorityWeights);
    },
    [priorityWeights]
  );

  const [twinSimState, setTwinSimState] = useState<TwinSimulationState>(() =>
    buildInitialTwinState('SCENARIO_A')
  );

  // Sync twinSimState hydrology & zones back into shared CrisisGrid state
  const syncTwinToSharedState = useCallback((next: TwinSimulationState) => {
    setFloodInputs({
      heavyRainfallMmHr: Math.round(next.rainfallIntensity * 1.5),
      damReleaseCusecs: Math.round((next.damRelease / 100) * 85000),
      reservoirStoragePercent: Math.round(next.reservoirLevel),
      drainageLeakPercent: Math.round(100 - next.drainageEffectiveness)
    });
    setRainfallMultiplier(Number((0.5 + (next.rainfallIntensity / 150) * 1.2).toFixed(2)));
    setWaterLevelOffset(Number(((next.riverLevel - 3.5) * 0.45).toFixed(2)));
    setRoads(next.roads);
    setIncidents(next.incidents);
  }, []);

  // Fixed-step accumulator timer (decoupled from 3D rendering frame rate)
  // Real 1s = 5 simulated minutes * speed (1x=5m/s, 2x=10m/s, 5x=25m/s, 10x=50m/s)
  useEffect(() => {
    if (!twinSimState.isRunning) return;
    const timer = setInterval(() => {
      setTwinSimState((prev) => {
        const next = stepSimulation(prev, 5 * prev.speed, priorityWeights);
        syncTwinToSharedState(next);
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [twinSimState.isRunning, priorityWeights, syncTwinToSharedState]);

  const startTwinSim = useCallback(() => {
    setTwinSimState((prev) => ({ ...prev, isRunning: true }));
    setIsPaused(false);
  }, []);

  const pauseTwinSim = useCallback(() => {
    setTwinSimState((prev) => ({ ...prev, isRunning: false }));
    setIsPaused(true);
  }, []);

  const resumeTwinSim = useCallback(() => {
    setTwinSimState((prev) => ({ ...prev, isRunning: true }));
    setIsPaused(false);
  }, []);

  const resetTwinSim = useCallback(() => {
    setTwinSimState((prev) => {
      const reset = buildInitialTwinState(prev.scenarioId);
      syncTwinToSharedState(reset);
      return reset;
    });
    setIsPaused(true);
  }, [buildInitialTwinState, syncTwinToSharedState]);

  const stepTwinSim = useCallback(
    (deltaMinutes = 5) => {
      setTwinSimState((prev) => {
        const next = stepSimulation(prev, deltaMinutes, priorityWeights);
        syncTwinToSharedState(next);
        return next;
      });
    },
    [priorityWeights, syncTwinToSharedState]
  );

  const setTwinSimSpeed = useCallback((speed: 1 | 2 | 5 | 10) => {
    setTwinSimState((prev) => ({ ...prev, speed }));
  }, []);

  const selectTwinScenario = useCallback(
    (scenarioId: TwinScenarioId) => {
      const fresh = buildInitialTwinState(scenarioId);
      setTwinSimState(fresh);
      syncTwinToSharedState(fresh);
      setCurrentScenarioId(scenarioId);
      const sc = TWIN_SCENARIOS.find((s) => s.id === scenarioId);
      if (sc) setCurrentScenarioName(sc.name);
      setNh27Blocked(scenarioId === 'SCENARIO_C' || scenarioId === 'SCENARIO_D');
    },
    [buildInitialTwinState, syncTwinToSharedState]
  );

  const updateTwinEnvControls = useCallback(
    (params: {
      rainfallIntensity?: number;
      damRelease?: number;
      drainageEffectiveness?: number;
      riverLevelOffset?: number;
    }) => {
      setTwinSimState((prev) => {
        const updated: TwinSimulationState = {
          ...prev,
          rainfallIntensity: params.rainfallIntensity ?? prev.rainfallIntensity,
          damRelease: params.damRelease ?? prev.damRelease,
          drainageEffectiveness: params.drainageEffectiveness ?? prev.drainageEffectiveness,
          riverLevelOffset: params.riverLevelOffset ?? prev.riverLevelOffset
        };
        const next = stepSimulation(updated, 0, priorityWeights);
        syncTwinToSharedState(next);
        return next;
      });
    },
    [priorityWeights, syncTwinToSharedState]
  );

  // Active snapshot for Mission Replay mode
  const activeSnapshot = useMemo(() => {
    return snapshots[replayIndex] || snapshots[0];
  }, [snapshots, replayIndex]);

  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null);
  const [backendLoading, setBackendLoading] = useState<boolean>(false);
  const [backendSimulationId, setBackendSimulationId] = useState<string | null>(null);
  const [backendState, setBackendState] = useState<BackendSimulationState | null>(null);
  const [backendRisk, setBackendRisk] = useState<RiskRankingResponse | null>(null);
  const [backendDispatch, setBackendDispatch] = useState<DispatchOptimizationResponse | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  const syncFromBackend = useCallback(async (simId: string, stateSnapshot?: BackendSimulationState) => {
    setBackendLoading(true);
    try {
      const [st, rk, dp] = await Promise.all([
        stateSnapshot ? Promise.resolve(stateSnapshot) : simulationApi.getState(simId),
        riskApi.predict(simId),
        dispatchApi.optimize({ simulation_id: simId })
      ]);
      setBackendState(st);
      setBackendRisk(rk);
      setBackendDispatch(dp);
      setNh27Blocked(dp.nh27_closed);
      setBackendConnected(true);
      setBackendError(null);
    } catch (err) {
      setBackendError(err instanceof Error ? err.message : 'Backend sync failed');
    } finally {
      setBackendLoading(false);
    }
  }, []);

  const startBackendScenario = useCallback(
    async (params: {
      scenario_id: string;
      rainfall_peak_mm_hr?: number;
      dam_release_cusecs?: number;
      initial_reservoir_pct?: number;
      drainage_blockage_pct?: number;
      initial_soil_saturation_pct?: number;
      inventory_scale_factor?: number;
    }) => {
      setBackendLoading(true);
      try {
        const started = await simulationApi.start(params);
        setBackendSimulationId(started.simulation_id);
        await syncFromBackend(started.simulation_id, started);
      } catch (err) {
        setBackendError(err instanceof Error ? err.message : 'Failed to start backend scenario');
      } finally {
        setBackendLoading(false);
      }
    },
    [syncFromBackend]
  );

  const stepBackendSimulation = useCallback(
    async (steps = 1, roadOverrides?: Record<string, number>) => {
      if (!backendSimulationId) return;
      setBackendLoading(true);
      try {
        const nextSt = await simulationApi.step(backendSimulationId, steps, roadOverrides);
        await syncFromBackend(backendSimulationId, nextSt);
      } catch (err) {
        setBackendError(err instanceof Error ? err.message : 'Backend step failed');
      } finally {
        setBackendLoading(false);
      }
    },
    [backendSimulationId, syncFromBackend]
  );

  // Initialize Python FastAPI backend session on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const health = await checkBackendHealth();
        if (cancelled) return;
        setBackendHealth(health);
        if (!health.model_available) return;
        const started = await simulationApi.start({
          scenario_id: 'E3',
          rainfall_peak_mm_hr: DEFAULT_FLOOD_INPUTS.heavyRainfallMmHr,
          dam_release_cusecs: DEFAULT_FLOOD_INPUTS.damReleaseCusecs,
          initial_reservoir_pct: DEFAULT_FLOOD_INPUTS.reservoirStoragePercent,
          drainage_blockage_pct: DEFAULT_FLOOD_INPUTS.drainageLeakPercent
        });
        if (cancelled) return;
        setBackendSimulationId(started.simulation_id);
        await syncFromBackend(started.simulation_id, started);
      } catch {
        if (!cancelled) {
          setBackendConnected(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [syncFromBackend]);

  // Compute live updated zones: use authoritative Python backend ML risk + simulation state when connected
  const zones = useMemo(() => {
    const baseZones = updateZonePriorities(
      CANONICAL_INITIAL_ZONES,
      priorityWeights,
      rainfallMultiplier,
      waterLevelOffset,
      incidentMultiplier
    );
    if (!backendConnected || !backendRisk || !backendState) {
      return baseZones;
    }
    const riskByFrontendId = new Map<string, ZoneRiskPrediction>(
      backendRisk.zones.map((z) => [z.frontend_id, z])
    );
    const simByFrontendId = new Map<string, BackendZoneState>(
      backendState.zones.map((z) => [z.frontend_id, z])
    );
    return baseZones
      .map((z) => {
        const rk = riskByFrontendId.get(z.id);
        const st = simByFrontendId.get(z.id);
        if (!rk || !st) return z;
        const sevMap: Record<string, Zone['severity']> = {
          Critical: 'CRITICAL',
          'Very High': 'CRITICAL',
          High: 'HIGH',
          Moderate: 'MODERATE',
          Low: 'LOW'
        };
        const factors = rk.main_contributing_factors.map(
          (f) => `${f.feature}: ${f.value} (${f.direction === 'increases_risk' ? '+' : ''}${f.impact_contribution})`
        );
        return {
          ...z,
          priorityScore: Math.round(rk.current_risk_score),
          priorityRank: rk.priority_rank,
          severity: sevMap[rk.risk_classification] || z.severity,
          predictedDemandLevel: sevMap[rk.risk_classification] || z.predictedDemandLevel,
          waterLevelMeters: Number((st.hydrological_state.flood_depth_cm / 100.0).toFixed(2)),
          rainfallMm6h: Math.round(st.hydrological_state.rainfall_intensity_mm_hr),
          populationExposed: Math.round(
            st.population_state.total_population * (st.population_state.population_exposure_pct / 100.0)
          ),
          roadAccessibilityPercent: Math.round(st.infrastructure_state.road_accessibility_pct),
          reasoning: [
            `ML 30-min Predicted Impact: ${rk.predicted_future_impact.toFixed(1)}/100 (${rk.risk_classification})`,
            ...factors
          ]
        };
      })
      .sort((a, b) => a.priorityRank - b.priorityRank);
  }, [priorityWeights, rainfallMultiplier, waterLevelOffset, incidentMultiplier, backendConnected, backendRisk, backendState]);

  // Selected Zone instance
  const selectedZone = useMemo(() => {
    return zones.find((z) => z.id === selectedZoneId) || zones[0];
  }, [zones, selectedZoneId]);

  // Selected Incident instance
  const selectedIncident = useMemo(() => {
    return incidents.find((i) => i.id === selectedIncidentId) || null;
  }, [incidents, selectedIncidentId]);

  // Compute live routes for selected zone
  const activeRoutes = useMemo(() => {
    return evaluateRoutes(selectedZoneId, roads, nh27Blocked);
  }, [selectedZoneId, roads, nh27Blocked]);

  // Compute optimization result
  const [optimizationResult, setOptimizationResult] = useState(() =>
    runAllocationOptimization(zones, resources, roads, nh27Blocked)
  );

  // Compute current primary recommendation
  const [currentRecommendation, setCurrentRecommendation] = useState<Recommendation | null>(() =>
    generatePrimaryRecommendation(
      zones.find((z) => z.id === 'zone-c') || zones[0],
      resources.filter((r) => r.status === 'AVAILABLE'),
      nh27Blocked
    )
  );

  // Recompute KPIs
  const kpis = useMemo(() => {
    const activeInc = incidents.filter((i) => i.status !== 'RESOLVED').length;
    const criticalZones = zones.filter((z) => z.severity === 'CRITICAL').length;
    const deployedRes = resources.filter((r) => r.status === 'DEPLOYED' || r.status === 'EN_ROUTE').length;
    const blockedRoads = roads.filter((r) => r.status === 'BLOCKED' || (r.id === 'road-nh27-main' && nh27Blocked)).length;

    let stress: 'MODERATE' | 'HIGH' | 'CRITICAL' = 'HIGH';
    if (criticalZones >= 4 || rainfallMultiplier > 1.2) {
      stress = 'CRITICAL';
    } else if (criticalZones <= 1) {
      stress = 'MODERATE';
    }

    return {
      activeIncidents: activeInc,
      criticalZonesCount: criticalZones,
      resourcesDeployedCount: deployedRes,
      totalResourcesCount: resources.length,
      unmetDemandPercent: nh27Blocked ? 28 : 22,
      roadsBlockedCount: blockedRoads,
      forecastStress: stress
    };
  }, [incidents, zones, resources, roads, nh27Blocked, rainfallMultiplier]);

  // Update timestamps occasionally
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setLastUpdated('Updated 1m ago');
    }, 60000);
    return () => clearInterval(timer);
  }, [isPaused]);

  // Run Allocation Optimization with animation
  const runOptimization = useCallback(() => {
    setIsOptimizing(true);
    setTimeout(() => {
      const res = runAllocationOptimization(zones, resources, roads, nh27Blocked);
      setOptimizationResult(res);

      const topZone = zones.find((z) => z.id === selectedZoneId) || zones[0];
      const newRec = generatePrimaryRecommendation(
        topZone,
        resources.filter((r) => r.status === 'AVAILABLE'),
        nh27Blocked
      );
      setCurrentRecommendation(newRec);

      setIsOptimizing(false);
      setLastUpdated('Optimized just now');
    }, 650);
  }, [zones, resources, roads, nh27Blocked, selectedZoneId]);

  // Select Zone
  const selectZone = useCallback((zoneId: string) => {
    setSelectedZoneId(zoneId);
  }, []);

  // Select Incident
  const selectIncident = useCallback((incidentId: string | null) => {
    setSelectedIncidentId(incidentId);
  }, []);

  // Accept Recommendation
  const acceptRecommendation = useCallback((notes?: string) => {
    if (!currentRecommendation) return;

    const acceptedRec = { ...currentRecommendation, status: 'ACCEPTED' as const };
    setCurrentRecommendation(acceptedRec);

    // Update resource status
    setResources((prev) =>
      prev.map((r) =>
        r.id === acceptedRec.resourceId
          ? {
              ...r,
              status: 'DEPLOYED',
              assignedZoneId: acceptedRec.zoneId,
              coordinates: { x: selectedZone.coordinates.x + 10, y: selectedZone.coordinates.y + 10 }
            }
          : r
      )
    );

    // Add entry to Decision Log
    const logEntry: DecisionLogEntry = {
      id: `dec-${Date.now()}`,
      timestamp: '15:46',
      situation: `${acceptedRec.zoneName} prioritization trigger (Score: ${acceptedRec.priorityScore})`,
      recommendation: acceptedRec.action,
      reason: acceptedRec.reasoning[0] || 'Prioritized under acute capacity strain',
      operatorDecision: 'ACCEPTED',
      operatorNotes: notes || 'Operator accepted system recommendation with standard protocol.',
      result: `${acceptedRec.resourceName} dispatched; tracking transit via telemetry.`,
      impactMetric: `Estimated unmet demand reduced by ${acceptedRec.expectedImpact.unmetDemandReduction}%`
    };

    setDecisionLog((prev) => [logEntry, ...prev]);

    setActiveAlert({
      id: `alert-${Date.now()}`,
      title: 'DISPATCH AUTHORIZED',
      message: `${acceptedRec.resourceName} successfully dispatched to ${acceptedRec.zoneName}. Decision logged.`,
      timestamp: '15:46',
      type: 'SUCCESS'
    });
  }, [currentRecommendation, selectedZone]);

  // Modify Recommendation
  const modifyRecommendation = useCallback((modifiedTargetZoneId: string, notes?: string) => {
    if (!currentRecommendation) return;

    const target = zones.find((z) => z.id === modifiedTargetZoneId) || selectedZone;
    const modifiedRec = {
      ...currentRecommendation,
      zoneId: target.id,
      zoneName: `${target.code} — ${target.name}`,
      action: `[Operator Modified] Dispatch ${currentRecommendation.resourceName} → ${target.code} (${target.name})`,
      status: 'MODIFIED' as const
    };

    setCurrentRecommendation(modifiedRec);

    // Update resource
    setResources((prev) =>
      prev.map((r) =>
        r.id === modifiedRec.resourceId
          ? { ...r, status: 'DEPLOYED', assignedZoneId: target.id }
          : r
      )
    );

    const logEntry: DecisionLogEntry = {
      id: `dec-${Date.now()}`,
      timestamp: '15:47',
      situation: 'Operator redirected resource due to tactical reassessment',
      recommendation: currentRecommendation.action,
      reason: `Operator reassigned target from ${currentRecommendation.zoneName} to ${target.name}`,
      operatorDecision: 'MODIFIED',
      operatorNotes: notes || `Re-routed to ${target.name} per tactical review`,
      result: `${currentRecommendation.resourceName} diverted to ${target.name}`,
      impactMetric: 'Operator tactical override recorded'
    };

    setDecisionLog((prev) => [logEntry, ...prev]);

    setActiveAlert({
      id: `alert-${Date.now()}`,
      title: 'RECOMMENDATION MODIFIED',
      message: `Resource allocation diverted to ${target.name}. Log updated.`,
      timestamp: '15:47',
      type: 'INFO'
    });
  }, [currentRecommendation, selectedZone, zones]);

  // Reject Recommendation
  const rejectRecommendation = useCallback((reason: string) => {
    if (!currentRecommendation) return;

    const rejectedRec = { ...currentRecommendation, status: 'REJECTED' as const };
    setCurrentRecommendation(rejectedRec);

    const logEntry: DecisionLogEntry = {
      id: `dec-${Date.now()}`,
      timestamp: '15:48',
      situation: `${rejectedRec.zoneName} recommendation rejected by operator`,
      recommendation: rejectedRec.action,
      reason: reason || 'Operator determined field constraints preclude dispatch at this time',
      operatorDecision: 'REJECTED',
      operatorNotes: reason,
      result: 'Resource held in reserve at base station. System re-evaluating priorities.',
      impactMetric: 'Zero resource consumption; alternate candidate evaluated'
    };

    setDecisionLog((prev) => [logEntry, ...prev]);

    setActiveAlert({
      id: `alert-${Date.now()}`,
      title: 'RECOMMENDATION REJECTED',
      message: 'Operator rejected dispatch recommendation. Decision logged into audit trail.',
      timestamp: '15:48',
      type: 'WARNING'
    });
  }, [currentRecommendation]);

  // Simulate Road Block Event (e.g. NH-27 Arterial Bypass blocked by flood breach!)
  const simulateRoadBlockEvent = useCallback(() => {
    setNh27Blocked(true);

    // Update roads in state
    setRoads((prev) =>
      prev.map((r) =>
        r.id === 'road-nh27-main'
          ? {
              ...r,
              status: 'BLOCKED',
              inundationDepthCm: 110,
              accessibilityPercent: 0
            }
          : r
      )
    );

    // Trigger dynamic warning alert with replanning required!
    setActiveAlert({
      id: `alert-roadblock-${Date.now()}`,
      title: 'CONDITIONS CHANGED — NH-27 BLOCKED',
      message: 'CRITICAL ALERT: NH-27 Arterial Bypass breached at km 6.8 (110cm inundation). Route A is impassable. Replanning required!',
      timestamp: '15:49',
      type: 'CRITICAL',
      requiresReplanning: true
    });
  }, []);

  // Run Replanning
  const runReplanning = useCallback(() => {
    setIsOptimizing(true);
    setTimeout(() => {
      const res = runAllocationOptimization(zones, resources, roads, true);
      setOptimizationResult(res);

      const zoneC = zones.find((z) => z.id === 'zone-c') || zones[0];
      const newRec = generatePrimaryRecommendation(
        zoneC,
        resources.filter((r) => r.status === 'AVAILABLE'),
        true
      );
      setCurrentRecommendation(newRec);

      setIsOptimizing(false);

      const logEntry: DecisionLogEntry = {
        id: `dec-${Date.now()}`,
        timestamp: '15:50',
        situation: 'NH-27 Arterial Bypass breached; primary corridor inaccessible',
        recommendation: 'Switch transit corridor to Route B (Ring Road East Link); adjust ETA to 24 min',
        reason: 'Automated replanning identified optimal alternate path with zero flooded segments',
        operatorDecision: 'ACCEPTED',
        operatorNotes: 'Replanning plan confirmed by incident commander.',
        result: 'All dispatched units instructed to take Ring Road East detour immediately.',
        impactMetric: 'Zero vehicle stranding; uninterrupted patient transit'
      };

      setDecisionLog((prev) => [logEntry, ...prev]);

      setActiveAlert({
        id: `alert-replan-${Date.now()}`,
        title: 'REPLANNING COMPLETE',
        message: 'New operational plan generated. Route B (Ring Road East) designated as primary accessible corridor.',
        timestamp: '15:50',
        type: 'SUCCESS',
        requiresReplanning: false
      });
    }, 700);
  }, [zones, resources, roads]);

  // Apply Scenario Preset
  const applyScenarioPreset = useCallback((presetId: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    setCurrentScenarioId(preset.id);
    setCurrentScenarioName(`Varuna District Flood — ${preset.name}`);
    setRainfallMultiplier(preset.rainfallMultiplier);
    setWaterLevelOffset(preset.waterLevelAdjustmentM);
    setIncidentMultiplier(preset.incidentRateMultiplier);

    if (preset.roadDisruptionLevel === 'CRITICAL') {
      setNh27Blocked(true);
      setRoads((prev) =>
        prev.map((r) =>
          r.id === 'road-nh27-main'
            ? { ...r, status: 'BLOCKED', accessibilityPercent: 0 }
            : r
        )
      );
    } else {
      setNh27Blocked(false);
      setRoads(INITIAL_ROADS);
    }

    setActiveAlert({
      id: `alert-preset-${Date.now()}`,
      title: 'SCENARIO LOADED',
      message: `Applied scenario preset: "${preset.name}". All zone priorities, gaps, and forecasts recomputed.`,
      timestamp: '15:51',
      type: 'INFO'
    });
  }, []);

  // Update Condition Sliders directly
  const updateConditionSliders = useCallback(
    (params: {
      rainfallMultiplier?: number;
      waterLevelOffset?: number;
      incidentMultiplier?: number;
      resourceAvailabilityPercent?: number;
    }) => {
      if (params.rainfallMultiplier !== undefined) setRainfallMultiplier(params.rainfallMultiplier);
      if (params.waterLevelOffset !== undefined) setWaterLevelOffset(params.waterLevelOffset);
      if (params.incidentMultiplier !== undefined) setIncidentMultiplier(params.incidentMultiplier);
    },
    []
  );

  // Update Flood Simulation Inputs (Heavy Rainfall, Dam Release, Reservoir %, Drainage Leak)
  const updateFloodInputs = useCallback((inputs: Partial<FloodSimulationInputs>) => {
    setFloodInputs((prev) => ({ ...prev, ...inputs }));
  }, []);

  // Apply dedicated Flood Simulation Preset
  const applyFloodPreset = useCallback((presetId: string) => {
    const preset = FLOOD_SIMULATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    setFloodInputs(preset.inputs);
    setCurrentScenarioName(`Flood Simulation — ${preset.name}`);

    // Update general rainfall and water levels to match
    setRainfallMultiplier(preset.inputs.heavyRainfallMmHr / 65);
    setWaterLevelOffset((preset.inputs.damReleaseCusecs / 40000) * 1.8);

    setActiveAlert({
      id: `flood-preset-${Date.now()}`,
      title: `HYDROLOGY PRESET: ${preset.name.toUpperCase()}`,
      message: `${preset.description} (Rain: ${preset.inputs.heavyRainfallMmHr} mm/hr, Dam: ${preset.inputs.damReleaseCusecs.toLocaleString()} cfs, Reservoir: ${preset.inputs.reservoirStoragePercent}%, Drainage Leak: ${preset.inputs.drainageLeakPercent}%)`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: preset.inputs.damReleaseCusecs > 35000 ? 'CRITICAL' : 'WARNING',
      requiresReplanning: true
    });
  }, []);

  // Run Hydrology Simulation model execution
  const runHydrologySimulation = useCallback(() => {
    const telemetry = calculateHydrologicalTelemetry(floodInputs);
    const logEntry: DecisionLogEntry = {
      id: `dec-hydro-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      situation: `Compound flood simulation executed: Rain ${floodInputs.heavyRainfallMmHr} mm/hr, Dam release ${floodInputs.damReleaseCusecs.toLocaleString()} cusecs, Reservoir at ${floodInputs.reservoirStoragePercent}%, Drainage leak ${floodInputs.drainageLeakPercent}%.`,
      recommendation: `Hydrological Status: ${telemetry.statusLabel}. River stage estimated at ${telemetry.riverStageMeters.toFixed(2)}m with ${telemetry.totalInundatedSqKm} km² district inundation and ${telemetry.populationAtSevereRisk.toLocaleString()} residents at risk.`,
      reason: `Multi-input hydrological convergence model calculated peak river velocity of ${telemetry.riverVelocityMs} m/s and drainage backflow rate of ${telemetry.drainageBackflowM3s} m³/s.`,
      operatorDecision: 'ACCEPTED',
      operatorNotes: 'Automated hydrological simulation sweep completed; dynamic road inundation and bridge clearances re-evaluated across Varuna District.',
      result: `${telemetry.inundatedRoadsCount} road corridors inundated; ${telemetry.criticalFacilitiesAtRisk} critical healthcare & relief facilities at hazard risk.`,
      impactMetric: `Compound flood risk status updated to ${telemetry.statusLabel}; ${telemetry.damGatesOpen} dam radial gates active.`
    };

    setDecisionLog((prev) => [logEntry, ...prev]);

    setActiveAlert({
      id: `hydro-sim-${Date.now()}`,
      title: 'COMPOUND FLOOD SIMULATION EXECUTED',
      message: `Hydrology recomputed: Dam discharge ${floodInputs.damReleaseCusecs.toLocaleString()} cusecs + ${floodInputs.heavyRainfallMmHr} mm/hr precipitation with ${floodInputs.drainageLeakPercent}% drainage leak. Inundation extent: ${telemetry.totalInundatedSqKm} km² (${telemetry.statusLabel}).`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: telemetry.statusLabel === 'EXTREME_DISASTER' || telemetry.statusLabel === 'HIGH_FLOOD' ? 'CRITICAL' : 'WARNING',
      requiresReplanning: true
    });

    if (backendConnected) {
      simulationApi
        .start({
          scenario_id: 'E3',
          rainfall_peak_mm_hr: floodInputs.heavyRainfallMmHr,
          dam_release_cusecs: floodInputs.damReleaseCusecs,
          initial_reservoir_pct: floodInputs.reservoirStoragePercent,
          drainage_blockage_pct: floodInputs.drainageLeakPercent
        })
        .then(async (started) => {
          setBackendSimulationId(started.simulation_id);
          const stepped = await simulationApi.step(started.simulation_id, 6);
          await syncFromBackend(started.simulation_id, stepped);
        })
        .catch(() => {});
    }
  }, [floodInputs, backendConnected, syncFromBackend]);

  // Incident Actions
  const acknowledgeIncident = useCallback((incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId && inc.status === 'NEW'
          ? { ...inc, status: 'ACKNOWLEDGED' as IncidentStatus }
          : inc
      )
    );
  }, []);

  const resolveIncident = useCallback((incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? { ...inc, status: 'RESOLVED' as IncidentStatus }
          : inc
      )
    );
  }, []);

  const assignResourceToIncident = useCallback((incidentId: string, resourceId: string) => {
    const res = resources.find((r) => r.id === resourceId);
    if (!res) return;

    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: 'ASSIGNED' as IncidentStatus,
              assignedResourceId: res.id,
              assignedResourceName: res.callsign
            }
          : inc
      )
    );

    setResources((prev) =>
      prev.map((r) =>
        r.id === resourceId
          ? { ...r, status: 'DEPLOYED', assignedIncidentId: incidentId }
          : r
      )
    );
  }, [resources]);

  const dismissAlert = useCallback(() => {
    setActiveAlert(null);
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  const resetSimulation = useCallback(() => {
    setRoads(INITIAL_ROADS);
    setNh27Blocked(false);
    setRainfallMultiplier(1.0);
    setWaterLevelOffset(0.0);
    setIncidentMultiplier(1.0);
    setCurrentScenarioId('preset-severe-flood');
    setCurrentScenarioName('Varuna District Flood — Scenario 01');
    setIncidents(INITIAL_INCIDENTS);
    setResources(INITIAL_RESOURCES);
    setSelectedZoneId('zone-c');
    setActiveAlert(null);
    setLastUpdated('Reset to baseline');
    setDemoStep(0);
    if (backendConnected && backendSimulationId) {
      simulationApi
        .reset(backendSimulationId)
        .then((st) => syncFromBackend(backendSimulationId, st))
        .catch(() => {});
    }
  }, [backendConnected, backendSimulationId, syncFromBackend]);

  // Sim time code mapped to demo progression
  const timeCodes = ['T+00', 'T+05', 'T+10', 'T+12', 'T+14', 'T+16', 'T+17', 'T+18', 'T+22', 'T+23', 'T+25'];
  const simTimeCode = timeCodes[demoStep] || 'T+00';

  const timelineStages = useMemo(() => {
    return SIMULATION_TIMELINE_STAGES.map((s, idx) => {
      if (idx < demoStep) return { ...s, status: 'COMPLETED' as const };
      if (idx === demoStep) return { ...s, status: 'ACTIVE' as const };
      return { ...s, status: 'UPCOMING' as const };
    });
  }, [demoStep]);

  // Telemetry references
  const historicalWeather = HISTORICAL_WEATHER_OBSERVATIONS;
  const historicalWaterLevels = HISTORICAL_WATER_OBSERVATIONS;

  // Manual interactive event triggers
  const simulateIncidentSurge = useCallback(() => {
    setIncidentMultiplier((prev) => +(prev + 0.35).toFixed(2));
    setActiveAlert({
      id: `alert-surge-${Date.now()}`,
      title: 'INCIDENT SURGE DETECTED',
      message: '112 dispatch logs +35% surge in high-urgency distress calls across Eastern Lowlands & Central Basin.',
      timestamp: '15:52',
      type: 'WARNING'
    });
  }, []);

  const simulateWaterLevelRise = useCallback(() => {
    setWaterLevelOffset((prev) => +(prev + 0.6).toFixed(2));
    setActiveAlert({
      id: `alert-water-${Date.now()}`,
      title: 'HYDROLOGICAL SURGE',
      message: 'Varuna River gauge exceeds Danger Level by +0.6m. Embankment overtopping probability is now Critical (88%).',
      timestamp: '15:53',
      type: 'CRITICAL'
    });
  }, []);

  const simulateResourceShortage = useCallback(() => {
    setResources((prev) =>
      prev.map((r, idx) =>
        idx >= 4 && idx < 8 ? { ...r, status: 'MAINTENANCE' } : r
      )
    );
    setActiveAlert({
      id: `alert-shortage-${Date.now()}`,
      title: 'RESOURCE FLEET STRAIN',
      message: '4 emergency units flagged down for emergency repairs and fuel exhaustion in Sector 4 depot.',
      timestamp: '15:54',
      type: 'WARNING'
    });
  }, []);

  const escalateIncident = useCallback((incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? { ...inc, severity: 'CRITICAL', urgencyScore: Math.min(100, inc.urgencyScore + 20) }
          : inc
      )
    );
    setActiveAlert({
      id: `alert-esc-${Date.now()}`,
      title: 'INCIDENT ESCALATED',
      message: `Incident ${incidentId} reclassified as CRITICAL by field team report.`,
      timestamp: '15:55',
      type: 'WARNING'
    });
  }, []);

  const updateRoadStatus = useCallback((roadId: string, status: 'CLEAR' | 'CAUTION' | 'FLOODED' | 'BLOCKED', depthCm?: number) => {
    setRoads((prev) =>
      prev.map((r) =>
        r.id === roadId
          ? {
              ...r,
              status,
              inundationDepthCm: depthCm !== undefined ? depthCm : (status === 'BLOCKED' ? 100 : status === 'FLOODED' ? 50 : status === 'CAUTION' ? 20 : 0),
              accessibilityPercent: status === 'BLOCKED' ? 0 : status === 'FLOODED' ? 40 : status === 'CAUTION' ? 75 : 100
            }
          : r
      )
    );
  }, []);

  // Step-by-step navigation through the 11 simulation stages
  const stepTargetTabs: Record<number, string> = {
    0: 'overview',
    1: 'situation',
    2: 'priority',
    3: 'forecast',
    4: 'resources',
    5: 'allocation',
    6: 'routes',
    7: 'overview',
    8: 'routes',
    9: 'routes',
    10: 'decisions'
  };

  const nextDemoEvent = useCallback(() => {
    setDemoStep((prev) => {
      const next = Math.min(10, prev + 1);
      const targetTab = stepTargetTabs[next] || 'overview';
      setActiveTab(targetTab);

      // Trigger automatic state transitions matching narrative
      if (next === 2) {
        setSelectedZoneId('zone-c');
      } else if (next === 8) {
        simulateRoadBlockEvent();
      } else if (next === 9) {
        runReplanning();
      }

      return next;
    });
  }, [stepTargetTabs, simulateRoadBlockEvent, runReplanning]);

  const prevDemoEvent = useCallback(() => {
    setDemoStep((prev) => {
      const next = Math.max(0, prev - 1);
      const targetTab = stepTargetTabs[next] || 'overview';
      setActiveTab(targetTab);
      return next;
    });
  }, [stepTargetTabs]);

  // Demo walkthrough controls
  const startDemo = useCallback(() => {
    setShowDemoModal(true);
    setDemoStep(0);
  }, []);

  const closeDemo = useCallback(() => {
    setShowDemoModal(false);
  }, []);

  // Mission Replay Handlers
  const jumpToReplaySnapshot = useCallback((index: number) => {
    setReplayIndex(Math.max(0, Math.min(snapshots.length - 1, index)));
  }, [snapshots.length]);

  const nextReplayStep = useCallback(() => {
    setReplayIndex((prev) => Math.min(snapshots.length - 1, prev + 1));
  }, [snapshots.length]);

  const prevReplayStep = useCallback(() => {
    setReplayIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const toggleReplayPlay = useCallback(() => {
    setReplayIsPlaying((prev) => !prev);
  }, []);

  const forkFromReplay = useCallback(() => {
    const snap = snapshots[replayIndex];
    if (!snap) return;
    setRoads(snap.roads);
    setNh27Blocked(snap.nh27Blocked);
    setRainfallMultiplier(snap.rainfallMultiplier);
    setWaterLevelOffset(snap.waterLevelOffset);
    setIncidentMultiplier(snap.incidentMultiplier);
    setResources(snap.resources);
    setIncidents(snap.incidents);
    setSelectedZoneId(snap.selectedZoneId);
    setCurrentRecommendation(snap.recommendation);
    setDecisionLog(snap.decisionLog);
    setCurrentMode('LIVE_COMMAND');
    setActiveAlert({
      id: `fork-${Date.now()}`,
      title: `LIVE CONTROL FORKED AT ${snap.simTimeCode}`,
      message: `Resumed active operations at: "${snap.title}". All telemetry, fleet positions, and road states restored.`,
      timestamp: snap.clockTime,
      type: 'SUCCESS'
    });
  }, [snapshots, replayIndex]);

  // Unified Event Injection Engine (Step 2)
  const triggerSimulationEvent = useCallback(
    (
      eventKey:
        | 'CLOUDBURST'
        | 'RIVER_BREACH'
        | 'ROAD_BLOCK'
        | 'ROAD_BLOCK_NH27'
        | 'FLEET_STRAIN'
        | 'RESOURCE_SHORTAGE'
        | 'DEMAND_SURGE'
        | 'REPLAN'
    ) => {
      if (eventKey === 'CLOUDBURST') {
        setRainfallMultiplier((prev) => +(prev + 0.35).toFixed(2));
        setActiveAlert({
          id: `evt-cloudburst-${Date.now()}`,
          title: 'RADAR INFLUX: MONSOON CLOUDBURST',
          message: 'Doppler radar reflectivity spikes to 54 dBZ. Surface runoff intensity increases +35% across eastern catchment.',
          timestamp: '15:52',
          type: 'WARNING'
        });
      } else if (eventKey === 'RIVER_BREACH') {
        setWaterLevelOffset((prev) => +(prev + 0.6).toFixed(2));
        setActiveAlert({
          id: `evt-river-${Date.now()}`,
          title: 'CWC TELEMETRY: RIVER OVERFLOW',
          message: 'Varuna gauge exceeds Danger Level by +0.6m. Embankment overtopping probability reaches Critical.',
          timestamp: '15:53',
          type: 'CRITICAL'
        });
      } else if (eventKey === 'ROAD_BLOCK' || eventKey === 'ROAD_BLOCK_NH27') {
        simulateRoadBlockEvent();
      } else if (eventKey === 'FLEET_STRAIN' || eventKey === 'RESOURCE_SHORTAGE') {
        simulateResourceShortage();
      } else if (eventKey === 'DEMAND_SURGE') {
        simulateIncidentSurge();
      } else if (eventKey === 'REPLAN') {
        runReplanning();
      }
    },
    [simulateRoadBlockEvent, simulateResourceShortage, simulateIncidentSurge, runReplanning]
  );

  // Auto-advance for Mission Replay playback
  useEffect(() => {
    if (!replayIsPlaying || currentMode !== 'MISSION_REPLAY') return;
    const intervalMs = Math.round(2600 / replaySpeed);
    const timer = setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= snapshots.length - 1) {
          setReplayIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [replayIsPlaying, currentMode, replaySpeed, snapshots.length]);

  // Effective values: in Mission Replay, components view the historical snapshot;
  // in Live Command, they view live operational state!
  const effectiveZones = currentMode === 'MISSION_REPLAY' ? activeSnapshot.zones : zones;
  const effectiveResources = currentMode === 'MISSION_REPLAY' ? activeSnapshot.resources : resources;
  const effectiveIncidents = currentMode === 'MISSION_REPLAY' ? activeSnapshot.incidents : incidents;
  const effectiveRoads = currentMode === 'MISSION_REPLAY' ? activeSnapshot.roads : roads;
  const effectiveRoutes = currentMode === 'MISSION_REPLAY' ? activeSnapshot.activeRoutes : activeRoutes;
  const effectiveRecommendation = currentMode === 'MISSION_REPLAY' ? activeSnapshot.recommendation : currentRecommendation;
  const effectiveDecisionLog = currentMode === 'MISSION_REPLAY' ? activeSnapshot.decisionLog : decisionLog;
  const effectiveKpis = currentMode === 'MISSION_REPLAY' ? activeSnapshot.kpis : kpis;
  const effectiveSimTimeCode = currentMode === 'MISSION_REPLAY' ? activeSnapshot.simTimeCode : simTimeCode;
  const effectiveSimulationTime = currentMode === 'MISSION_REPLAY' ? activeSnapshot.clockTime : simulationTime;
  const effectiveNh27Blocked = currentMode === 'MISSION_REPLAY' ? activeSnapshot.nh27Blocked : nh27Blocked;
  const effectiveSelectedZone = currentMode === 'MISSION_REPLAY'
    ? (activeSnapshot.zones.find((z) => z.id === selectedZoneId) || activeSnapshot.zones[0])
    : selectedZone;

  return (
    <SimulationContext.Provider
      value={{
        currentMode,
        setSimulationMode: setCurrentMode,
        snapshots,
        activeSnapshot,
        replayIndex,
        setReplayIndex,
        replayIsPlaying,
        replaySpeed,
        setReplaySpeed,
        toggleReplayPlay,
        nextReplayStep,
        prevReplayStep,
        jumpToReplaySnapshot,
        forkFromReplay,
        triggerSimulationEvent,
        zones: effectiveZones,
        hospitals,
        shelters,
        resources: effectiveResources,
        incidents: effectiveIncidents,
        roads: effectiveRoads,
        weatherSignals,
        forecastSeries,
        decisionLog: effectiveDecisionLog,
        priorityWeights,
        selectedZone: effectiveSelectedZone,
        selectedZoneId,
        selectedIncident,
        activeTab,
        isPaused,
        simulationTime: effectiveSimulationTime,
        lastUpdated,
        currentScenarioName,
        currentScenarioId,
        nh27Blocked: effectiveNh27Blocked,
        activeAlert,
        currentRecommendation: effectiveRecommendation,
        optimizationResult,
        isOptimizing,
        backendConnected,
        backendHealth,
        backendLoading,
        backendSimulationId,
        backendState,
        backendRisk,
        backendDispatch,
        backendError,
        stepBackendSimulation,
        startBackendScenario,
        activeRoutes: effectiveRoutes,
        showIntroModal,
        showDemoModal,
        demoStep,
        showPresentationMode,
        simTimeCode: effectiveSimTimeCode,
        timelineStages,
        historicalWeather,
        historicalWaterLevels,
        warehouses,
        bridges,
        drainageNodes,
        floodInputs,
        hydrologicalTelemetry,
        kpis: effectiveKpis,
        selectZone,
        selectIncident,
        setActiveTab,
        setPriorityWeights,
        applyScenarioPreset,
        updateFloodInputs,
        applyFloodPreset,
        runHydrologySimulation,
        updateConditionSliders,
        runOptimization,
        acceptRecommendation,
        modifyRecommendation,
        rejectRecommendation,
        simulateRoadBlockEvent,
        runReplanning,
        simulateIncidentSurge,
        simulateWaterLevelRise,
        simulateResourceShortage,
        escalateIncident,
        updateRoadStatus,
        acknowledgeIncident,
        resolveIncident,
        assignResourceToIncident,
        dismissAlert,
        togglePause,
        resetSimulation,
        startDemo,
        nextDemoEvent,
        prevDemoEvent,
        setDemoStep,
        closeDemo,
        setShowIntroModal,
        setShowPresentationMode,
        twinSimState,
        startTwinSim,
        pauseTwinSim,
        resumeTwinSim,
        resetTwinSim,
        stepTwinSim,
        setTwinSimSpeed,
        selectTwinScenario,
        updateTwinEnvControls
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
};

export const useSimulation = (): SimulationContextType => {
  const context = useContext(SimulationContext);
  if (!context) {
    throw new Error('useSimulation must be used within a SimulationProvider');
  }
  return context;
};
