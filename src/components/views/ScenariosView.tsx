import React, { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { SCENARIO_PRESETS } from '../../data/mockData';
import { FLOOD_SIMULATION_PRESETS } from '../../simulation/hydrology';
import {
  Sliders,
  Play,
  RotateCcw,
  CloudRain,
  Waves,
  AlertTriangle,
  Layers,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  HelpCircle,
  Droplets,
  Gauge,
  Activity,
  ArrowRight,
  TrendingUp,
  Flame,
  ShieldAlert,
  Zap,
  Building2
} from 'lucide-react';

export const ScenariosView: React.FC = () => {
  const {
    currentScenarioId,
    applyScenarioPreset,
    updateConditionSliders,
    zones,
    kpis,
    resetSimulation,
    floodInputs,
    hydrologicalTelemetry,
    updateFloodInputs,
    applyFloodPreset,
    runHydrologySimulation,
    bridges,
    drainageNodes
  } = useSimulation();

  const [rainfallVal, setRainfallVal] = useState(1.0);
  const [waterVal, setWaterVal] = useState(0.0);
  const [incidentVal, setIncidentVal] = useState(1.0);
  const [isSimulating, setIsSimulating] = useState(false);

  const handleSliderChange = (type: 'rain' | 'water' | 'incident', val: number) => {
    if (type === 'rain') {
      setRainfallVal(val);
      updateConditionSliders({ rainfallMultiplier: val });
    } else if (type === 'water') {
      setWaterVal(val);
      updateConditionSliders({ waterLevelOffset: val });
    } else {
      setIncidentVal(val);
      updateConditionSliders({ incidentMultiplier: val });
    }
  };

  const handleRunFloodSimulation = () => {
    setIsSimulating(true);
    runHydrologySimulation();
    setTimeout(() => {
      setIsSimulating(false);
    }, 600);
  };

  const currentPreset = SCENARIO_PRESETS.find((p) => p.id === currentScenarioId) || SCENARIO_PRESETS[0];

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-[#070b14] text-slate-200 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <h1 className="text-xl font-mono font-black text-white uppercase tracking-wider">
              VARUNA FLOOD SCENARIO SIMULATOR & PARAMETRIC TESTING
            </h1>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Compound hydrological modeling &bull; Heavy Rainfall + Dam Release + Reservoir Storage + Drainage Leak Inputs
          </p>
        </div>

        <button
          onClick={resetSimulation}
          className="px-3.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition flex items-center gap-1.5 text-xs self-start sm:self-auto cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset to Baseline</span>
        </button>
      </div>

      {/* 1. PRIMARY COMPOUND FLOOD SIMULATION DECK (User Core Request) */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900/90 to-cyan-950/40 border-2 border-cyan-500/60 rounded-xl p-5 shadow-2xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-cyan-500/30 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-cyan-950/80 border border-cyan-400/40 text-cyan-300 shadow-inner">
              <Waves className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white uppercase tracking-wider text-sm">
                  Compound Flood Simulation Engine (SWMM / 2D Hydro)
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-black tracking-wide uppercase ${
                    hydrologicalTelemetry.statusLabel === 'EXTREME_DISASTER'
                      ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                      : hydrologicalTelemetry.statusLabel === 'HIGH_FLOOD'
                      ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40'
                      : hydrologicalTelemetry.statusLabel === 'WARNING'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                  }`}
                >
                  Status: {hydrologicalTelemetry.statusLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">
                Simulates Varuna District water surface elevations, river hydraulics, dam release, and urban storm sewer backflows.
              </p>
            </div>
          </div>

          <button
            onClick={handleRunFloodSimulation}
            disabled={isSimulating}
            className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 transition cursor-pointer self-start md:self-auto disabled:opacity-60"
          >
            {isSimulating ? (
              <Activity className="w-4 h-4 animate-spin text-slate-950" />
            ) : (
              <Play className="w-4 h-4 fill-slate-950 text-slate-950" />
            )}
            <span>{isSimulating ? 'Computing Hydro...' : 'Run Flood Simulation'}</span>
          </button>
        </div>

        {/* 4 Major Input Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Input 1: Heavy Rainfall */}
          <div className="bg-slate-950/80 border border-cyan-900/40 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                <CloudRain className="w-4 h-4 text-cyan-400" />
                <span>Heavy Rainfall</span>
              </span>
              <span className="text-cyan-300 font-black text-xs px-2 py-0.5 rounded bg-cyan-950 border border-cyan-800/60">
                {floodInputs.heavyRainfallMmHr} mm/hr
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="250"
              step="5"
              value={floodInputs.heavyRainfallMmHr}
              onChange={(e) => updateFloodInputs({ heavyRainfallMmHr: parseInt(e.target.value, 10) })}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-sans">
              <span>20 (Shower)</span>
              <span className="text-amber-400/90 font-mono">100+ (Severe)</span>
              <span className="text-rose-400/90 font-mono">200+ (Cloudburst)</span>
            </div>
            <div className="text-[10px] text-slate-400 bg-slate-900/60 p-2 rounded border border-slate-800/80">
              Runoff Coefficient: <strong className="text-cyan-300">0.82</strong> (high saturation)
            </div>
          </div>

          {/* Input 2: Dam Release */}
          <div className="bg-slate-950/80 border border-blue-900/40 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-blue-400" />
                <span>Dam Release</span>
              </span>
              <span className="text-blue-300 font-black text-xs px-2 py-0.5 rounded bg-blue-950 border border-blue-800/60">
                {floodInputs.damReleaseCusecs.toLocaleString()} cfs
              </span>
            </div>
            <input
              type="range"
              min="5000"
              max="90000"
              step="1000"
              value={floodInputs.damReleaseCusecs}
              onChange={(e) => updateFloodInputs({ damReleaseCusecs: parseInt(e.target.value, 10) })}
              className="w-full accent-blue-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-sans">
              <span>5K (Sluice)</span>
              <span className="text-amber-400/90 font-mono">35K (Warning)</span>
              <span className="text-rose-400/90 font-mono">75K+ (Max)</span>
            </div>
            <div className="text-[10px] text-slate-400 bg-slate-900/60 p-2 rounded border border-slate-800/80 flex items-center justify-between">
              <span>Active Radial Gates:</span>
              <strong className="text-blue-300 font-mono">{hydrologicalTelemetry.damGatesOpen} of 6 Open</strong>
            </div>
          </div>

          {/* Input 3: Reservoir Condition */}
          <div className="bg-slate-950/80 border border-indigo-900/40 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-indigo-400" />
                <span>Reservoir Storage</span>
              </span>
              <span
                className={`font-black text-xs px-2 py-0.5 rounded border ${
                  floodInputs.reservoirStoragePercent > 100
                    ? 'bg-rose-950 text-rose-300 border-rose-800'
                    : 'bg-indigo-950 text-indigo-300 border-indigo-800/60'
                }`}
              >
                {floodInputs.reservoirStoragePercent}% FRL
              </span>
            </div>
            <input
              type="range"
              min="50"
              max="115"
              step="1"
              value={floodInputs.reservoirStoragePercent}
              onChange={(e) => updateFloodInputs({ reservoirStoragePercent: parseInt(e.target.value, 10) })}
              className="w-full accent-indigo-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-sans">
              <span>50% (Normal)</span>
              <span className="text-amber-400/90 font-mono">90% (Danger)</span>
              <span className="text-rose-400/90 font-mono">100%+ (Overtopping)</span>
            </div>
            <div className="text-[10px] text-slate-400 bg-slate-900/60 p-2 rounded border border-slate-800/80 flex items-center justify-between">
              <span>Crest Head Level:</span>
              <strong className="text-indigo-300 font-mono">{hydrologicalTelemetry.reservoirLevelM} m MSL</strong>
            </div>
          </div>

          {/* Input 4: Drainage Leak & Sluice Failure */}
          <div className="bg-slate-950/80 border border-amber-900/40 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 text-xs flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Drainage Leak / Breach</span>
              </span>
              <span
                className={`font-black text-xs px-2 py-0.5 rounded border ${
                  floodInputs.drainageLeakPercent > 50
                    ? 'bg-rose-950 text-rose-300 border-rose-800'
                    : 'bg-amber-950 text-amber-300 border-amber-800/60'
                }`}
              >
                {floodInputs.drainageLeakPercent}% Failure
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={floodInputs.drainageLeakPercent}
              onChange={(e) => updateFloodInputs({ drainageLeakPercent: parseInt(e.target.value, 10) })}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-sans">
              <span>0% (Tight Seals)</span>
              <span className="text-amber-400/90 font-mono">40% (Seepage)</span>
              <span className="text-rose-400/90 font-mono">80%+ (Flap Breach)</span>
            </div>
            <div className="text-[10px] text-slate-400 bg-slate-900/60 p-2 rounded border border-slate-800/80 flex items-center justify-between">
              <span>Backflow Surge:</span>
              <strong className="text-amber-300 font-mono">
                {hydrologicalTelemetry.drainageBackflowM3s > 0
                  ? `+${hydrologicalTelemetry.drainageBackflowM3s} m³/s`
                  : '0 m³/s (Contained)'}
              </strong>
            </div>
          </div>
        </div>

        {/* Live Hydrological Telemetry Readout Grid */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between text-xs border-b border-slate-800/80 pb-2">
            <span className="font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>Simulated Hydrological Telemetry & Impact Projection</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">VARUNAPUR GAUGE #VG-01</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 text-center">
            <div className="bg-slate-900/90 p-3 rounded border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase block">River Crest Stage</span>
              <div
                className={`text-xl font-black mt-1 font-mono ${
                  hydrologicalTelemetry.riverStageMeters >= 5.0
                    ? 'text-rose-400'
                    : hydrologicalTelemetry.riverStageMeters >= 4.2
                    ? 'text-amber-400'
                    : 'text-cyan-300'
                }`}
              >
                {hydrologicalTelemetry.riverStageMeters.toFixed(2)} m
              </div>
              <span className="text-[9px] text-slate-500 mt-0.5 block">Warning: 4.2m | Danger: 5.0m</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase block">River Velocity</span>
              <div className="text-xl font-black mt-1 font-mono text-blue-300">
                {hydrologicalTelemetry.riverVelocityMs.toFixed(1)} m/s
              </div>
              <span className="text-[9px] text-slate-500 mt-0.5 block">Scour risk threshold: 3.5 m/s</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase block">Total Inundation</span>
              <div className="text-xl font-black mt-1 font-mono text-cyan-400">
                {hydrologicalTelemetry.totalInundatedSqKm} km²
              </div>
              <span className="text-[9px] text-slate-500 mt-0.5 block">Across 12 district zones</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase block">Population At Risk</span>
              <div className="text-xl font-black mt-1 font-mono text-rose-300">
                {hydrologicalTelemetry.populationAtSevereRisk.toLocaleString()}
              </div>
              <span className="text-[9px] text-slate-500 mt-0.5 block">Immediate evacuation flag</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase block">Submerged Roads</span>
              <div className="text-xl font-black mt-1 font-mono text-amber-400">
                {hydrologicalTelemetry.inundatedRoadsCount}
              </div>
              <span className="text-[9px] text-slate-500 mt-0.5 block">Corridors compromised</span>
            </div>

            <div className="bg-slate-900/90 p-3 rounded border border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase block">Critical Facilities</span>
              <div className="text-xl font-black mt-1 font-mono text-purple-300">
                {hydrologicalTelemetry.criticalFacilitiesAtRisk}
              </div>
              <span className="text-[9px] text-slate-500 mt-0.5 block">Hospitals / Shelters at risk</span>
            </div>
          </div>
        </div>

        {/* Flood Presets Quick Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300 uppercase tracking-wider">
              Hydrological Preset Configurations
            </span>
            <span className="text-[10px] text-cyan-400">ONE-CLICK SCENARIO BENCHMARKS</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {FLOOD_SIMULATION_PRESETS.map((preset) => {
              const isActive =
                floodInputs.heavyRainfallMmHr === preset.inputs.heavyRainfallMmHr &&
                floodInputs.damReleaseCusecs === preset.inputs.damReleaseCusecs &&
                floodInputs.drainageLeakPercent === preset.inputs.drainageLeakPercent;

              return (
                <div
                  key={preset.id}
                  onClick={() => applyFloodPreset(preset.id)}
                  className={`p-3.5 rounded-lg border transition cursor-pointer flex flex-col justify-between ${
                    isActive
                      ? 'bg-cyan-950/70 border-cyan-400 ring-1 ring-cyan-400/50'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                        {preset.name}
                      </span>
                      {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-400 font-sans leading-relaxed line-clamp-2">
                      {preset.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span>🌧️ {preset.inputs.heavyRainfallMmHr}mm/h</span>
                    <span>🌊 {preset.inputs.damReleaseCusecs.toLocaleString()}cfs</span>
                    <span>💧 {preset.inputs.drainageLeakPercent}% leak</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. INFRASTRUCTURE DISTRIBUTION & SIMULATION SUMMARY */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-cyan-400" />
            <span className="font-bold text-white uppercase tracking-wider text-xs">
              Simulated Infrastructure Distribution (Varuna District)
            </span>
          </div>
          <span className="text-[10px] text-slate-400">ROADS &bull; DRAINAGE &bull; BRIDGES &bull; WAREHOUSES</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
          {/* Bridge Infrastructure */}
          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-300 font-bold">
              <span>Bridge Crossings ({bridges.length})</span>
              <span className="text-[10px] text-cyan-400">River Clearance</span>
            </div>
            <div className="space-y-2 text-[11px]">
              {bridges.map((br) => (
                <div key={br.id} className="p-2 rounded bg-slate-900/80 border border-slate-800 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-white">{br.name}</div>
                    <div className="text-[10px] text-slate-400">Crossing: {br.crossingFeature}</div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                        br.status === 'SUBMERGED' || br.status === 'CLOSED'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : br.status === 'CAUTION'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      }`}
                    >
                      {br.status} ({br.clearanceAboveWaterM.toFixed(1)}m clr)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Drainage Infrastructure */}
          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-300 font-bold">
              <span>City Drainage Nodes ({drainageNodes.length})</span>
              <span className="text-[10px] text-cyan-400">Pump / Sluice</span>
            </div>
            <div className="space-y-2 text-[11px]">
              {drainageNodes.slice(0, 3).map((dr) => (
                <div key={dr.id} className="p-2 rounded bg-slate-900/80 border border-slate-800 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-white">{dr.name}</div>
                    <div className="text-[10px] text-slate-400">Design: {dr.designCapacity} &bull; Flow: {dr.currentDischarge}</div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        dr.status === 'BACKFLOW_LEAK' || dr.status === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-400'
                          : dr.status === 'ELEVATED'
                          ? 'bg-amber-500/20 text-amber-400'
                          : 'bg-teal-500/20 text-teal-400'
                      }`}
                    >
                      {dr.status === 'BACKFLOW_LEAK' ? 'BACKFLOW LEAK' : dr.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Road Network Status */}
          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-300 font-bold">
              <span>Road Corridors & Inundation</span>
              <span className="text-[10px] text-cyan-400">Tactical Status</span>
            </div>
            <div className="space-y-2 text-[11px]">
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800 flex justify-between items-center">
                <div>
                  <div className="font-bold text-white">NH-27 Arterial Bypass</div>
                  <div className="text-[10px] text-slate-400">Connecting Zone A to Zone C</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  {hydrologicalTelemetry.riverStageMeters > 4.5 || floodInputs.drainageLeakPercent > 40
                    ? 'BLOCKED (KM 6.8)'
                    : 'CLEAR'}
                </span>
              </div>
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800 flex justify-between items-center">
                <div>
                  <div className="font-bold text-white">Ring Road East (R-04)</div>
                  <div className="text-[10px] text-slate-400">High-elevation bypass route</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  CLEAR (OPEN)
                </span>
              </div>
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800 flex justify-between items-center">
                <div>
                  <div className="font-bold text-white">River Bund Road (R-11)</div>
                  <div className="text-[10px] text-slate-400">Flank embankment road</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  {hydrologicalTelemetry.riverStageMeters > 3.8 ? 'INUNDATED (55cm)' : 'CAUTION'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Legacy General Parametric Sensitivity Sliders */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 shadow-lg space-y-5">
        <div className="border-b border-slate-800 pb-3 flex items-center justify-between">
          <div>
            <span className="font-bold text-white uppercase tracking-wider text-xs block">
              Continuous Parametric Adjustment
            </span>
            <span className="text-[11px] text-slate-400 font-sans">
              Drag sliders to dynamically perturb priority weights and incident growth rates in real-time.
            </span>
          </div>
          <span className="text-[11px] text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded border border-amber-500/20">
            Real-time Sensitivity Analysis
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          {/* Rainfall Intensity Slider */}
          <div className="space-y-2 bg-slate-950/60 p-4 rounded-lg border border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-1.5">
                <CloudRain className="w-4 h-4 text-cyan-400" />
                <span>Precipitation Multiplier</span>
              </span>
              <span className="text-cyan-400 font-bold">{rainfallVal.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.5"
              step="0.05"
              value={rainfallVal}
              onChange={(e) => handleSliderChange('rain', parseFloat(e.target.value))}
              className="w-full accent-cyan-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.5x (Drizzle)</span>
              <span>1.0x (Normal)</span>
              <span>2.5x (Cloudburst)</span>
            </div>
          </div>

          {/* Water Level Rise Slider */}
          <div className="space-y-2 bg-slate-950/60 p-4 rounded-lg border border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Waves className="w-4 h-4 text-blue-400" />
                <span>Hydrological Crest Offset</span>
              </span>
              <span className="text-blue-400 font-bold">+{waterVal.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min="-0.5"
              max="2.0"
              step="0.1"
              value={waterVal}
              onChange={(e) => handleSliderChange('water', parseFloat(e.target.value))}
              className="w-full accent-blue-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>-0.5m (Receding)</span>
              <span>0.0m (Baseline)</span>
              <span>+2.0m (Overtopping)</span>
            </div>
          </div>

          {/* Incident Surge Slider */}
          <div className="space-y-2 bg-slate-950/60 p-4 rounded-lg border border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Distress Call Surge Multiplier</span>
              </span>
              <span className="text-rose-400 font-bold">{incidentVal.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.5"
              step="0.1"
              value={incidentVal}
              onChange={(e) => handleSliderChange('incident', parseFloat(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.5x (Subdued)</span>
              <span>1.0x (Reported)</span>
              <span>2.5x (Catastrophic)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
