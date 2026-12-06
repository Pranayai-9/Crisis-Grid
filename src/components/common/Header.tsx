import React, { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { useAuth } from '../../context/AuthContext';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Menu,
  X,
  Info,
  Presentation,
  PlayCircle,
  Cpu,
  ShieldCheck,
  LogOut,
  UserCheck
} from 'lucide-react';
import { StatusBadge } from '../ui/RiskBadge';

interface HeaderProps {
  onToggleMobileNav?: () => void;
  mobileNavOpen?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleMobileNav,
  mobileNavOpen = false
}) => {
  const {
    isPaused,
    togglePause,
    resetSimulation,
    currentScenarioName,
    currentMode,
    setSimulationMode,
    activeTab,
    setActiveTab,
    backendConnected,
    backendHealth,
    backendLoading,
    backendState,
    stepBackendSimulation,
    startDemo,
    setShowIntroModal,
    setShowPresentationMode,
    nh27Blocked,
    activeAlert,
    dismissAlert
  } = useSimulation();
  const { user, logout } = useAuth();

  const [showSimInfo, setShowSimInfo] = useState(false);

  const handleModeChange = (
    mode: 'LIVE_COMMAND' | 'MISSION_REPLAY' | 'ANALYSIS' | 'TECHNICAL'
  ) => {
    setSimulationMode(mode);
    if (mode === 'LIVE_COMMAND') setActiveTab('overview');
    else if (mode === 'MISSION_REPLAY') setActiveTab('replay');
    else if (mode === 'ANALYSIS') setActiveTab('analytics');
    else if (mode === 'TECHNICAL') setActiveTab('technical');
  };

  const simStep = backendState?.simulation_step ?? 0;
  const simMinutes = backendState?.simulation_time_min ?? 0;

  return (
    <header className="bg-[#0D1624] border-b border-[#26374B] sticky top-0 z-40 text-[#EAF1F8]">
      {/* Persistent understated simulation disclaimer */}
      <div className="bg-[#080E18] border-b border-[#26374B]/80 px-4 py-1 flex items-center justify-between gap-3 text-[11px] font-mono text-[#A3B2C5]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              activeTab === 'chennai' ? 'bg-sky-400' : 'bg-[#FBBF24]'
            }`}
          />
          <span
            className={`font-semibold tracking-wider truncate ${
              activeTab === 'chennai' ? 'text-sky-300' : 'text-[#FBBF24]'
            }`}
          >
            {activeTab === 'chennai'
              ? 'REAL-WORLD PILOT — CHENNAI, TAMIL NADU (ADYAR–VELACHERY CORRIDOR)'
              : 'SYNTHETIC SIMULATION ENVIRONMENT — VARUNA DISTRICT'}
          </span>
          <span className="hidden md:inline text-[#71839A]">|</span>
          <span className="hidden md:inline text-[#71839A] truncate">
            {activeTab === 'chennai'
              ? '6 Pilot Zones · Real GCC/Census Baseline + Hypothetical Operational State'
              : '5 Canonical Zones (Z1–Z5) · Model horizon T+30 min simulated time'}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'chennai' ? 'overview' : 'chennai')}
            className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
              activeTab === 'chennai'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                : 'border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
            }`}
          >
            {activeTab === 'chennai' ? 'Switch to Varuna Lab' : 'Switch to Chennai Pilot'}
          </button>
          {nh27Blocked && (
            <span className="text-[#F43F5E] font-semibold hidden sm:inline">
              NH-27 CLOSED (≥110 cm) · RING ROAD EAST ACTIVE
            </span>
          )}
          <button
            onClick={() => setShowIntroModal(true)}
            className="text-[#F59E0B] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Info className="w-3 h-3" />
            <span className="hidden sm:inline">System Guide</span>
          </button>
        </div>
      </div>

      {/* Main Command Header (~68px) */}
      <div className="min-h-[64px] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand & Shield/Grid Emblem */}
        <div className="flex items-center gap-3">
          {onToggleMobileNav && (
            <button
              onClick={onToggleMobileNav}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-md bg-[#111D2C] border border-[#26374B] text-[#EAF1F8] hover:border-[#38BDF8] cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#111D2C] border border-[#26374B] flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 28 28"
                className="w-5 h-5"
                aria-hidden="true"
                fill="none"
              >
                <path
                  d="M14 2.5L23.5 6.5V13.5C23.5 19.2 19.5 23.8 14 25.5C8.5 23.8 4.5 19.2 4.5 13.5V6.5L14 2.5Z"
                  stroke="#F59E0B"
                  strokeWidth="1.8"
                />
                <path d="M9 11H19M9 15.5H19M14 8.5V19.5" stroke="#10B981" strokeWidth="1.5" />
                <circle cx="14" cy="13.2" r="2" fill="#F59E0B" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-bold tracking-tight text-[#F3F4F6]">
                  CRISISGRID
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#1E222B] border border-[#2A2F3A] text-[10px] font-mono font-semibold text-[#F59E0B]">
                  VARUNA EOC
                </span>
              </div>
              <div className="text-[10px] font-mono tracking-widest text-[#71839A] uppercase">
                Disaster Response Intelligence
              </div>
            </div>
          </div>
        </div>

        {/* Center: Active Scenario & 4 Operational Modes */}
        <div className="hidden xl:flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg bg-[#111D2C] border border-[#26374B] text-xs">
            <span className="text-[#71839A] font-mono text-[10px] uppercase mr-2">Scenario</span>
            <span className="font-semibold text-[#EAF1F8]">{currentScenarioName}</span>
          </div>

          <div
            className="flex items-center bg-[#080E18] p-1 rounded-lg border border-[#26374B]"
            role="tablist"
            aria-label="Operational Mode"
          >
            {(
              [
                ['LIVE_COMMAND', 'LIVE COMMAND'],
                ['MISSION_REPLAY', 'MISSION REPLAY'],
                ['ANALYSIS', 'ANALYSIS'],
                ['TECHNICAL', 'TECHNICAL']
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                role="tab"
                aria-selected={currentMode === mode}
                onClick={() => handleModeChange(mode)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                  currentMode === mode
                    ? 'bg-[#1E222B] text-[#F59E0B] border border-[#F59E0B]/45'
                    : 'text-[#6E7685] hover:text-[#F3F4F6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Readiness Badges, Sim Clock & Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden sm:flex items-center gap-1.5">
            <StatusBadge
              label={backendConnected ? 'API ONLINE' : 'FALLBACK MODE'}
              variant={backendConnected ? 'ok' : 'warn'}
              dot
            />
            <StatusBadge
              label={backendHealth?.model_available ? 'ML READY' : 'ML STANDALONE'}
              variant={backendHealth?.model_available ? 'info' : 'neutral'}
            />
            <StatusBadge
              label={backendHealth?.optimization_ready ? 'MILP READY' : 'SOLVER READY'}
              variant={backendHealth?.optimization_ready ? 'info' : 'neutral'}
            />
          </div>

          {/* Simulation Clock */}
          <button
            onClick={() => setShowSimInfo((v) => !v)}
            title="Simulated Time (not wall-clock time)"
            className="px-2.5 py-1 rounded-md bg-[#111D2C] border border-[#26374B] text-xs font-mono flex items-center gap-2 cursor-pointer hover:border-[#38BDF8]/50"
          >
            <span className="text-[#71839A] text-[10px]">SIM</span>
            <span className="font-bold text-[#EAF1F8]">
              T+{String(simMinutes).padStart(2, '0')}m
            </span>
            <span className="text-[#71839A] text-[10px]">S{simStep}</span>
          </button>

          {/* Simulation Controls */}
          <div className="flex items-center gap-1">
            <button
              onClick={togglePause}
              aria-label={isPaused ? 'Resume simulation' : 'Pause simulation'}
              className="px-2.5 py-1.5 rounded-md bg-[#111D2C] border border-[#26374B] hover:border-[#38BDF8] text-xs font-mono flex items-center gap-1 cursor-pointer"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-[#34D399]" />
                  <span className="hidden md:inline">Play</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span className="hidden md:inline">Pause</span>
                </>
              )}
            </button>

            <button
              onClick={() => stepBackendSimulation(1)}
              disabled={!backendConnected || backendLoading}
              aria-label="Advance simulation one step"
              className="px-2.5 py-1.5 rounded-md bg-[#162437] border border-[#38BDF8]/40 text-[#38BDF8] hover:bg-[#38BDF8]/15 disabled:opacity-40 text-xs font-mono flex items-center gap-1 cursor-pointer"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span className="hidden md:inline">+5m</span>
            </button>

            <button
              onClick={resetSimulation}
              aria-label="Reset simulation"
              className="p-1.5 rounded-md bg-[#111D2C] border border-[#26374B] hover:border-[#A3B2C5] text-[#A3B2C5] hover:text-[#EAF1F8] cursor-pointer"
              title="Reset Simulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden 2xl:flex items-center gap-1">
            <button
              onClick={startDemo}
              className="px-2.5 py-1.5 rounded-md bg-[#171A21] border border-[#2A2F3A] hover:border-amber-400 text-xs text-amber-300 flex items-center gap-1 cursor-pointer"
              title="Guided Scenario Demo"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Demo</span>
            </button>
            <button
              onClick={() => setShowPresentationMode(true)}
              className="p-1.5 rounded-md bg-[#171A21] border border-[#2A2F3A] hover:border-amber-400 text-[#A1A8B3] cursor-pointer"
              title="Executive Briefing Mode"
            >
              <Presentation className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Logged-in User & Role + Sign Out */}
          {user && (
            <div className="flex items-center gap-2 pl-2 border-l border-[#2A2F3A]">
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-[11px] font-semibold text-white flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-amber-400" />
                  {user.name}
                </span>
                <span className="text-[9px] font-mono text-amber-400 uppercase">
                  {user.readOnly ? 'READ-ONLY DEMO' : user.roleLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="p-1.5 rounded-md bg-[#171A21] border border-[#2A2F3A] hover:border-rose-500/60 text-[#A1A8B3] hover:text-rose-300 cursor-pointer"
                title="Sign Out / Return to Public Portal"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Optional compact simulation telemetry popover */}
      {showSimInfo && (
        <div className="px-4 py-2 bg-[#111D2C] border-t border-[#26374B] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A3B2C5]">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
              Session: {backendState?.simulation_id ?? 'local-fallback'}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" />
              Solver: {backendHealth?.solver ?? 'scipy.optimize.milp'}
            </span>
          </div>
          <button
            onClick={() => setShowSimInfo(false)}
            className="text-[#71839A] hover:text-[#EAF1F8] cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {/* Active Critical Alert Strip */}
      {activeAlert && (
        <div
          role="status"
          className={`px-4 py-1.5 border-t flex items-center justify-between gap-3 text-xs ${
            activeAlert.type === 'CRITICAL'
              ? 'bg-[#F43F5E]/15 border-[#F43F5E]/40 text-[#EAF1F8]'
              : activeAlert.type === 'WARNING'
                ? 'bg-[#FBBF24]/15 border-[#FBBF24]/40 text-[#EAF1F8]'
                : 'bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#EAF1F8]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-semibold uppercase text-[11px] shrink-0">
              [{activeAlert.type}] {activeAlert.title}:
            </span>
            <span className="text-[#A3B2C5] truncate">{activeAlert.message}</span>
          </div>
          <button
            onClick={dismissAlert}
            className="text-[11px] font-mono text-[#A3B2C5] hover:text-[#EAF1F8] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </header>
  );
};
