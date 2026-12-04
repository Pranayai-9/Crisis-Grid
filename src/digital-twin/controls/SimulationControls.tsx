import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  CloudRain,
  Waves,
  Droplets,
  Gauge,
  AlertTriangle
} from 'lucide-react';
import { useSimulation } from '../../context/SimulationContext';
import { TWIN_SCENARIOS, TwinScenarioId, formatSimTime } from '../../simulation/stepSimulation';

export const SimulationControlsPanel: React.FC<{
  failedBridges?: Set<string>;
  onToggleBridgeFailure?: (bridgeId: 'B1' | 'B2' | 'B3') => void;
}> = ({ failedBridges, onToggleBridgeFailure }) => {
  const {
    twinSimState,
    selectTwinScenario,
    updateTwinEnvControls,
    nh27Blocked,
    simulateRoadBlockEvent
  } = useSimulation();

  const activeScenario =
    TWIN_SCENARIOS.find((s) => s.id === twinSimState.scenarioId) ?? TWIN_SCENARIOS[0];

  return (
    <div className="flex flex-col gap-3 p-3 bg-[#121419] border-r border-[#2A2F3A] overflow-y-auto text-xs font-mono">
      <div>
        <div className="text-[10px] uppercase tracking-widest text-amber-400 font-bold">
          Simulation Controls
        </div>
        <div className="text-[10px] text-zinc-400 mt-0.5">
          Parameters alter simulation state directly
        </div>
      </div>

      {/* Scenario Selector (Step 7.3) */}
      <div className="space-y-1.5 bg-[#171A21] border border-[#2A2F3A] rounded-lg p-2.5">
        <label className="text-[10px] uppercase text-zinc-300 font-bold block">
          Scenario Selection
        </label>
        <select
          aria-label="Select Simulation Scenario"
          value={twinSimState.scenarioId}
          onChange={(e) => selectTwinScenario(e.target.value as TwinScenarioId)}
          className="w-full px-2 py-1.5 rounded bg-[#0B0D10] border border-[#2A2F3A] text-zinc-100 text-[11px] cursor-pointer"
        >
          {TWIN_SCENARIOS.map((sc) => (
            <option key={sc.id} value={sc.id}>
              {sc.name}
            </option>
          ))}
        </select>
        <p className="text-[10px] text-zinc-400 leading-relaxed">{activeScenario.description}</p>
      </div>

      {/* Environmental Sliders (Step 7.2) */}
      <div className="space-y-3 bg-[#171A21] border border-[#2A2F3A] rounded-lg p-2.5">
        <div className="text-[10px] uppercase text-zinc-300 font-bold">
          Environmental Parameters
        </div>

        {/* Rainfall Intensity: 0 - 150 mm/hr */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <CloudRain className="w-3.5 h-3.5 text-amber-400" /> Rainfall
            </span>
            <strong className="text-amber-300">{twinSimState.rainfallIntensity} mm/hr</strong>
          </div>
          <input
            type="range"
            min={0}
            max={150}
            step={2}
            value={twinSimState.rainfallIntensity}
            onChange={(e) =>
              updateTwinEnvControls({ rainfallIntensity: Number(e.target.value) })
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-zinc-500">
            <span>0</span>
            <span>75</span>
            <span>150 mm/hr</span>
          </div>
        </label>

        {/* Dam Release: 0 - 100% */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Waves className="w-3.5 h-3.5 text-orange-400" /> Dam Release
            </span>
            <strong className="text-orange-300">{twinSimState.damRelease}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={2}
            value={twinSimState.damRelease}
            onChange={(e) => updateTwinEnvControls({ damRelease: Number(e.target.value) })}
            className="w-full accent-orange-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-zinc-500">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </label>

        {/* Drainage Effectiveness: 0 - 100% */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Droplets className="w-3.5 h-3.5 text-emerald-400" /> Drainage Eff.
            </span>
            <strong className="text-emerald-300">{twinSimState.drainageEffectiveness}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={twinSimState.drainageEffectiveness}
            onChange={(e) =>
              updateTwinEnvControls({ drainageEffectiveness: Number(e.target.value) })
            }
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9px] text-zinc-500">
            <span>0% (Failed)</span>
            <span>100%</span>
          </div>
        </label>

        {/* River-Level Offset: 0 - 100% */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Gauge className="w-3.5 h-3.5 text-amber-400" /> River Offset
            </span>
            <strong className="text-amber-300">{twinSimState.riverLevelOffset}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={twinSimState.riverLevelOffset}
            onChange={(e) =>
              updateTwinEnvControls({ riverLevelOffset: Number(e.target.value) })
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
      </div>

      {/* Live Hydrological Readout */}
      <div className="bg-[#171A21] border border-[#2A2F3A] rounded-lg p-2.5 space-y-1 text-[10px]">
        <div className="flex justify-between">
          <span className="text-zinc-400">Reservoir Storage</span>
          <strong className="text-amber-300">{twinSimState.reservoirLevel}%</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-400">River Stage</span>
          <strong className="text-orange-300">{twinSimState.riverLevel} m</strong>
        </div>
      </div>

      {/* Quick Corridor Disruption Toggles */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={simulateRoadBlockEvent}
          className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
            nh27Blocked
              ? 'bg-rose-600/25 border-rose-500 text-rose-200'
              : 'bg-[#171A21] border-[#2A2F3A] text-zinc-200 hover:border-rose-500/60'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          <span>{nh27Blocked ? 'SH-27 Corridor Blocked' : 'Trigger SH-27 Blockage'}</span>
        </button>

        {onToggleBridgeFailure && (
          <div className="space-y-1">
            <div className="text-[9px] uppercase text-zinc-400 font-bold">
              Bridge Failure Triggers
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['B1', 'B2', 'B3'] as const).map((bid) => {
                const failed = Boolean(failedBridges?.has(bid));
                return (
                  <button
                    key={bid}
                    type="button"
                    onClick={() => onToggleBridgeFailure(bid)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      failed
                        ? 'bg-rose-600/30 border-rose-500 text-rose-100 animate-pulse'
                        : 'bg-[#171A21] border-[#2A2F3A] text-zinc-200 hover:border-amber-500/60'
                    }`}
                  >
                    {failed ? `⛔ ${bid}` : `Fail ${bid}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const SimulationPlaybackBar: React.FC = () => {
  const {
    twinSimState,
    startTwinSim,
    pauseTwinSim,
    resumeTwinSim,
    resetTwinSim,
    stepTwinSim,
    setTwinSimSpeed
  } = useSimulation();

  const speeds: (1 | 2 | 5 | 10)[] = [1, 2, 5, 10];
  const latestEvent = twinSimState.eventHistory[0];

  return (
    <div className="px-3 py-2 bg-[#121419] border-t border-[#2A2F3A] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
      {/* Playback Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {!twinSimState.isRunning ? (
          <button
            type="button"
            onClick={twinSimState.simulationTime === 0 ? startTwinSim : resumeTwinSim}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500 text-emerald-200 font-bold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{twinSimState.simulationTime === 0 ? 'Play' : 'Resume'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={pauseTwinSim}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600/25 border border-amber-500 text-amber-200 font-bold cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => stepTwinSim(5)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#171A21] border border-[#2A2F3A] text-zinc-200 hover:border-amber-500/60 cursor-pointer"
        >
          <StepForward className="w-3.5 h-3.5 text-amber-400" />
          <span>Step +5m</span>
        </button>

        <button
          type="button"
          onClick={resetTwinSim}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#171A21] border border-[#2A2F3A] text-zinc-300 hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>

        {/* Speed Selector: 1x, 2x, 5x, 10x */}
        <div className="flex items-center gap-1 bg-[#0B0D10] border border-[#2A2F3A] rounded-lg p-0.5 ml-1">
          {speeds.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setTwinSimSpeed(sp)}
              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                twinSimState.speed === sp
                  ? 'bg-amber-500/25 text-amber-300 border border-amber-500/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {sp}x
            </button>
          ))}
        </div>
      </div>

      {/* Simulation Clock & Timeline Feed */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="px-2.5 py-1 rounded bg-[#0B0D10] border border-amber-500/40 text-amber-300 font-bold text-[11px]">
          SIMULATION TIME: {formatSimTime(twinSimState.simulationTime)}
        </div>
        {latestEvent && (
          <div className="hidden xl:block text-[10px] text-zinc-300 max-w-md truncate">
            <span className="text-amber-400 font-bold mr-1">[{formatSimTime(latestEvent.timeMinutes)}]</span>
            {latestEvent.title}
          </div>
        )}
      </div>
    </div>
  );
};
