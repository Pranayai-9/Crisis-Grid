import React from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { DisasterMap } from '../map/DisasterMap';
import { Panel } from '../ui/Panel';
import { SectionHeader } from '../ui/SectionHeader';
import { StatusBadge } from '../ui/RiskBadge';
import { EmptyState } from '../ui/Feedback';
import { Navigation, AlertTriangle } from 'lucide-react';

export const RoutesView: React.FC = () => {
  const {
    backendDispatch,
    nh27Blocked,
    stepBackendSimulation,
    backendConnected,
    backendLoading
  } = useSimulation();

  const roads = backendDispatch?.roads ?? [];
  const recs = backendDispatch?.recommendations ?? [];

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#080E18] text-[#EAF1F8]">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-2 border-b border-[#26374B]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#38BDF8]">
            PHASE 2 · NETWORKX SHORTEST-PATH ROUTING
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAF1F8] mt-0.5">
            Network & Route Intelligence
          </h1>
          <p className="text-xs text-[#A3B2C5] mt-0.5">
            Dynamic flood-aware routing. NH-27 closes at ≥110 cm and triggers Ring Road East recalculation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            label={nh27Blocked ? 'NH-27 INACCESSIBLE (≥110 cm)' : 'NH-27 OPEN'}
            variant={nh27Blocked ? 'crit' : 'ok'}
            dot
          />
          {backendConnected && (
            <button
              disabled={backendLoading}
              onClick={() => stepBackendSimulation(1, { 'NH-27': nh27Blocked ? 35.0 : 115.0 })}
              className="px-3 py-1.5 rounded-lg bg-[#162437] border border-[#38BDF8]/40 text-[#38BDF8] hover:bg-[#38BDF8]/15 text-xs font-mono cursor-pointer"
            >
              {nh27Blocked ? 'Restore NH-27 (35 cm)' : 'Trigger NH-27 Closure (115 cm)'}
            </button>
          )}
        </div>
      </div>

      {nh27Blocked && (
        <div className="p-3 rounded-lg bg-[#F43F5E]/10 border border-[#F43F5E]/40 flex items-center gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-[#F43F5E] shrink-0" />
          <span>
            <strong className="text-[#EAF1F8]">NH-27 Closure Active:</strong> Water depth reached
            ≥110 cm. NetworkX routing removed NH-27 from the active graph and dynamically
            evaluated <strong className="text-[#34D399]">Ring Road East</strong>.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 min-h-[440px]">
          <DisasterMap />
        </div>

        <div className="xl:col-span-5 space-y-4">
          <Panel>
            <SectionHeader
              title="Active Dispatch Routes"
              subtitle="Calculated by NetworkX Dijkstra on passable corridors"
              className="mb-3"
            />
            {recs.length === 0 ? (
              <EmptyState
                title="No Active Routes"
                description="Execute optimization to inspect backend-calculated dispatch corridors."
              />
            ) : (
              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {recs.slice(0, 6).map((rec) => (
                  <div
                    key={rec.dispatch_id}
                    className="p-2.5 rounded-lg bg-[#0D1624] border border-[#26374B] text-xs"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-[#38BDF8] font-semibold flex items-center gap-1">
                        <Navigation className="w-3 h-3" /> {rec.warehouse_id} →{' '}
                        {rec.destination_zone}
                      </span>
                      <span className="text-[#2DD4BF]">
                        {rec.estimated_travel_time_min.toFixed(1)} min · {rec.distance_km} km
                      </span>
                    </div>
                    <div className="text-[#A3B2C5] font-mono text-[11px] mt-1">
                      {rec.road_segments_used.join(' → ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel>
            <SectionHeader
              title="Varuna Road Segment Status"
              subtitle="Real-time water depth & closure thresholds"
              className="mb-3"
            />
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1 text-xs">
              {roads.map((r) => (
                <div
                  key={r.road_id}
                  className="p-2 rounded bg-[#0D1624] border border-[#26374B] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-semibold text-[#EAF1F8] truncate">
                      {r.road_id} · {r.road_name}
                    </div>
                    <div className="text-[11px] font-mono text-[#71839A]">
                      Depth: {r.current_water_depth_cm} / {r.maximum_operational_water_depth_cm} cm
                    </div>
                  </div>
                  <StatusBadge
                    label={r.accessibility_status}
                    variant={
                      r.accessibility_status === 'OPEN'
                        ? 'ok'
                        : r.accessibility_status === 'CAUTION'
                          ? 'warn'
                          : 'crit'
                    }
                  />
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
