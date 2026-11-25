import React from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { DisasterMap } from '../map/DisasterMap';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  FastForward,
  RotateCcw,
  Compass,
  AlertTriangle,
  Brain,
  UserCheck,
  CheckCircle2,
  TrendingDown,
  Clock,
  Radio,
  ArrowRight,
  Sparkles,
  Layers,
  FileText
} from 'lucide-react';

export const MissionReplayView: React.FC = () => {
  const {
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
    forkFromReplay,
    setSimulationMode
  } = useSimulation();

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'DETECTION':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
      case 'PRIORITY':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'RESOURCE':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/40';
      case 'ROUTE':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
      case 'DISRUPTION':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse';
      case 'COMMAND':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      default:
        return 'bg-slate-500/20 text-slate-300 border-slate-500/40';
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#070b14] text-slate-200">
      {/* 1. Top Transport Scrubber Bar */}
      <div className="bg-[#0a0f1c] border-b border-slate-800/80 px-4 py-3 shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Controls & Transport */}
          <div className="flex items-center gap-2">
            <button
              onClick={prevReplayStep}
              disabled={replayIndex === 0}
              className="p-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-700 text-slate-200 transition cursor-pointer"
              title="Previous Milestone"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={toggleReplayPlay}
              className="px-3 py-2 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-900/40 transition cursor-pointer"
              title={replayIsPlaying ? 'Pause Mission Replay' : 'Play Mission Replay'}
            >
              {replayIsPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-white" />
                  <span>PAUSE</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>AUTOPLAY</span>
                </>
              )}
            </button>

            <button
              onClick={nextReplayStep}
              disabled={replayIndex === snapshots.length - 1}
              className="p-2 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-700 text-slate-200 transition cursor-pointer"
              title="Next Milestone"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            {/* Playback Speed Toggles */}
            <div className="flex items-center bg-slate-900 rounded border border-slate-800 p-0.5 ml-2">
              {([1, 2, 4] as const).map((spd) => (
                <button
                  key={spd}
                  onClick={() => setReplaySpeed(spd)}
                  className={`px-2 py-1 text-[11px] font-mono rounded cursor-pointer transition ${
                    replaySpeed === spd
                      ? 'bg-cyan-500/30 text-cyan-300 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-slate-800 mx-1 hidden sm:block" />

            {/* Current Snapshot Stamp */}
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded">
              <span className="text-xs font-mono text-cyan-400 font-bold">{activeSnapshot.simTimeCode}</span>
              <span className="text-slate-600">|</span>
              <span className="text-xs font-mono text-slate-300">{activeSnapshot.clockTime} IST</span>
              <span className="text-slate-600">|</span>
              <span className="text-[11px] text-slate-400 font-sans hidden md:inline">
                Step {replayIndex + 1} of {snapshots.length}
              </span>
            </div>
          </div>

          {/* Quick Fork Button */}
          <div className="flex items-center gap-2">
            <button
              onClick={forkFromReplay}
              className="px-3 py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-mono text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="Resume Live Command operations at this exact point in time"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Resume Live Command from {activeSnapshot.simTimeCode}</span>
            </button>
          </div>
        </div>

        {/* Milestone Scrubber Line */}
        <div className="mt-3 pt-2 border-t border-slate-800/60">
          <div className="relative flex items-center justify-between">
            {/* Connecting line */}
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-slate-800 rounded z-0" />
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-gradient-to-r from-blue-500 to-cyan-400 rounded z-0 transition-all duration-300"
              style={{
                width: `${(replayIndex / (snapshots.length - 1)) * 100}%`
              }}
            />

            {/* Milestone Dots */}
            {snapshots.map((snap, idx) => {
              const isActive = idx === replayIndex;
              const isPast = idx < replayIndex;
              const isDisruption = snap.category === 'DISRUPTION';

              return (
                <button
                  key={snap.id}
                  onClick={() => setReplayIndex(idx)}
                  className={`relative z-10 flex flex-col items-center group cursor-pointer transition`}
                  title={`${snap.simTimeCode} (${snap.clockTime}) — ${snap.title}`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border-2 transition flex items-center justify-center ${
                      isActive
                        ? 'bg-cyan-400 border-white scale-125 shadow-lg shadow-cyan-400/50'
                        : isDisruption
                        ? 'bg-rose-500 border-rose-300 animate-pulse'
                        : isPast
                        ? 'bg-blue-600 border-blue-400'
                        : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {isActive && <div className="w-1.5 h-1.5 bg-slate-950 rounded-full" />}
                  </div>
                  <span
                    className={`text-[9px] font-mono mt-1 transition ${
                      isActive
                        ? 'text-cyan-300 font-bold'
                        : isDisruption
                        ? 'text-rose-400 font-semibold'
                        : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                  >
                    {snap.simTimeCode}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Main Content Split View */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        {/* Left 7 Columns: Real Simulation Disaster Map */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col border-r border-slate-800/80 relative">
          <div className="flex-1 relative overflow-hidden">
            <DisasterMap />
          </div>

          {/* Bottom Synchronized Telemetry Strip */}
          <div className="bg-[#080d1a] border-t border-slate-800/80 px-4 py-2 flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-4 text-slate-400">
              <span>Rainfall Mult: <strong className="text-slate-200">{activeSnapshot.rainfallMultiplier}x</strong></span>
              <span>River Offset: <strong className="text-slate-200">+{activeSnapshot.waterLevelOffset}m</strong></span>
              <span>Incident Mult: <strong className="text-slate-200">{activeSnapshot.incidentMultiplier}x</strong></span>
              <span>Roads Blocked: <strong className={activeSnapshot.nh27Blocked ? 'text-rose-400' : 'text-slate-200'}>
                {activeSnapshot.nh27Blocked ? 'NH-27 BLOCKED' : 'None'}
              </strong></span>
            </div>
            <div className="text-[11px] text-slate-500 hidden sm:block">
              Historical State Hash: {activeSnapshot.id}
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Milestone Deep Dive Briefing */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col overflow-y-auto bg-[#090e1b] p-4 space-y-4">
          {/* Milestone Header */}
          <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-lg shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase border ${getCategoryColor(
                  activeSnapshot.category
                )}`}
              >
                {activeSnapshot.category}
              </span>
              <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {activeSnapshot.clockTime} IST ({activeSnapshot.simTimeCode})
              </span>
            </div>

            <h2 className="text-lg font-bold text-white font-sans">{activeSnapshot.title}</h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">{activeSnapshot.description}</p>
          </div>

          {/* Key Situation Narrative */}
          <div className="bg-slate-900/60 border border-slate-800/80 p-3.5 rounded-lg space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-400 uppercase tracking-wider">
              <Radio className="w-3.5 h-3.5" />
              <span>Situation Ground Reality</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              {activeSnapshot.keyNarrative}
            </p>
          </div>

          {/* What CrisisGrid Calculated (Algorithmic Intelligence) */}
          <div className="bg-cyan-950/20 border border-cyan-800/40 p-3.5 rounded-lg space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-cyan-300 uppercase tracking-wider">
              <Brain className="w-3.5 h-3.5 text-cyan-400" />
              <span>Decision Intelligence Formulation</span>
            </div>
            <p className="text-xs text-cyan-100/90 leading-relaxed font-sans">
              {activeSnapshot.algorithmicInsight}
            </p>
          </div>

          {/* Human-in-the-Loop Operator Action */}
          <div className="bg-slate-900/70 border border-slate-800/90 p-3.5 rounded-lg space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Human Commander Authorization</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              {activeSnapshot.humanDecisionInsight}
            </p>
          </div>

          {/* Live Snapshot KPIs Delta */}
          <div className="bg-slate-900/90 border border-slate-800 p-3.5 rounded-lg">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-2">
              Synchronized Snapshot Metrics
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-950/80 border border-slate-800/80 p-2 rounded">
                <div className="text-[10px] text-slate-400 font-mono">Active Incidents</div>
                <div className="text-base font-mono font-bold text-amber-400">
                  {activeSnapshot.kpis.activeIncidents}
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 p-2 rounded">
                <div className="text-[10px] text-slate-400 font-mono">Critical Zones</div>
                <div className="text-base font-mono font-bold text-rose-400">
                  {activeSnapshot.kpis.criticalZonesCount}
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 p-2 rounded">
                <div className="text-[10px] text-slate-400 font-mono">Unmet Demand</div>
                <div className="text-base font-mono font-bold text-slate-200">
                  {activeSnapshot.kpis.unmetDemandPercent}%
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 p-2 rounded">
                <div className="text-[10px] text-slate-400 font-mono">Avg Response Time</div>
                <div className="text-base font-mono font-bold text-cyan-400">
                  {activeSnapshot.kpis.avgResponseTimeMin} min
                </div>
              </div>
            </div>
          </div>

          {/* Active Decision Audit if available at this milestone */}
          {activeSnapshot.decisionLog.length > 0 && (
            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-lg space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-300 uppercase tracking-wider">
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>Active Audit Record at {activeSnapshot.simTimeCode}</span>
              </div>
              <div className="text-xs bg-slate-950 p-2.5 rounded border border-slate-800 font-mono space-y-1">
                <div className="text-cyan-300 font-bold">{activeSnapshot.decisionLog[0].recommendation}</div>
                <div className="text-slate-400 text-[11px]">{activeSnapshot.decisionLog[0].operatorNotes}</div>
                <div className="text-emerald-400 text-[11px] flex items-center gap-1 mt-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Impact: {activeSnapshot.decisionLog[0].impactMetric}
                </div>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="pt-2">
            <button
              onClick={forkFromReplay}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-mono font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/40 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>TEST ALTERNATIVE (RESUME LIVE COMMAND)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
