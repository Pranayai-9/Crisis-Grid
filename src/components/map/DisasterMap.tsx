import React, { useState, useRef, useEffect } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import {
  Zone,
  Hospital,
  Shelter,
  Incident,
  Resource,
  RoadSegment
} from '../../types';
import {
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  AlertCircle,
  Building2,
  Tent,
  Truck,
  Flame,
  Shield,
  MapPin,
  Compass,
  Navigation,
  Activity,
  ArrowRight,
  Waves,
  Radio,
  Footprints,
  Droplet,
  AlertTriangle,
  Warehouse as WarehouseIcon,
  HelpCircle,
  Play
} from 'lucide-react';

interface MapLayerState {
  showZones: boolean;
  showFloods: boolean;
  showRoads: boolean;
  showIncidents: boolean;
  showFacilities: boolean;
  showResources: boolean;
  showRoutes: boolean;
  showOperationalFlows: boolean;
  showWarehouses: boolean;
  showBridges: boolean;
  showDrainage: boolean;
  showHydrologyHUD: boolean;
}

export type FlowCategoryFilter = 'ALL' | 'TACTICAL' | 'HYDROLOGY' | 'EVACUATION';

export const DisasterMap: React.FC = () => {
  const {
    zones,
    hospitals,
    shelters,
    incidents,
    roads,
    resources,
    selectedZoneId,
    selectZone,
    selectIncident,
    activeRoutes,
    nh27Blocked,
    currentMode,
    simTimeCode,
    activeSnapshot,
    warehouses,
    bridges,
    drainageNodes,
    floodInputs,
    hydrologicalTelemetry,
    runHydrologySimulation
  } = useSimulation();

  const [layers, setLayers] = useState<MapLayerState>({
    showZones: true,
    showFloods: true,
    showRoads: true,
    showIncidents: true,
    showFacilities: true,
    showResources: true,
    showRoutes: true,
    showOperationalFlows: true,
    showWarehouses: true,
    showBridges: true,
    showDrainage: true,
    showHydrologyHUD: true
  });

  const [flowFilter, setFlowFilter] = useState<FlowCategoryFilter>('ALL');

  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [hoveredEntity, setHoveredEntity] = useState<{
    title: string;
    sub: string;
    x: number;
    y: number;
    severity?: string;
  } | null>(null);

  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [isEnlarged, setIsEnlarged] = useState(false);

  // Esc key listener to exit full screen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isEnlarged) {
        setIsEnlarged(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEnlarged]);

  // Helper color map for zone severity
  const getZoneFill = (severity: string, isSelected: boolean) => {
    if (isSelected) {
      return severity === 'CRITICAL'
        ? 'rgba(225, 29, 72, 0.45)'
        : severity === 'HIGH'
        ? 'rgba(234, 88, 12, 0.45)'
        : severity === 'MODERATE'
        ? 'rgba(217, 119, 6, 0.35)'
        : 'rgba(16, 185, 129, 0.35)';
    }

    switch (severity) {
      case 'CRITICAL':
        return 'rgba(190, 18, 60, 0.28)';
      case 'HIGH':
        return 'rgba(194, 65, 12, 0.22)';
      case 'MODERATE':
        return 'rgba(180, 83, 9, 0.18)';
      case 'LOW':
      default:
        return 'rgba(15, 118, 110, 0.14)';
    }
  };

  const getZoneStroke = (severity: string, isSelected: boolean) => {
    if (isSelected) return '#38bdf8'; // Cyan focus outline
    switch (severity) {
      case 'CRITICAL':
        return '#f43f5e';
      case 'HIGH':
        return '#f97316';
      case 'MODERATE':
        return '#f59e0b';
      case 'LOW':
      default:
        return '#14b8a6';
    }
  };

  // Convert polygon coordinates to SVG points string
  const getPolygonPoints = (points: [number, number][]) => {
    return points.map(([x, y]) => `${x},${y}`).join(' ');
  };

  // Mouse pan handling
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    setIsPanning(true);
    setStartPan({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPanOffset({
      x: e.clientX - startPan.x,
      y: e.clientY - startPan.y
    });
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  const resetView = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
    // User requested: When selected reset view, an enlarged full screen version of map is viewed for better visibility
    setIsEnlarged(true);
  };

  const resetExtentOnly = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  return (
    <div
      className={
        isEnlarged
          ? "fixed inset-0 z-[100] w-screen h-screen bg-[#050811] overflow-hidden select-none flex flex-col p-2 sm:p-4 backdrop-blur-3xl shadow-2xl"
          : "relative w-full h-[520px] lg:h-full bg-[#050811] rounded-lg border border-slate-800 overflow-hidden select-none flex flex-col"
      }
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      id="crisisgrid-disaster-map-container"
    >
      {/* Enlarged Fullscreen Tactical View Header Bar */}
      {isEnlarged && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-slate-950/95 border border-cyan-500/70 rounded-full px-4 py-1.5 shadow-2xl backdrop-blur-md flex items-center gap-3 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
            <span className="text-cyan-300 font-bold tracking-wide">FULL SCREEN ENLARGED TACTICAL MAP</span>
          </div>
          <span className="text-slate-600">|</span>
          <button
            onClick={resetExtentOnly}
            className="flex items-center gap-1.5 text-slate-300 hover:text-cyan-300 transition cursor-pointer text-[11px]"
            title="Reset Zoom & Pan to default extent (100%)"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Reset Extent (100%)</span>
          </button>
          <span className="text-slate-600">|</span>
          <button
            onClick={() => setIsEnlarged(false)}
            className="flex items-center gap-1.5 text-rose-200 hover:text-white bg-rose-950/80 hover:bg-rose-900 border border-rose-700/60 px-2.5 py-0.5 rounded-full transition cursor-pointer text-[11px] font-bold"
            title="Exit Full Screen View (Esc)"
          >
            <Minimize2 className="w-3.5 h-3.5 text-rose-300" />
            <span>Exit Fullscreen [ESC]</span>
          </button>
        </div>
      )}

      {/* Top Map HUD overlay */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-160px)]">
        <div className="bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded shadow-lg backdrop-blur-md flex items-center gap-2 text-xs font-mono text-slate-300">
          <Compass className="w-4 h-4 text-cyan-400" />
          <span>VARUNA GIS / GRID 12-ZONES</span>
          <span className="text-slate-500 hidden sm:inline">|</span>
          <span className="text-[11px] text-cyan-300 hidden sm:inline">DATUM: WGS-84 SYNTHETIC</span>
        </div>

        {/* Reset View & Full Screen Enlarge Shortcut */}
        {!isEnlarged ? (
          <button
            onClick={resetView}
            className="bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/80 hover:border-cyan-400 px-2.5 py-1 rounded shadow-lg backdrop-blur-md flex items-center gap-1.5 text-xs font-mono text-cyan-200 transition cursor-pointer group"
            title="Reset view and view full screen enlarged map for better visibility"
          >
            <Maximize2 className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="font-bold">RESET VIEW (ENLARGE FULLSCREEN)</span>
          </button>
        ) : (
          <div className="bg-cyan-950/90 border border-cyan-700/80 px-2.5 py-1 rounded shadow-lg text-xs font-mono text-cyan-200 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
            <span className="font-bold">ENLARGED VIEWPORT ACTIVE</span>
          </div>
        )}

        {/* Operational Flows Quick Control */}
        <div className="bg-slate-900/95 border border-slate-700/80 px-2 py-1 rounded shadow-lg backdrop-blur-md flex items-center gap-1.5 text-xs font-mono">
          <button
            onClick={() => setLayers((prev) => ({ ...prev, showOperationalFlows: !prev.showOperationalFlows }))}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded transition cursor-pointer text-[11px] font-bold ${
              layers.showOperationalFlows
                ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/50 shadow-sm'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle Operational Flows Visual Layer"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span>OPERATIONAL FLOWS: {layers.showOperationalFlows ? 'ACTIVE' : 'OFF'}</span>
          </button>

          {layers.showOperationalFlows && (
            <div className="flex items-center gap-1 border-l border-slate-700/70 pl-1.5">
              {(['ALL', 'TACTICAL', 'HYDROLOGY', 'EVACUATION'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFlowFilter(cat)}
                  className={`px-1.5 py-0.5 rounded text-[10px] transition cursor-pointer ${
                    flowFilter === cat
                      ? 'bg-cyan-950 text-cyan-200 font-bold border border-cyan-700 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat === 'ALL' ? 'ALL' : cat.slice(0, 4)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Zone Pill */}
        {selectedZoneId && (
          <div className="bg-cyan-950/90 border border-cyan-700/80 px-2.5 py-1 rounded shadow-lg text-xs font-mono text-cyan-200 hidden md:flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
            <span>FOCUSED: {zones.find((z) => z.id === selectedZoneId)?.code}</span>
          </div>
        )}
      </div>

      {/* Synchronized Operational Flow Telemetry Ribbon */}
      {layers.showOperationalFlows && (
        <div className="absolute top-12 left-3 right-3 sm:right-auto z-20 pointer-events-none max-w-xl">
          <div className="bg-slate-950/90 border border-slate-800/90 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-xl text-[11px] font-mono flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                nh27Blocked ? 'bg-rose-500 animate-ping' : 'bg-cyan-400 animate-ping'
              }`}
            />
            <span className="text-slate-300 leading-tight">
              {currentMode === 'MISSION_REPLAY' ? (
                <>
                  <span className="text-cyan-400 font-bold">REPLAY PARALLEL FLOW ({simTimeCode}):</span>{' '}
                  {nh27Blocked
                    ? 'NH-27 severed at km 6.8 (110cm flood depth) — Dynamic bypass flow active along Ring Road East (R-04)'
                    : 'Tactical dispatch convoy Alpha-03 advancing along NH-27 arterial corridor towards Lowland East (Zone C)'}
                </>
              ) : (
                <>
                  <span className="text-cyan-400 font-bold">FLOW STATUS:</span>{' '}
                  {nh27Blocked
                    ? 'Arterial Corridor NH-27 severed at km 6.8 — Tactical Bypass (R-04) engaged (+7 min detour)'
                    : 'Dispatch corridors, breach runoff vectors & civilian evacuation streams fully synchronized'}
                </>
              )}
            </span>
          </div>
        </div>
      )}

      {/* Live Hydrological Telemetry Floating HUD */}
      {layers.showHydrologyHUD && (
        <div className="absolute top-24 left-3 z-20 pointer-events-auto">
          <div className="bg-slate-950/95 border border-cyan-500/50 backdrop-blur-md p-2.5 rounded-lg shadow-2xl text-[11px] font-mono text-slate-200 space-y-1.5 max-w-sm">
            <div className="flex items-center justify-between border-b border-cyan-500/30 pb-1">
              <span className="text-[10px] font-bold text-cyan-300 flex items-center gap-1.5 uppercase tracking-wider">
                <Waves className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                <span>VARUNA HYDRO SIM HUD</span>
              </span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-black ${
                  hydrologicalTelemetry.statusLabel === 'EXTREME_DISASTER'
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    : hydrologicalTelemetry.statusLabel === 'HIGH_FLOOD'
                    ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40'
                    : hydrologicalTelemetry.statusLabel === 'WARNING'
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                    : 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                }`}
              >
                {hydrologicalTelemetry.statusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="bg-slate-900/90 p-1.5 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Rainfall Rate:</span>
                <span className="font-bold text-cyan-300">{floodInputs.heavyRainfallMmHr} mm/h</span>
              </div>
              <div className="bg-slate-900/90 p-1.5 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Dam Release:</span>
                <span className="font-bold text-blue-300">{floodInputs.damReleaseCusecs.toLocaleString()} cfs</span>
              </div>
              <div className="bg-slate-900/90 p-1.5 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Reservoir FRL:</span>
                <span className="font-bold text-indigo-300">{floodInputs.reservoirStoragePercent}% ({hydrologicalTelemetry.damGatesOpen}/6 Gates)</span>
              </div>
              <div className="bg-slate-900/90 p-1.5 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">Drainage Leak:</span>
                <span className={`font-bold ${floodInputs.drainageLeakPercent > 30 ? 'text-rose-400' : 'text-amber-300'}`}>
                  {floodInputs.drainageLeakPercent}% (+{hydrologicalTelemetry.drainageBackflowM3s}m³/s)
                </span>
              </div>
            </div>

            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
              <span className="text-slate-400">
                River: <strong className="text-cyan-300">{hydrologicalTelemetry.riverStageMeters.toFixed(2)}m</strong> &bull; Inundated: <strong className="text-rose-300">{hydrologicalTelemetry.totalInundatedSqKm}km²</strong>
              </span>
              <button
                onClick={runHydrologySimulation}
                className="px-2 py-0.5 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-600/60 text-cyan-200 text-[9px] font-bold transition cursor-pointer flex items-center gap-1"
                title="Re-run Hydrology Flood Calculation"
              >
                <Activity className="w-2.5 h-2.5 text-cyan-400" />
                <span>Simulate</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Right Controls & Layer Toggle */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        {/* Layer Toggle Menu */}
        <div className="relative">
          <button
            onClick={() => setShowLayerMenu(!showLayerMenu)}
            className="p-2 rounded bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white shadow-lg transition cursor-pointer"
            title="Toggle Map Layers"
          >
            <Layers className="w-4 h-4 text-cyan-400" />
          </button>

          {showLayerMenu && (
            <div className="absolute right-0 mt-2 w-60 bg-slate-900/95 border border-slate-700 rounded-lg shadow-2xl p-3 z-30 text-xs font-mono text-slate-300 space-y-2">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pb-1 border-b border-slate-800">
                GIS Map Layers
              </div>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span className="text-cyan-300 font-semibold">Operational Flows & Vectors</span>
                <input
                  type="checkbox"
                  checked={layers.showOperationalFlows}
                  onChange={(e) => setLayers({ ...layers, showOperationalFlows: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span>Flood Extent Zones</span>
                <input
                  type="checkbox"
                  checked={layers.showFloods}
                  onChange={(e) => setLayers({ ...layers, showFloods: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span>Road Network & Bridges</span>
                <input
                  type="checkbox"
                  checked={layers.showRoads}
                  onChange={(e) => setLayers({ ...layers, showRoads: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span>Active Incident Markers</span>
                <input
                  type="checkbox"
                  checked={layers.showIncidents}
                  onChange={(e) => setLayers({ ...layers, showIncidents: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span>Hospitals & Shelters</span>
                <input
                  type="checkbox"
                  checked={layers.showFacilities}
                  onChange={(e) => setLayers({ ...layers, showFacilities: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span>Deployed Resources</span>
                <input
                  type="checkbox"
                  checked={layers.showResources}
                  onChange={(e) => setLayers({ ...layers, showResources: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span>Dispatch Routes</span>
                <input
                  type="checkbox"
                  checked={layers.showRoutes}
                  onChange={(e) => setLayers({ ...layers, showRoutes: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span className="text-amber-300">Warehouses & Supply Hubs</span>
                <input
                  type="checkbox"
                  checked={layers.showWarehouses}
                  onChange={(e) => setLayers({ ...layers, showWarehouses: e.target.checked })}
                  className="rounded accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span className="text-emerald-300">Bridges & River Crossings</span>
                <input
                  type="checkbox"
                  checked={layers.showBridges}
                  onChange={(e) => setLayers({ ...layers, showBridges: e.target.checked })}
                  className="rounded accent-emerald-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span className="text-blue-300">City Drainage & Sluices</span>
                <input
                  type="checkbox"
                  checked={layers.showDrainage}
                  onChange={(e) => setLayers({ ...layers, showDrainage: e.target.checked })}
                  className="rounded accent-blue-500"
                />
              </label>
              <label className="flex items-center justify-between cursor-pointer hover:text-white">
                <span className="text-cyan-300">Hydrological Telemetry HUD</span>
                <input
                  type="checkbox"
                  checked={layers.showHydrologyHUD}
                  onChange={(e) => setLayers({ ...layers, showHydrologyHUD: e.target.checked })}
                  className="rounded accent-cyan-500"
                />
              </label>
            </div>
          )}
        </div>

        {/* Zoom In */}
        <button
          onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
          className="p-2 rounded bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white shadow-lg transition cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        {/* Zoom Out */}
        <button
          onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.2))}
          className="p-2 rounded bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white shadow-lg transition cursor-pointer"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        {/* Reset View & Full Screen Enlarge Toggle */}
        <button
          onClick={isEnlarged ? resetExtentOnly : resetView}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border shadow-lg transition cursor-pointer text-xs font-mono font-medium ${
            isEnlarged
              ? 'bg-cyan-950/90 border-cyan-500/80 text-cyan-200 hover:bg-cyan-900'
              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-300 hover:text-cyan-300 hover:border-cyan-600/50'
          }`}
          title={isEnlarged ? "Reset Zoom & Pan to default extent (100%)" : "Reset View and open enlarged full screen map for better visibility"}
        >
          {isEnlarged ? (
            <>
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Reset Extent</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Reset & Enlarge</span>
            </>
          )}
        </button>

        {/* Exit Full Screen Button (Only when enlarged) */}
        {isEnlarged && (
          <button
            onClick={() => setIsEnlarged(false)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-950/90 hover:bg-rose-900 border border-rose-700/80 text-rose-200 hover:text-white shadow-lg transition cursor-pointer text-xs font-mono font-bold"
            title="Exit Full Screen View (Esc)"
          >
            <Minimize2 className="w-3.5 h-3.5 text-rose-300" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        )}
      </div>

      {/* Bottom Map Legend */}
      <div className="absolute bottom-3 left-3 z-20 bg-slate-900/95 border border-slate-700/80 px-3 py-2 rounded-lg shadow-xl backdrop-blur-md text-[11px] font-mono text-slate-300 flex flex-wrap items-center gap-3">
        <span className="text-slate-400 font-bold uppercase text-[10px]">SEVERITY:</span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/80 border border-rose-400" />
          <span>Critical</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-500/80 border border-orange-400" />
          <span>High</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/80 border border-amber-400" />
          <span>Moderate</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-teal-500/80 border border-teal-400" />
          <span>Low</span>
        </div>
        <span className="text-slate-600">|</span>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-1 bg-cyan-400 inline-block rounded-full" />
          <span className="text-cyan-300 font-bold">Tactical Convoy</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-1 bg-emerald-400 inline-block rounded-full" />
          <span className="text-emerald-300 font-bold">Bypass Detour</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-1 bg-blue-400 inline-block rounded-full" />
          <span className="text-blue-300">Breach Inundation</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3.5 h-1 bg-amber-400 inline-block rounded-full" />
          <span className="text-amber-300">Civilian Evac</span>
        </div>
        {nh27Blocked && (
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-1 bg-rose-500 inline-block rounded-full" />
            <span className="text-rose-400 font-bold">Severed Corridor</span>
          </div>
        )}
      </div>

      {/* Hover Tooltip Card */}
      {hoveredEntity && (
        <div
          className="absolute z-30 pointer-events-none bg-slate-950/95 border border-cyan-700/80 rounded px-2.5 py-1.5 shadow-xl text-xs font-mono"
          style={{
            left: Math.min(window.innerWidth - 200, hoveredEntity.x + 15),
            top: Math.max(10, hoveredEntity.y - 45)
          }}
        >
          <div className="font-bold text-white flex items-center gap-1.5">
            {hoveredEntity.severity && (
              <span
                className={`w-2 h-2 rounded-full ${
                  hoveredEntity.severity === 'CRITICAL'
                    ? 'bg-rose-500'
                    : hoveredEntity.severity === 'HIGH'
                    ? 'bg-orange-500'
                    : 'bg-amber-500'
                }`}
              />
            )}
            {hoveredEntity.title}
          </div>
          <div className="text-[10px] text-slate-400">{hoveredEntity.sub}</div>
        </div>
      )}

      {/* SVG Canvas */}
      <div className="flex-1 w-full h-full cursor-grab active:cursor-grabbing overflow-hidden">
        <svg
          viewBox="0 0 1000 800"
          className="w-full h-full"
          preserveAspectRatio="xMidYMid meet"
          style={{
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
            transformOrigin: '50% 50%',
            transition: isPanning ? 'none' : 'transform 0.15s ease-out'
          }}
        >
          <defs>
            {/* Grid Pattern */}
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(30, 41, 59, 0.4)" strokeWidth="0.6" />
            </pattern>

            {/* Flood Hatch Pattern */}
            <pattern id="floodHatch" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(56, 189, 248, 0.25)" strokeWidth="1.2" />
            </pattern>

            {/* Inundation Depth Glow Filter */}
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Directional Flow Arrow Markers */}
            <marker id="flow-arrow-cyan" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#22d3ee" />
            </marker>
            <marker id="flow-arrow-emerald" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#10b981" />
            </marker>
            <marker id="flow-arrow-amber" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#f59e0b" />
            </marker>
            <marker id="flow-arrow-rose" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#f43f5e" />
            </marker>
            <marker id="flow-arrow-water" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 8 5 L 0 9 z" fill="#38bdf8" />
            </marker>

            {/* Gradient for dynamic bypass */}
            <linearGradient id="flowBypassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="50%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>
          </defs>

          {/* Background Tactical Grid */}
          <rect width="1000" height="800" fill="#040812" />
          <rect width="1000" height="800" fill="url(#grid)" />

          {/* Natural Waterways / Varuna River Basin & Dam Reservoir */}
          <g id="waterways" opacity="0.85">
            {/* Upstream Varuna Reservoir Basin (Top-Left) */}
            <polygon
              points="40,35 150,25 215,65 240,135 190,185 120,175 40,115"
              fill="#0c4a6e"
              stroke="#0284c7"
              strokeWidth="2.5"
              opacity="0.9"
            />
            {/* Reservoir Water Ripple Lines */}
            <path d="M 60 70 Q 120 65 180 80" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.5" strokeDasharray="6,4" />
            <path d="M 70 110 Q 130 105 190 120" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.5" strokeDasharray="6,4" />

            {/* Varuna Dam Barrier Wall */}
            <line x1="170" y1="135" x2="235" y2="185" stroke="#0f172a" strokeWidth="10" strokeLinecap="round" />
            <line x1="170" y1="135" x2="235" y2="185" stroke="#cbd5e1" strokeWidth="5" strokeLinecap="round" />
            {/* Dam Radial Spillway Gates */}
            <circle cx="185" cy="148" r="3.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
            <circle cx="198" cy="158" r="3.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
            <circle cx="212" cy="168" r="3.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
            <circle cx="224" cy="177" r="3.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />

            {/* Dam Spillway Discharge Plumes */}
            <path
              d="M 205 165 Q 240 180 270 200"
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="6"
              strokeDasharray="4,4"
              opacity="0.8"
            />

            {/* Dam Label */}
            <rect x="55" y="45" width="130" height="28" rx="3" fill="#020617" stroke="#0284c7" strokeWidth="1" opacity="0.9" />
            <text x="62" y="58" fill="#e0f2fe" fontSize="8" fontWeight="bold" fontFamily="monospace">
              VARUNA DAM & RESERVOIR
            </text>
            <text x="62" y="68" fill="#7dd3fc" fontSize="7.5" fontFamily="monospace">
              {floodInputs.reservoirStoragePercent}% FRL | {floodInputs.damReleaseCusecs.toLocaleString()} CFS
            </text>

            {/* North Retention Lake */}
            <ellipse cx="780" cy="110" rx="42" ry="22" fill="#0369a1" stroke="#38bdf8" strokeWidth="1.5" opacity="0.8" />
            <text x="780" y="113" textAnchor="middle" fill="#bae6fd" fontSize="7.5" fontFamily="monospace">
              NORTH RETENTION WETLAND
            </text>

            {/* South Retention Basin */}
            <ellipse cx="370" cy="640" rx="55" ry="26" fill="#0369a1" stroke="#38bdf8" strokeWidth="1.5" opacity="0.8" />
            <text x="370" y="643" textAnchor="middle" fill="#bae6fd" fontSize="7.5" fontFamily="monospace">
              SOUTH BUFFER BASIN
            </text>

            {/* East Coastal Estuary */}
            <path
              d="M 910 580 Q 940 560 990 600 L 990 790 L 890 790 Z"
              fill="#075985"
              stroke="#0284c7"
              strokeWidth="2"
              opacity="0.85"
            />
            <text x="945" y="690" textAnchor="middle" fill="#bae6fd" fontSize="8" fontWeight="bold" fontFamily="monospace">
              PORT ESTUARY / SEA
            </text>

            {/* Main Varuna River Channel */}
            <path
              d="M 120 180 Q 280 220 450 210 T 700 280 T 890 380 T 960 480"
              fill="none"
              stroke="#0369a1"
              strokeWidth="24"
              strokeLinecap="round"
            />
            <path
              d="M 120 180 Q 280 220 450 210 T 700 280 T 890 380 T 960 480"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="4"
              strokeDasharray="8,6"
            />

            {/* North Drainage Feeder */}
            <path
              d="M 520 80 Q 510 140 480 210"
              fill="none"
              stroke="#0284c7"
              strokeWidth="12"
              strokeLinecap="round"
            />

            {/* East Breach Canal */}
            <path
              d="M 680 270 Q 690 340 680 430 Q 670 480 750 540"
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="10"
              strokeLinecap="round"
            />

            {/* Water flow direction markers */}
            <text x="320" y="235" fill="#7dd3fc" fontSize="9" fontFamily="monospace" opacity="0.8">
              &gt;&gt; VARUNA RIVER ({hydrologicalTelemetry.riverStageMeters.toFixed(1)}m STAGE) &gt;&gt;
            </text>
            <text x="730" y="325" fill="#7dd3fc" fontSize="8" fontFamily="monospace" opacity="0.85">
              &gt;&gt; EAST CANAL BREACH &gt;&gt;
            </text>
          </g>

          {/* 1. Zone Polygons & Flood Inundation */}
          {layers.showZones && (
            <g id="zone-polygons">
              {zones.map((zone) => {
                const isSelected = zone.id === selectedZoneId;
                const fill = getZoneFill(zone.severity, isSelected);
                const stroke = getZoneStroke(zone.severity, isSelected);
                const points = getPolygonPoints(zone.coordinates.polygon);

                return (
                  <g
                    key={zone.id}
                    onClick={() => selectZone(zone.id)}
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredEntity({
                        title: `${zone.code} — ${zone.name}`,
                        sub: `Pop: ${zone.populationExposed.toLocaleString()} | Severity: ${zone.severity} | Priority: #${zone.priorityRank}`,
                        x: e.clientX,
                        y: e.clientY,
                        severity: zone.severity
                      });
                    }}
                    onMouseLeave={() => setHoveredEntity(null)}
                  >
                    {/* Zone Boundary Polygon */}
                    <polygon
                      points={points}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : 1.5}
                      strokeDasharray={zone.severity === 'CRITICAL' ? 'none' : undefined}
                      className="hover:opacity-90"
                    />

                    {/* Flood Inundation Hatch if water level > 3m */}
                    {layers.showFloods && zone.waterLevelMeters >= 3.0 && (
                      <polygon points={points} fill="url(#floodHatch)" opacity="0.6" pointerEvents="none" />
                    )}

                    {/* Zone Label & Rank Badge */}
                    <text
                      x={zone.coordinates.x}
                      y={zone.coordinates.y - 12}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize={isSelected ? '13' : '11'}
                      fontWeight="bold"
                      fontFamily="monospace"
                      pointerEvents="none"
                      style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
                    >
                      {zone.code}
                    </text>
                    <text
                      x={zone.coordinates.x}
                      y={zone.coordinates.y + 3}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="9"
                      fontFamily="sans-serif"
                      pointerEvents="none"
                      style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
                    >
                      {zone.name}
                    </text>

                    {/* Severity Pill Badge */}
                    <rect
                      x={zone.coordinates.x - 28}
                      y={zone.coordinates.y + 10}
                      width="56"
                      height="14"
                      rx="3"
                      fill={
                        zone.severity === 'CRITICAL'
                          ? '#be123c'
                          : zone.severity === 'HIGH'
                          ? '#c2410c'
                          : zone.severity === 'MODERATE'
                          ? '#b45309'
                          : '#0f766e'
                      }
                      opacity="0.9"
                    />
                    <text
                      x={zone.coordinates.x}
                      y={zone.coordinates.y + 20}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="8"
                      fontWeight="bold"
                      fontFamily="monospace"
                      pointerEvents="none"
                    >
                      {zone.severity} #{zone.priorityRank}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* 2. Road Network Segments */}
          {layers.showRoads && (
            <g id="road-network">
              {roads.map((road) => {
                const isNh27 = road.id === 'road-nh27-main';
                const isBlocked = road.status === 'BLOCKED' || (isNh27 && nh27Blocked);
                const isCaution = road.status === 'CAUTION';
                const isFlooded = road.status === 'FLOODED';

                const strokeColor = isBlocked
                  ? '#f43f5e'
                  : isFlooded
                  ? '#fb923c'
                  : isCaution
                  ? '#fbbf24'
                  : '#38bdf8';

                const strokeWidth = road.criticalRoute ? 4.5 : 3;
                const pathData = road.coordinates
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`)
                  .join(' ');

                // Midpoint for road label
                const mid = road.coordinates[Math.floor(road.coordinates.length / 2)];

                return (
                  <g
                    key={road.id}
                    onMouseEnter={(e) =>
                      setHoveredEntity({
                        title: road.name,
                        sub: `Status: ${isBlocked ? 'BLOCKED' : road.status} | Depth: ${
                          isBlocked ? '110cm' : road.inundationDepthCm + 'cm'
                        } | Access: ${isBlocked ? '0%' : road.accessibilityPercent + '%'}`,
                        x: e.clientX,
                        y: e.clientY
                      })
                    }
                    onMouseLeave={() => setHoveredEntity(null)}
                  >
                    {/* Shadow underlay */}
                    <path d={pathData} fill="none" stroke="#020617" strokeWidth={strokeWidth + 3} />

                    {/* Actual Road Line */}
                    <path
                      d={pathData}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      strokeDasharray={isBlocked ? '6,4' : isCaution ? '8,4' : 'none'}
                      opacity={isBlocked ? 0.9 : 0.85}
                    />

                    {/* Blocked Marker (Red X) if road is blocked */}
                    {isBlocked && (
                      <g transform={`translate(${mid[0]}, ${mid[1]})`}>
                        <circle r="9" fill="#9f1239" stroke="#fda4af" strokeWidth="1.5" />
                        <line x1="-5" y1="-5" x2="5" y2="5" stroke="#ffffff" strokeWidth="2" />
                        <line x1="5" y1="-5" x2="-5" y2="5" stroke="#ffffff" strokeWidth="2" />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* 3. Dispatch Recommended Route Vector */}
          {layers.showRoutes && activeRoutes.length > 0 && (
            <g id="recommended-route">
              {activeRoutes
                .filter((r) => r.isRecommended)
                .map((route) => {
                  const pathData = route.waypoints
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`)
                    .join(' ');

                  return (
                    <g key={route.id}>
                      {/* Pulsing highlight corridor */}
                      <path
                        d={pathData}
                        fill="none"
                        stroke="#06b6d4"
                        strokeWidth="8"
                        strokeLinecap="round"
                        opacity="0.35"
                        filter="url(#glow)"
                      />
                      <path
                        d={pathData}
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray="10,6"
                      >
                        <animate
                          attributeName="stroke-dashoffset"
                          from="32"
                          to="0"
                          dur="1.2s"
                          repeatCount="indefinite"
                        />
                      </path>
                    </g>
                  );
                })}
            </g>
          )}

          {/* 3b. Operational Flows Layer (Tactical Convoys, Dynamic Rerouting, Breach Hydrology & Evacuation Vectors) */}
          {layers.showOperationalFlows && (
            <g id="operational-flows">
              {/* 1. HYDROLOGICAL BREACH & INUNDATION FLOW VECTORS */}
              {(flowFilter === 'ALL' || flowFilter === 'HYDROLOGY') && (
                <g id="hydrological-flows" opacity={0.92}>
                  {/* East Embankment Breach Main Surge Vector */}
                  <g>
                    <path
                      d="M 680 270 Q 695 320 670 360 Q 650 410 630 450"
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="14"
                      strokeLinecap="round"
                      opacity={0.35}
                    />
                    <path
                      d="M 680 270 Q 695 320 670 360 Q 650 410 630 450"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="14,8"
                      markerEnd="url(#flow-arrow-water)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="44"
                        to="0"
                        dur="1.3s"
                        repeatCount="indefinite"
                      />
                    </path>
                    {/* Water Inflow Telemetry Badge */}
                    <g transform="translate(685, 315)">
                      <rect
                        x="-10"
                        y="-10"
                        width="155"
                        height="19"
                        rx="4"
                        fill="#032030"
                        stroke="#0284c7"
                        strokeWidth="1"
                        opacity={0.92}
                      />
                      <text
                        x="68"
                        y="3.5"
                        fill="#7dd3fc"
                        fontSize="9"
                        fontWeight="bold"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        🌊 SURGE: +1.4 m/s (14.2k Cusec)
                      </text>
                    </g>
                  </g>

                  {/* North Drainage Basin Ingress Vector */}
                  <g>
                    <path
                      d="M 520 80 Q 505 145 480 215"
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="8"
                      strokeLinecap="round"
                      opacity={0.3}
                    />
                    <path
                      d="M 520 80 Q 505 145 480 215"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="3"
                      strokeDasharray="10,6"
                      markerEnd="url(#flow-arrow-water)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="32"
                        to="0"
                        dur="1.5s"
                        repeatCount="indefinite"
                      />
                    </path>
                    <g transform="translate(505, 140)">
                      <rect
                        x="-6"
                        y="-9"
                        width="118"
                        height="18"
                        rx="3"
                        fill="#032030"
                        stroke="#0284c7"
                        strokeWidth="0.8"
                        opacity={0.9}
                      />
                      <text
                        x="53"
                        y="3.5"
                        fill="#38bdf8"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        RUNOFF: +0.9 m/s
                      </text>
                    </g>
                  </g>

                  {/* Industrial Retention Basin Seepage Branch */}
                  <g>
                    <path
                      d="M 680 270 Q 735 330 770 380 Q 790 435 780 490"
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="6"
                      opacity={0.25}
                    />
                    <path
                      d="M 680 270 Q 735 330 770 380 Q 790 435 780 490"
                      fill="none"
                      stroke="#7dd3fc"
                      strokeWidth="2.5"
                      strokeDasharray="8,6"
                      markerEnd="url(#flow-arrow-water)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="28"
                        to="0"
                        dur="1.8s"
                        repeatCount="indefinite"
                      />
                    </path>
                    <g transform="translate(735, 350)">
                      <rect
                        x="-4"
                        y="-8"
                        width="115"
                        height="16"
                        rx="3"
                        fill="#0c1d2e"
                        stroke="#0369a1"
                        strokeWidth="0.7"
                        opacity={0.9}
                      />
                      <text
                        x="53.5"
                        y="3.5"
                        fill="#93c5fd"
                        fontSize="8"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        RETENTION SEEPAGE
                      </text>
                    </g>
                  </g>
                </g>
              )}

              {/* 2. CIVILIAN EVACUATION CORRIDOR FLOWS */}
              {(flowFilter === 'ALL' || flowFilter === 'EVACUATION') && (
                <g id="evacuation-flows">
                  {/* Stream 1: Lowland East to North Levee High Ground Shelter-07 */}
                  <g>
                    <path
                      d="M 670 360 Q 640 270 670 160"
                      fill="none"
                      stroke="#064e3b"
                      strokeWidth="8"
                      strokeLinecap="round"
                      opacity={0.35}
                    />
                    <path
                      d="M 670 360 Q 640 270 670 160"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray="9,6"
                      markerEnd="url(#flow-arrow-emerald)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="30"
                        to="0"
                        dur="1.6s"
                        repeatCount="indefinite"
                      />
                    </path>
                    {/* Moving civilian cluster marker */}
                    <circle r="4" fill="#a7f3d0" stroke="#065f46" strokeWidth="1.5">
                      <animateMotion
                        path="M 670 360 Q 640 270 670 160"
                        dur="6s"
                        repeatCount="indefinite"
                      />
                    </circle>
                    <g transform="translate(625, 235)">
                      <rect
                        x="-8"
                        y="-9"
                        width="170"
                        height="18"
                        rx="4"
                        fill="#06281e"
                        stroke="#059669"
                        strokeWidth="0.9"
                        opacity={0.94}
                      />
                      <text
                        x="77"
                        y="3.5"
                        fill="#6ee7b7"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        🚶 EVAC 1: ~180/hr → SHELTER-07
                      </text>
                    </g>
                  </g>

                  {/* Stream 2: Zone C & South East to South High Ground Shelter-02 */}
                  <g>
                    <path
                      d="M 670 360 Q 600 480 520 600 Q 440 670 390 720"
                      fill="none"
                      stroke="#78350f"
                      strokeWidth="8"
                      strokeLinecap="round"
                      opacity={0.3}
                    />
                    <path
                      d="M 670 360 Q 600 480 520 600 Q 440 670 390 720"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray="10,6"
                      markerEnd="url(#flow-arrow-amber)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="32"
                        to="0"
                        dur="1.8s"
                        repeatCount="indefinite"
                      />
                    </path>
                    {/* Moving civilian cluster marker */}
                    <circle r="4" fill="#fde68a" stroke="#92400e" strokeWidth="1.5">
                      <animateMotion
                        path="M 670 360 Q 600 480 520 600 Q 440 670 390 720"
                        dur="8s"
                        repeatCount="indefinite"
                      />
                    </circle>
                    <g transform="translate(485, 565)">
                      <rect
                        x="-8"
                        y="-9"
                        width="180"
                        height="18"
                        rx="4"
                        fill="#291804"
                        stroke="#d97706"
                        strokeWidth="0.9"
                        opacity={0.94}
                      />
                      <text
                        x="82"
                        y="3.5"
                        fill="#fcd34d"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        🚶 EVAC 2: ~260/hr → SOUTH HIGH GRD
                      </text>
                    </g>
                  </g>
                </g>
              )}

              {/* 3. TACTICAL CONVOY DISPATCH, SEVERANCE & DYNAMIC DETOUR FLOWS */}
              {(flowFilter === 'ALL' || flowFilter === 'TACTICAL') && (
                <g id="tactical-flows">
                  {/* Primary Arterial Flow (NH-27 / Alpha-03) */}
                  {nh27Blocked ? (
                    // When NH-27 is blocked at km 6.8:
                    <g id="nh27-severed-flow">
                      {/* Active clear approach corridor */}
                      <path
                        d="M 240 480 L 350 470 L 480 450 L 540 430 L 585 405"
                        fill="none"
                        stroke="#0891b2"
                        strokeWidth="8"
                        strokeLinecap="round"
                        opacity={0.4}
                      />
                      <path
                        d="M 240 480 L 350 470 L 480 450 L 540 430 L 585 405"
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray="10,6"
                        markerEnd="url(#flow-arrow-cyan)"
                      >
                        <animate
                          attributeName="stroke-dashoffset"
                          from="32"
                          to="0"
                          dur="1.2s"
                          repeatCount="indefinite"
                        />
                      </path>

                      {/* Moving convoy truck beacon up to diversion point */}
                      <circle r="5" fill="#22d3ee" stroke="#083344" strokeWidth="2">
                        <animateMotion
                          path="M 240 480 L 350 470 L 480 450 L 540 430 L 585 405"
                          dur="4.5s"
                          repeatCount="indefinite"
                        />
                      </circle>

                      {/* Approach label */}
                      <g transform="translate(360, 480)">
                        <rect
                          x="-6"
                          y="-9"
                          width="165"
                          height="18"
                          rx="4"
                          fill="#082f49"
                          stroke="#0284c7"
                          strokeWidth="0.8"
                          opacity={0.92}
                        />
                        <text
                          x="76.5"
                          y="3.5"
                          fill="#bae6fd"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          ALPHA-03 DISPATCHED (APPROACH)
                        </text>
                      </g>

                      {/* Severed submerged segment beyond km 6.8 */}
                      <path
                        d="M 585 405 L 615 385 L 670 360"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="5"
                        strokeDasharray="6,5"
                        strokeLinecap="round"
                        opacity={0.85}
                      />

                      {/* Acute Obstruction Hazard Ring at km 6.8 */}
                      <g transform="translate(595, 398)">
                        {/* Expanding alert pulse wave */}
                        <circle r="18" fill="none" stroke="#f43f5e" strokeWidth="2" opacity={0.7}>
                          <animate
                            attributeName="r"
                            values="10;24;10"
                            dur="1.6s"
                            repeatCount="indefinite"
                          />
                          <animate
                            attributeName="opacity"
                            values="0.9;0.1;0.9"
                            dur="1.6s"
                            repeatCount="indefinite"
                          />
                        </circle>
                        {/* Warning cross badge */}
                        <circle r="11" fill="#be123c" stroke="#ffffff" strokeWidth="1.5" />
                        <line x1="-5" y1="-5" x2="5" y2="5" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                        <line x1="5" y1="-5" x2="-5" y2="5" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />

                        {/* Obstruction Callout Box */}
                        <g transform="translate(18, -26)">
                          <rect
                            x="0"
                            y="0"
                            width="200"
                            height="34"
                            rx="4"
                            fill="#4c0519"
                            stroke="#f43f5e"
                            strokeWidth="1.2"
                            filter="url(#glow)"
                          />
                          <text
                            x="100"
                            y="14"
                            fill="#fecdd3"
                            fontSize="9"
                            fontFamily="monospace"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            ⚠️ SEVERED AT KM 6.8
                          </text>
                          <text
                            x="100"
                            y="26"
                            fill="#fda4af"
                            fontSize="8"
                            fontFamily="monospace"
                            textAnchor="middle"
                          >
                            DEPTH 110cm | DIVERSION ENFORCED
                          </text>
                        </g>
                      </g>

                      {/* ACTIVE DYNAMIC BYPASS ROUTE (Ring Road East R-04) */}
                      <g id="r04-active-detour">
                        {/* Wide glowing bypass aura */}
                        <path
                          d="M 480 450 Q 530 520 610 480 Q 670 360 760 410"
                          fill="none"
                          stroke="url(#flowBypassGrad)"
                          strokeWidth="8"
                          strokeLinecap="round"
                          opacity={0.4}
                          filter="url(#glow)"
                        />
                        <path
                          d="M 480 450 Q 530 520 610 480 Q 670 360 760 410"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray="12,6"
                          markerEnd="url(#flow-arrow-emerald)"
                        >
                          <animate
                            attributeName="stroke-dashoffset"
                            from="36"
                            to="0"
                            dur="1.1s"
                            repeatCount="indefinite"
                          />
                        </path>

                        {/* Moving rerouted convoy beacon traveling R-04 */}
                        <circle r="6" fill="#10b981" stroke="#ffffff" strokeWidth="1.8">
                          <animateMotion
                            path="M 480 450 Q 530 520 610 480 Q 670 360 760 410"
                            dur="5s"
                            repeatCount="indefinite"
                          />
                        </circle>

                        {/* Tactical Detour Justification Badge */}
                        <g transform="translate(540, 505)">
                          <rect
                            x="-10"
                            y="-11"
                            width="235"
                            height="22"
                            rx="4"
                            fill="#06281e"
                            stroke="#10b981"
                            strokeWidth="1.2"
                            filter="url(#glow)"
                          />
                          <text
                            x="107"
                            y="4.5"
                            fill="#a7f3d0"
                            fontSize="8.8"
                            fontFamily="monospace"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            🔀 DYNAMIC RE-ROUTE (R-04) | +7 MIN BYPASS
                          </text>
                        </g>
                      </g>
                    </g>
                  ) : (
                    // When NH-27 is CLEAR / INTACT:
                    <g id="nh27-clear-flow">
                      <path
                        d="M 240 480 L 350 470 L 480 450 L 540 430 L 600 390 L 670 360"
                        fill="none"
                        stroke="#0891b2"
                        strokeWidth="8"
                        strokeLinecap="round"
                        opacity={0.4}
                      />
                      <path
                        d="M 240 480 L 350 470 L 480 450 L 540 430 L 600 390 L 670 360"
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray="12,6"
                        markerEnd="url(#flow-arrow-cyan)"
                      >
                        <animate
                          attributeName="stroke-dashoffset"
                          from="36"
                          to="0"
                          dur="1.2s"
                          repeatCount="indefinite"
                        />
                      </path>

                      {/* Moving convoy beacon along full route */}
                      <circle r="6" fill="#22d3ee" stroke="#083344" strokeWidth="2">
                        <animateMotion
                          path="M 240 480 L 350 470 L 480 450 L 540 430 L 600 390 L 670 360"
                          dur="6s"
                          repeatCount="indefinite"
                        />
                      </circle>

                      {/* Unobstructed route badge */}
                      <g transform="translate(490, 410)">
                        <rect
                          x="-8"
                          y="-10"
                          width="215"
                          height="20"
                          rx="4"
                          fill="#082f49"
                          stroke="#0284c7"
                          strokeWidth="1"
                          opacity={0.92}
                        />
                        <text
                          x="99.5"
                          y="4"
                          fill="#e0f2fe"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          🚚 CONVOY ALPHA-03 (52 km/h) → CLINIC
                        </text>
                      </g>

                      {/* Standby Contingency Bypass Route (R-04) in standby mode */}
                      <path
                        d="M 480 450 Q 530 520 610 480 Q 670 360 760 410"
                        fill="none"
                        stroke="#334155"
                        strokeWidth="2.5"
                        strokeDasharray="6,5"
                        opacity={0.5}
                      />
                      <text
                        x="575"
                        y="515"
                        fill="#64748b"
                        fontSize="8"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        STANDBY CONTINGENCY (R-04)
                      </text>
                    </g>
                  )}

                  {/* Secondary Bravo-02 Swiftwater Patrol Flow */}
                  <g id="bravo-swiftwater-flow">
                    <path
                      d="M 380 310 L 430 270 L 480 220"
                      fill="none"
                      stroke="#14b8a6"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray="8,5"
                      markerEnd="url(#flow-arrow-emerald)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="26"
                        to="0"
                        dur="1.4s"
                        repeatCount="indefinite"
                      />
                    </path>
                    <circle r="4.5" fill="#2dd4bf" stroke="#134e4a" strokeWidth="1.5">
                      <animateMotion
                        path="M 380 310 L 430 270 L 480 220"
                        dur="4s"
                        repeatCount="indefinite"
                      />
                    </circle>
                    <g transform="translate(390, 275)">
                      <rect
                        x="-4"
                        y="-8"
                        width="145"
                        height="16"
                        rx="3"
                        fill="#042f2e"
                        stroke="#0d9488"
                        strokeWidth="0.8"
                        opacity={0.9}
                      />
                      <text
                        x="68.5"
                        y="3.5"
                        fill="#5eead4"
                        fontSize="8"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        🚤 BRAVO-02 SWIFTWATER
                      </text>
                    </g>
                  </g>

                  {/* Critical Facility Perimeter Protection Flow: Hospital Dewatering Ring */}
                  <g id="hospital-dewatering-flow" transform="translate(760, 410)">
                    {/* Concentric rotating protective perimeter */}
                    <circle
                      r="26"
                      fill="none"
                      stroke="#14b8a6"
                      strokeWidth="2"
                      strokeDasharray="8,4"
                      opacity={0.8}
                    >
                      <animateTransform
                        attributeName="transform"
                        type="rotate"
                        from="0"
                        to="360"
                        dur="12s"
                        repeatCount="indefinite"
                      />
                    </circle>
                    {/* Active discharge water vector */}
                    <path
                      d="M 24 10 L 55 35"
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2.5"
                      strokeDasharray="6,4"
                      markerEnd="url(#flow-arrow-cyan)"
                    >
                      <animate
                        attributeName="stroke-dashoffset"
                        from="20"
                        to="0"
                        dur="1s"
                        repeatCount="indefinite"
                      />
                    </path>
                    <g transform="translate(25, 42)">
                      <rect
                        x="-6"
                        y="-8"
                        width="135"
                        height="16"
                        rx="3"
                        fill="#083344"
                        stroke="#06b6d4"
                        strokeWidth="0.8"
                        opacity={0.92}
                      />
                      <text
                        x="61.5"
                        y="3.5"
                        fill="#67e8f9"
                        fontSize="8"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        PUMP: 8,000 L/min OUTFLOW
                      </text>
                    </g>
                  </g>
                </g>
              )}
            </g>
          )}

          {/* 4. Critical Facilities (Hospitals & Shelters) */}
          {layers.showFacilities && (
            <g id="facilities">
              {/* Hospitals */}
              {hospitals.map((hosp) => (
                <g
                  key={hosp.id}
                  transform={`translate(${hosp.coordinates.x}, ${hosp.coordinates.y})`}
                  className="cursor-pointer"
                  onMouseEnter={(e) =>
                    setHoveredEntity({
                      title: hosp.name,
                      sub: `Beds: ${hosp.occupiedBeds}/${hosp.totalBeds} (${Math.round(
                        (hosp.occupiedBeds / hosp.totalBeds) * 100
                      )}%) | ICU: ${hosp.icuAvailable} avail | Flood: ${hosp.floodRisk}`,
                      x: e.clientX,
                      y: e.clientY
                    })
                  }
                  onMouseLeave={() => setHoveredEntity(null)}
                >
                  <circle
                    r="11"
                    fill={hosp.status === 'CRITICAL' ? '#991b1b' : '#065f46'}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    className="shadow"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                  >
                    H
                  </text>
                </g>
              ))}

              {/* Shelters */}
              {shelters.map((sh) => (
                <g
                  key={sh.id}
                  transform={`translate(${sh.coordinates.x}, ${sh.coordinates.y})`}
                  className="cursor-pointer"
                  onMouseEnter={(e) =>
                    setHoveredEntity({
                      title: sh.name,
                      sub: `Occupancy: ${sh.currentOccupants}/${sh.capacity} (${Math.round(
                        (sh.currentOccupants / sh.capacity) * 100
                      )}%) | Food: ${sh.suppliesDaysRemaining}d remaining`,
                      x: e.clientX,
                      y: e.clientY
                    })
                  }
                  onMouseLeave={() => setHoveredEntity(null)}
                >
                  <rect
                    x="-8"
                    y="-8"
                    width="16"
                    height="16"
                    rx="3"
                    fill={sh.status === 'FULL' ? '#c2410c' : '#1e3a8a'}
                    stroke="#93c5fd"
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    S
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* 5. Incidents Markers */}
          {layers.showIncidents && (
            <g id="incidents">
              {incidents
                .filter((inc) => inc.status !== 'RESOLVED')
                .map((inc) => {
                  const isCritical = inc.severity === 'CRITICAL';
                  const markerColor = isCritical ? '#f43f5e' : inc.severity === 'HIGH' ? '#f97316' : '#f59e0b';

                  return (
                    <g
                      key={inc.id}
                      transform={`translate(${inc.coordinates.x}, ${inc.coordinates.y})`}
                      className="cursor-pointer"
                      onClick={() => selectIncident(inc.id)}
                      onMouseEnter={(e) =>
                        setHoveredEntity({
                          title: `Incident: ${inc.type} (${inc.severity})`,
                          sub: `${inc.description} [${inc.peopleAffected} affected]`,
                          x: e.clientX,
                          y: e.clientY,
                          severity: inc.severity
                        })
                      }
                      onMouseLeave={() => setHoveredEntity(null)}
                    >
                      {/* Pulsing ring on critical incidents */}
                      {isCritical && (
                        <circle r="12" fill="none" stroke="#f43f5e" strokeWidth="1.5" opacity="0.7">
                          <animate attributeName="r" values="8;16;8" dur="1.8s" repeatCount="indefinite" />
                          <animate attributeName="opacity" values="0.8;0;0.8" dur="1.8s" repeatCount="indefinite" />
                        </circle>
                      )}

                      <circle r="6" fill={markerColor} stroke="#0f172a" strokeWidth="1.5" />
                    </g>
                  );
                })}
            </g>
          )}

          {/* 6. Deployed Resources */}
          {layers.showResources && (
            <g id="resources">
              {resources
                .filter((r) => r.status === 'DEPLOYED' || r.status === 'EN_ROUTE')
                .map((res) => {
                  const isMed = res.type === 'MEDICAL_TEAM' || res.type === 'AMBULANCE';
                  const pinColor = isMed ? '#06b6d4' : '#10b981';

                  return (
                    <g
                      key={res.id}
                      transform={`translate(${res.coordinates.x}, ${res.coordinates.y})`}
                      onMouseEnter={(e) =>
                        setHoveredEntity({
                          title: `${res.callsign} (${res.type})`,
                          sub: `Status: ${res.status} | Personnel: ${res.personnelCount} | Fuel: ${res.fuelBatteryPercent}%`,
                          x: e.clientX,
                          y: e.clientY
                        })
                      }
                      onMouseLeave={() => setHoveredEntity(null)}
                    >
                      <circle r="7" fill="#020617" stroke={pinColor} strokeWidth="2" />
                      <circle r="3.5" fill={pinColor} />
                    </g>
                  );
                })}
            </g>
          )}
          {/* 7. Warehouses & Logistics Hubs */}
          {layers.showWarehouses && (
            <g id="warehouses-layer">
              {warehouses.map((wh) => (
                <g
                  key={wh.id}
                  transform={`translate(${wh.coordinates.x}, ${wh.coordinates.y})`}
                  className="cursor-pointer"
                  onMouseEnter={(e) =>
                    setHoveredEntity({
                      title: `Warehouse: ${wh.name} (${wh.code})`,
                      sub: `Stock: ${wh.currentStockTons}/${wh.capacityTons} Tons (${Math.round(
                        (wh.currentStockTons / wh.capacityTons) * 100
                      )}%) | Rations: ${wh.rationPacksAvailable.toLocaleString()} | Water Tanks: ${wh.waterTanksAvailable} | Status: ${wh.status}`,
                      x: e.clientX,
                      y: e.clientY
                    })
                  }
                  onMouseLeave={() => setHoveredEntity(null)}
                >
                  <rect
                    x="-12"
                    y="-12"
                    width="24"
                    height="24"
                    rx="4"
                    fill="#78350f"
                    stroke="#f59e0b"
                    strokeWidth="1.8"
                    className="shadow-lg"
                  />
                  {/* Warehouse Gable / Depot Roof */}
                  <path d="M -9 -4 L 0 -10 L 9 -4 L 9 7 L -9 7 Z" fill="#fbbf24" opacity="0.9" />
                  <rect x="-3" y="1" width="6" height="6" fill="#020617" />
                  {/* Stock Pill Badge */}
                  <rect x="-24" y="14" width="48" height="12" rx="2" fill="#020617" stroke="#f59e0b" strokeWidth="0.8" />
                  <text x="0" y="23" textAnchor="middle" fill="#fde68a" fontSize="7.5" fontWeight="bold" fontFamily="monospace">
                    {wh.code}: {Math.round((wh.currentStockTons / wh.capacityTons) * 100)}% STK
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* 8. Bridges & River Crossings */}
          {layers.showBridges && (
            <g id="bridges-layer">
              {bridges.map((br) => {
                const isSubmerged = br.status === 'SUBMERGED' || br.status === 'CLOSED';
                const isCaution = br.status === 'CAUTION';
                const bridgeColor = isSubmerged ? '#f43f5e' : isCaution ? '#f59e0b' : '#10b981';

                return (
                  <g
                    key={br.id}
                    transform={`translate(${br.coordinates.x}, ${br.coordinates.y})`}
                    className="cursor-pointer"
                    onMouseEnter={(e) =>
                      setHoveredEntity({
                        title: `Bridge ${br.code}: ${br.name}`,
                        sub: `Status: ${br.status} | Clearance: ${br.clearanceAboveWaterM.toFixed(1)}m | Crossing: ${br.crossingFeature} | Deck Flood: ${br.deckInundationCm}cm`,
                        x: e.clientX,
                        y: e.clientY
                      })
                    }
                    onMouseLeave={() => setHoveredEntity(null)}
                  >
                    {/* Bridge span deck crossbeam */}
                    <line x1="-18" y1="0" x2="18" y2="0" stroke="#020617" strokeWidth="9" strokeLinecap="round" />
                    <line x1="-18" y1="0" x2="18" y2="0" stroke={bridgeColor} strokeWidth="4.5" strokeLinecap="round" />
                    {/* Pier markers */}
                    <circle cx="-11" cy="0" r="2.5" fill="#ffffff" />
                    <circle cx="11" cy="0" r="2.5" fill="#ffffff" />
                    {/* Clearance Badge */}
                    <rect x="-26" y="-19" width="52" height="13" rx="3" fill="#020617" stroke={bridgeColor} strokeWidth="1" />
                    <text x="0" y="-9.5" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="bold" fontFamily="monospace">
                      {br.code}: {br.clearanceAboveWaterM.toFixed(1)}m
                    </text>
                    {isSubmerged && (
                      <circle cx="0" cy="0" r="15" fill="none" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="3,3">
                        <animate attributeName="r" values="10;20;10" dur="2s" repeatCount="indefinite" />
                      </circle>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* 9. City Drainage Network & Sluice Structures */}
          {layers.showDrainage && (
            <g id="drainage-layer">
              {/* Trunk Storm Conduits */}
              <path d="M 540 310 L 480 350 L 450 420" fill="none" stroke="#0284c7" strokeWidth="3" strokeDasharray="4,3" opacity="0.6" />
              <path d="M 820 390 L 760 430 L 720 490" fill="none" stroke="#0284c7" strokeWidth="3" strokeDasharray="4,3" opacity="0.6" />
              <path d="M 310 410 L 350 350 L 420 310" fill="none" stroke="#0284c7" strokeWidth="3" strokeDasharray="4,3" opacity="0.6" />

              {drainageNodes.map((dr) => {
                const hasLeak = dr.status === 'BACKFLOW_LEAK' || (dr.backflowRiskPercent && dr.backflowRiskPercent > 30);
                const isCrit = dr.status === 'CRITICAL' || dr.status === 'OVERFLOWING';
                const nodeColor = hasLeak || isCrit ? '#f43f5e' : dr.status === 'ELEVATED' ? '#f59e0b' : '#38bdf8';

                return (
                  <g
                    key={dr.id}
                    transform={`translate(${dr.coordinates.x}, ${dr.coordinates.y})`}
                    className="cursor-pointer"
                    onMouseEnter={(e) =>
                      setHoveredEntity({
                        title: `Drainage: ${dr.name} (${dr.type})`,
                        sub: `Status: ${dr.status} | Design: ${dr.designCapacity} | Flow: ${dr.currentDischarge}${dr.backflowRiskPercent ? ` | Backflow Leak: ${dr.backflowRiskPercent}%` : ''}`,
                        x: e.clientX,
                        y: e.clientY
                      })
                    }
                    onMouseLeave={() => setHoveredEntity(null)}
                  >
                    {/* Backflow pulse circle if leaking */}
                    {hasLeak && (
                      <circle r="18" fill="none" stroke="#f43f5e" strokeWidth="1.5" opacity="0.8">
                        <animate attributeName="r" values="9;22;9" dur="1.5s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.9;0.1;0.9" dur="1.5s" repeatCount="indefinite" />
                      </circle>
                    )}

                    {/* Node icon box */}
                    <rect x="-10" y="-10" width="20" height="20" rx="4" fill="#030712" stroke={nodeColor} strokeWidth="1.8" />
                    <path d="M -5 -5 L 5 5 M -5 5 L 5 -5" stroke={nodeColor} strokeWidth="1.5" strokeLinecap="round" />

                    {/* Tag badge */}
                    <rect x="-26" y="12" width="52" height="12" rx="2" fill="#020617" stroke="#334155" strokeWidth="0.8" />
                    <text x="0" y="21" textAnchor="middle" fill="#94a3b8" fontSize="7.5" fontWeight="bold" fontFamily="monospace">
                      {dr.code} {hasLeak ? '⚡LEAK' : 'FLOW'}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
