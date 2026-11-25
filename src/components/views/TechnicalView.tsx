import React, { useState, useMemo } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { PriorityWeights } from '../../types';
import {
  Cpu,
  Sliders,
  Shield,
  Layers,
  Database,
  Calculator,
  Workflow,
  CheckCircle2,
  FileCode,
  ArrowRight,
  TrendingUp,
  AlertCircle
} from 'lucide-react';

export const TechnicalView: React.FC = () => {
  const {
    priorityWeights,
    setPriorityWeights,
    zones
  } = useSimulation();

  const [weights, setLocalWeights] = useState<PriorityWeights>(priorityWeights);

  const handleSliderChange = (key: keyof PriorityWeights, val: number) => {
    const updated = { ...weights, [key]: val };
    setLocalWeights(updated);
    setPriorityWeights(updated);
  };

  const totalWeight = weights.exposure + weights.incidentGrowth + weights.hazardSeverity + weights.capacityStress + weights.infrastructureRisk;

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-[#070b14] text-slate-200">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-400 border border-cyan-800">
              TECHNICAL SPECIFICATION & FORMULATION
            </span>
          </div>
          <h1 className="text-2xl font-black text-white font-mono tracking-wide mt-1">
            CRISISGRID ALGORITHMIC ARCHITECTURE
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl">
            Mathematical formulations, Mixed-Integer optimization parameters, multi-sensor normalization pipelines, and alignment with Indian Disaster Management institutional protocols.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded text-right font-mono">
          <div className="text-[10px] text-slate-400 uppercase">Solver Engine</div>
          <div className="text-sm font-bold text-cyan-400">MIP-Simplex / A* Dynamic</div>
        </div>
      </div>

      {/* 2. Interactive Multi-Criteria Formulation Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 p-5 rounded-xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-cyan-400" />
              <h3 className="font-mono font-bold text-base text-white">Multi-Criteria Priority Equation</h3>
            </div>
            <span className="text-[11px] font-mono bg-cyan-950/60 text-cyan-300 px-2 py-0.5 rounded border border-cyan-800/60">
              Sum of Weights: {totalWeight}
            </span>
          </div>

          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800/80 font-mono text-xs text-slate-300 space-y-2 overflow-x-auto">
            <div className="text-cyan-400 font-bold">Priority Score Formula:</div>
            <div className="text-sm text-white font-bold p-2 bg-slate-900 rounded border border-slate-800">
              P(z) = [ w_E·E_z + w_G·G_z + w_H·H_z + w_C·C_z + w_I·I_z ] ÷ ∑ w_k
            </div>
            <div className="text-[11px] text-slate-400 pt-1">
              Where E=Exposure, G=Incident Growth Rate, H=Hazard Water Gauge, C=Hospital/Clinic Stress, I=Infrastructure Isolation.
            </div>
          </div>

          {/* Weight Sliders */}
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span className="text-slate-300">w_E: Population Exposed Weight</span>
                <span className="text-cyan-400 font-bold">{weights.exposure}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                value={weights.exposure}
                onChange={(e) => handleSliderChange('exposure', parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span className="text-slate-300">w_G: Incident Growth Surge Weight</span>
                <span className="text-cyan-400 font-bold">{weights.incidentGrowth}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                value={weights.incidentGrowth}
                onChange={(e) => handleSliderChange('incidentGrowth', parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span className="text-slate-300">w_H: Hydrological Hazard Severity Weight</span>
                <span className="text-cyan-400 font-bold">{weights.hazardSeverity}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                value={weights.hazardSeverity}
                onChange={(e) => handleSliderChange('hazardSeverity', parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span className="text-slate-300">w_C: Local Clinic / Hospital Capacity Stress Weight</span>
                <span className="text-cyan-400 font-bold">{weights.capacityStress}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                value={weights.capacityStress}
                onChange={(e) => handleSliderChange('capacityStress', parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span className="text-slate-300">w_I: Critical Infrastructure Isolation Risk</span>
                <span className="text-cyan-400 font-bold">{weights.infrastructureRisk}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                value={weights.infrastructureRisk}
                onChange={(e) => handleSliderChange('infrastructureRisk', parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>
          </div>
        </div>

        {/* Dynamic Zone Score Output Table */}
        <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 p-5 rounded-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-mono font-bold text-base text-white">Live Evaluated Priority Rankings</h3>
            <span className="text-xs text-slate-400 font-mono">12 Municipal Zones</span>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs font-mono text-left">
              <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="p-2">Rank</th>
                  <th className="p-2">Zone</th>
                  <th className="p-2">Pop Exposed</th>
                  <th className="p-2">Water (m)</th>
                  <th className="p-2">Calculated Score</th>
                  <th className="p-2">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {zones
                  .slice()
                  .sort((a, b) => b.priorityScore - a.priorityScore)
                  .map((z, idx) => (
                    <tr
                      key={z.id}
                      className={`hover:bg-slate-800/50 ${
                        z.id === 'zone-c' ? 'bg-cyan-950/40 font-bold' : ''
                      }`}
                    >
                      <td className="p-2 text-slate-400">#{idx + 1}</td>
                      <td className="p-2 text-white">
                        {z.name} {z.id === 'zone-c' && <span className="text-cyan-400">★</span>}
                      </td>
                      <td className="p-2 text-slate-300">{z.populationExposed.toLocaleString()}</td>
                      <td className="p-2 text-slate-300">{z.waterLevelMeters.toFixed(1)}m</td>
                      <td className="p-2 text-cyan-300 font-bold">{z.priorityScore}/100</td>
                      <td className="p-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            z.severity === 'CRITICAL'
                              ? 'bg-rose-500/20 text-rose-300'
                              : z.severity === 'HIGH'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {z.severity}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-400 italic">
            * Adjusting weights dynamically triggers recalculation in real-time. Notice how Zone C remains highest priority due to compounding water ingress and clinic saturation.
          </p>
        </div>
      </div>

      {/* 3. Indian Disaster Management Institutional Architecture */}
      <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl space-y-4">
        <div className="flex items-center gap-2 text-amber-400 font-mono font-bold text-base">
          <Shield className="w-5 h-5" />
          <span>INDIAN DISASTER MANAGEMENT (DM ACT 2005) INSTITUTIONAL MAPPING</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          In compliance with the <strong>Disaster Management Act 2005</strong> and National Disaster Management Authority (NDMA) guidelines, CrisisGrid operates strictly as a Decision Support Layer embedded inside the <strong>District Emergency Operations Centre (DEOC)</strong> under the executive authority of the <strong>District Magistrate / District Collector</strong>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
            <div className="text-xs font-mono text-cyan-400 font-bold">1. National & State Level</div>
            <div className="text-xs text-slate-300 space-y-1">
              <div><strong>NDMA / MHA:</strong> Policy, national doctrine, NDRF deployment standards.</div>
              <div><strong>SDMA:</strong> State coordination, SDRF battallion dispatch authorizations.</div>
              <div><strong>CWC & IMD:</strong> Upstream hydrological & Doppler telemetry integration.</div>
            </div>
          </div>

          <div className="bg-slate-950 p-4 rounded-lg border border-cyan-800/60 bg-cyan-950/20 space-y-2">
            <div className="text-xs font-mono text-cyan-300 font-bold">2. District Operations (CRISISGRID CORE)</div>
            <div className="text-xs text-cyan-100 space-y-1">
              <div><strong>DDMA / DEOC:</strong> Ground command hub where CrisisGrid is operated.</div>
              <div><strong>Incident Commander (DM):</strong> Holds sole authority to ratify recommendations.</div>
              <div><strong>Human-in-the-Loop Gate:</strong> Zero automated autonomous dispatch without explicit officer signoff.</div>
            </div>
          </div>

          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
            <div className="text-xs font-mono text-emerald-400 font-bold">3. Incident Response System (IRS)</div>
            <div className="text-xs text-slate-300 space-y-1">
              <div><strong>Operations Section:</strong> Directs NDRF, SDRF, Fire Services, and EMS field units.</div>
              <div><strong>Logistics Section:</strong> Tracks fuel, medical supply depots, and shelter capacity.</div>
              <div><strong>Planning Section:</strong> Uses CrisisGrid counterfactuals for 3-hour shift forecasting.</div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. System Processing Pipeline */}
      <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-xl space-y-4">
        <div className="flex items-center gap-2 text-cyan-400 font-mono font-bold text-base">
          <Workflow className="w-5 h-5" />
          <span>END-TO-END DATA & INFERENCE PIPELINE</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="bg-slate-950 p-3 rounded border border-slate-800 space-y-1">
            <div className="text-slate-400 text-[10px]">STAGE 1: INGESTION</div>
            <div className="font-bold text-white">Multi-Sensor Telemetry</div>
            <div className="text-slate-400 text-[11px]">
              IMD Doppler Radar, CWC River Gauges, 112 Emergency Dispatch CAD feeds, OSM Road Network.
            </div>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800 space-y-1">
            <div className="text-slate-400 text-[10px]">STAGE 2: SPATIAL MODEL</div>
            <div className="font-bold text-white">Vulnerability Normalization</div>
            <div className="text-slate-400 text-[11px]">
              Dynamic 12-zone spatial tessellation, runoff projection, road depth penalty assignment.
            </div>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800 space-y-1">
            <div className="text-slate-400 text-[10px]">STAGE 3: SOLVER</div>
            <div className="font-bold text-white">Constrained Optimization</div>
            <div className="text-slate-400 text-[11px]">
              Multi-criteria ranking, mixed-integer resource matching, dynamic A* obstacle replanning.
            </div>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800 space-y-1">
            <div className="text-slate-400 text-[10px]">STAGE 4: HUMAN GATE</div>
            <div className="font-bold text-white">Explainable Decision Log</div>
            <div className="text-slate-400 text-[11px]">
              Causal justification, operator accept/override/modify, immutable audit trail.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
