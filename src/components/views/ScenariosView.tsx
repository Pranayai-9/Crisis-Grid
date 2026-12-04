import React, { useEffect, useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { experimentApi, ExperimentScenario, ExperimentRunMetrics } from '../../services/experimentApi';
import { DisasterMap } from '../map/DisasterMap';
import { Panel } from '../ui/Panel';
import { SectionHeader } from '../ui/SectionHeader';
import { StatusBadge } from '../ui/RiskBadge';
import { ErrorBanner } from '../ui/Feedback';
import { Play, StepForward, RotateCcw, FlaskConical } from 'lucide-react';

export const ScenariosView: React.FC = () => {
  const {
    backendConnected,
    backendLoading,
    backendState,
    backendRisk,
    startBackendScenario,
    stepBackendSimulation,
    resetSimulation
  } = useSimulation();

  const [scenarios, setScenarios] = useState<ExperimentScenario[]>([]);
  const [selectedId, setSelectedId] = useState<string>('E3');
  const [rain, setRain] = useState<number>(170);
  const [damRelease, setDamRelease] = useState<number>(58000);
  const [reservoirPct, setReservoirPct] = useState<number>(92);
  const [drainBlockPct, setDrainBlockPct] = useState<number>(70);
  const [soilSatPct, setSoilSatPct] = useState<number>(88);
  const [invScale, setInvScale] = useState<number>(1.0);
  const [expResult, setExpResult] = useState<ExperimentRunMetrics | null>(null);
  const [runningExp, setRunningExp] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!backendConnected) return;
    experimentApi
      .getScenarios()
      .then((list) => {
        setScenarios(list);
      })
      .catch(() => {});
  }, [backendConnected]);

  const handleSelectScenario = (id: string) => {
    setSelectedId(id);
    const sc = scenarios.find((s) => s.scenario_id === id);
    if (!sc) return;
    setRain(sc.environmental_parameters.rainfall_peak_mm_hr ?? 140);
    setDamRelease(sc.environmental_parameters.dam_release_cusecs ?? 45000);
    setReservoirPct(sc.initial_conditions.initial_reservoir_pct ?? 88);
    setDrainBlockPct(sc.infrastructure_conditions.drainage_blockage_pct ?? 45);
    setSoilSatPct(sc.initial_conditions.initial_soil_saturation_pct ?? 75);
    setInvScale(sc.resource_conditions.inventory_scale_factor ?? 1.0);
  };

  const handleInitializeLive = async () => {
    setErrorMsg(null);
    await startBackendScenario({
      scenario_id: selectedId,
      rainfall_peak_mm_hr: rain,
      dam_release_cusecs: damRelease,
      initial_reservoir_pct: reservoirPct,
      drainage_blockage_pct: drainBlockPct,
      initial_soil_saturation_pct: soilSatPct,
      inventory_scale_factor: invScale
    });
  };

  const handleRunFullExperiment = async () => {
    setRunningExp(true);
    setErrorMsg(null);
    try {
      const res = await experimentApi.runExperiment({
        scenario_id: selectedId,
        rainfall_peak_mm_hr: rain,
        dam_release_cusecs: damRelease,
        initial_reservoir_pct: reservoirPct,
        drainage_blockage_pct: drainBlockPct
      });
      setExpResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Experiment run failed');
    } finally {
      setRunningExp(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#080E18] text-[#EAF1F8]">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-2 border-b border-[#26374B]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#38BDF8]">
            PHASE 3 · PARAMETERIZED SCENARIO ENGINE
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAF1F8] mt-0.5">
            Varuna Scenario Laboratory
          </h1>
          <p className="text-xs text-[#A3B2C5] mt-0.5">
            Configure E1–E8 disaster scenarios and environmental parameters directly on the Python simulator.
          </p>
        </div>
        <StatusBadge
          label={backendConnected ? 'SIMULATOR CONNECTED' : 'OFFLINE'}
          variant={backendConnected ? 'ok' : 'warn'}
          dot
        />
      </div>

      {errorMsg && <ErrorBanner title="Scenario Execution Error" message={errorMsg} />}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Configuration Controls */}
        <Panel className="xl:col-span-4 space-y-4">
          <SectionHeader
            title="Scenario Configuration"
            subtitle="All sliders modify live backend simulation inputs"
          />

          <div>
            <label htmlFor="lab-scenario" className="block text-[11px] font-mono text-[#A3B2C5] mb-1">
              PREDEFINED SCENARIO (E1–E8)
            </label>
            <select
              id="lab-scenario"
              value={selectedId}
              onChange={(e) => handleSelectScenario(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0D1624] border border-[#26374B] text-xs font-mono text-[#EAF1F8]"
            >
              {(scenarios.length > 0
                ? scenarios
                : [
                    { scenario_id: 'E1', scenario_name: 'E1 — Flash Flood' },
                    { scenario_id: 'E2', scenario_name: 'E2 — Reservoir-Induced Flood' },
                    { scenario_id: 'E3', scenario_name: 'E3 — Compound Urban Flood' },
                    { scenario_id: 'E4', scenario_name: 'E4 — Road Network Failure' },
                    { scenario_id: 'E5', scenario_name: 'E5 — Hospital Disruption' },
                    { scenario_id: 'E6', scenario_name: 'E6 — Resource Shortage' },
                    { scenario_id: 'E7', scenario_name: 'E7 — Urban Drainage Failure' },
                    { scenario_id: 'E8', scenario_name: 'E8 — High Population Exposure' }
                  ]
              ).map((s) => (
                <option key={s.scenario_id} value={s.scenario_id}>
                  {s.scenario_name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-mono mb-1">
                <label htmlFor="sl-rain" className="text-[#A3B2C5]">Rainfall Intensity</label>
                <span className="text-[#38BDF8]">{rain} mm/hr</span>
              </div>
              <input
                id="sl-rain"
                type="range"
                min={20}
                max={260}
                step={5}
                value={rain}
                onChange={(e) => setRain(Number(e.target.value))}
                className="w-full accent-[#38BDF8]"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono mb-1">
                <label htmlFor="sl-dam" className="text-[#A3B2C5]">Dam Spillway Release</label>
                <span className="text-[#38BDF8]">{damRelease.toLocaleString()} cusecs</span>
              </div>
              <input
                id="sl-dam"
                type="range"
                min={5000}
                max={95000}
                step={2500}
                value={damRelease}
                onChange={(e) => setDamRelease(Number(e.target.value))}
                className="w-full accent-[#38BDF8]"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono mb-1">
                <label htmlFor="sl-res" className="text-[#A3B2C5]">Initial Reservoir Storage</label>
                <span className="text-[#FBBF24]">{reservoirPct}%</span>
              </div>
              <input
                id="sl-res"
                type="range"
                min={40}
                max={110}
                step={1}
                value={reservoirPct}
                onChange={(e) => setReservoirPct(Number(e.target.value))}
                className="w-full accent-[#FBBF24]"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono mb-1">
                <label htmlFor="sl-drain" className="text-[#A3B2C5]">Drainage Blockage</label>
                <span className="text-[#FB923C]">{drainBlockPct}%</span>
              </div>
              <input
                id="sl-drain"
                type="range"
                min={0}
                max={95}
                step={5}
                value={drainBlockPct}
                onChange={(e) => setDrainBlockPct(Number(e.target.value))}
                className="w-full accent-[#FB923C]"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono mb-1">
                <label htmlFor="sl-soil" className="text-[#A3B2C5]">Initial Soil Saturation</label>
                <span className="text-[#2DD4BF]">{soilSatPct}%</span>
              </div>
              <input
                id="sl-soil"
                type="range"
                min={20}
                max={95}
                step={5}
                value={soilSatPct}
                onChange={(e) => setSoilSatPct(Number(e.target.value))}
                className="w-full accent-[#2DD4BF]"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono mb-1">
                <label htmlFor="sl-inv" className="text-[#A3B2C5]">Warehouse Stock Scale</label>
                <span className="text-[#34D399]">{Math.round(invScale * 100)}%</span>
              </div>
              <input
                id="sl-inv"
                type="range"
                min={0.3}
                max={1.5}
                step={0.1}
                value={invScale}
                onChange={(e) => setInvScale(Number(e.target.value))}
                className="w-full accent-[#34D399]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              disabled={!backendConnected || backendLoading}
              onClick={handleInitializeLive}
              className="px-3 py-2 rounded-lg bg-[#38BDF8] text-[#080E18] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" /> Initialize Live
            </button>
            <button
              disabled={!backendConnected || backendLoading}
              onClick={() => stepBackendSimulation(1)}
              className="px-3 py-2 rounded-lg bg-[#162437] border border-[#26374B] text-[#EAF1F8] hover:border-[#38BDF8] text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <StepForward className="w-3.5 h-3.5" /> Step +5m
            </button>
            <button
              disabled={!backendConnected || runningExp}
              onClick={handleRunFullExperiment}
              className="px-3 py-2 rounded-lg bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 text-[#2DD4BF] hover:bg-[#2DD4BF]/25 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <FlaskConical className="w-3.5 h-3.5" />{' '}
              {runningExp ? 'Running...' : 'Run Full Exp'}
            </button>
            <button
              onClick={resetSimulation}
              className="px-3 py-2 rounded-lg bg-[#111D2C] border border-[#26374B] text-[#A3B2C5] hover:text-[#EAF1F8] text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </Panel>

        {/* Center/Right: Live Varuna Map + Telemetry */}
        <div className="xl:col-span-8 space-y-4">
          <div className="min-h-[380px]">
            <DisasterMap />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Panel>
              <SectionHeader
                title="Live Simulation Telemetry"
                subtitle={`Step ${backendState?.simulation_step ?? 0} · T+${backendState?.simulation_time_min ?? 0}m`}
                className="mb-2"
              />
              <div className="space-y-1.5 text-xs font-mono">
                {(backendState?.zones ?? []).map((z) => (
                  <div
                    key={z.zone_id}
                    className="p-2 rounded bg-[#0D1624] border border-[#26374B] flex justify-between"
                  >
                    <span className="text-[#EAF1F8]">{z.zone_id}</span>
                    <span className="text-[#A3B2C5]">
                      Depth {z.hydrological_state.flood_depth_cm.toFixed(1)} cm · Rain{' '}
                      {z.hydrological_state.rainfall_intensity_mm_hr.toFixed(0)} mm/hr
                    </span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel>
              <SectionHeader
                title="Experiment Run Output"
                subtitle="Recorded trajectory metrics"
                className="mb-2"
              />
              {expResult ? (
                <div className="space-y-1.5 text-xs font-mono">
                  <div className="text-[#38BDF8] font-semibold">{expResult.experiment_run_id}</div>
                  <div className="text-[#A3B2C5]">
                    Peak Flood: {expResult.peak_flood_depth_cm} cm
                  </div>
                  <div className="text-[#A3B2C5]">
                    Mean Risk: {expResult.mean_risk_score} · Max: {expResult.max_risk_score}
                  </div>
                  <div className="text-[#2DD4BF]">
                    Fulfilment: {expResult.final_fulfillment_pct}% · Avg ETA:{' '}
                    {expResult.final_avg_delivery_min} min
                  </div>
                  <div className="text-[#71839A]">
                    Sim {expResult.performance_ms.mean_sim_step_ms}ms · ML{' '}
                    {expResult.performance_ms.mean_risk_pred_ms}ms · MILP{' '}
                    {expResult.performance_ms.mean_opt_solve_ms}ms
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[#71839A]">
                  Click "Run Full Exp" to execute a complete reproducible trajectory and persist its
                  artifacts under experiments/results/.
                </div>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
};
