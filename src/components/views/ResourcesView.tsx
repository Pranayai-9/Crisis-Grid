import React from 'react';
import { useSimulation } from '../../context/SimulationContext';
import { Panel } from '../ui/Panel';
import { MetricCard } from '../ui/MetricCard';
import { SectionHeader } from '../ui/SectionHeader';
import { StatusBadge } from '../ui/RiskBadge';
import { ProgressBar, EmptyState } from '../ui/Feedback';
import { Warehouse, Boxes, PackageCheck, Truck, AlertTriangle } from 'lucide-react';

const RESOURCE_LABELS: Record<string, string> = {
  rescue_teams: 'Swiftwater Rescue Teams',
  rescue_boats: 'Inflatable Rescue Boats',
  ambulances: 'ALS Ambulances',
  medical_kits: 'Trauma Medical Kits',
  food_supplies: 'Food Ration Packs',
  water_supplies: 'Drinking Water (L)',
  shelter_kits: 'Shelter & Tarpaulin Kits'
};

export const ResourcesView: React.FC = () => {
  const { backendDispatch } = useSimulation();
  const invSnap = (backendDispatch?.inventory_snapshot ?? {}) as Record<
    string,
    {
      warehouse_id: string;
      name: string;
      zone_id: string;
      operational_status: string;
      road_accessible: boolean;
      current_water_depth_cm: number;
      flood_tolerance_cm: number;
      dispatch_capacity_slots: number;
      undispatched_inventory: Record<string, number>;
      reserved_inventory: Record<string, number>;
      in_transit_inventory: Record<string, number>;
      delivered_inventory: Record<string, number>;
    }
  >;

  const warehouseList = Object.values(invSnap);
  const resourceKeys = Object.keys(RESOURCE_LABELS);

  const sumKey = (
    field:
      | 'undispatched_inventory'
      | 'reserved_inventory'
      | 'in_transit_inventory'
      | 'delivered_inventory'
  ) =>
    warehouseList.reduce(
      (acc, w) =>
        acc + resourceKeys.reduce((s, r) => s + Number(w[field]?.[r] ?? 0), 0),
      0
    );

  const totalAvail = sumKey('undispatched_inventory');
  const totalReserved = sumKey('reserved_inventory');
  const totalTransit = sumKey('in_transit_inventory');
  const totalDelivered = sumKey('delivered_inventory');

  const zoneSummaries = backendDispatch?.zone_summaries ?? [];

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#080E18] text-[#EAF1F8]">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-2 border-b border-[#26374B]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#38BDF8]">
            PHASE 2 · LOGISTICS & INVENTORY
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EAF1F8] mt-0.5">
            Resource Intelligence
          </h1>
          <p className="text-xs text-[#A3B2C5] mt-0.5">
            Real-time warehouse stock lifecycle (undispatched, reserved, in-transit, delivered) across W1–W3.
          </p>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricCard
          label="Undispatched Units"
          value={Math.round(totalAvail).toLocaleString()}
          subtext="Across W1, W2, W3"
          icon={<Boxes className="w-4 h-4" />}
          accent="primary"
        />
        <MetricCard
          label="Reserved Units"
          value={Math.round(totalReserved).toLocaleString()}
          subtext="Pending dispatch confirm"
          icon={<Warehouse className="w-4 h-4" />}
          accent="amber"
        />
        <MetricCard
          label="In-Transit Dispatched"
          value={Math.round(totalTransit).toLocaleString()}
          subtext="Confirmed simulated"
          icon={<Truck className="w-4 h-4" />}
          accent="teal"
        />
        <MetricCard
          label="Delivered Units"
          value={Math.round(totalDelivered).toLocaleString()}
          subtext="Arrived at zones"
          icon={<PackageCheck className="w-4 h-4" />}
          accent="green"
        />
        <MetricCard
          label="Mean Fulfilment"
          value={
            backendDispatch
              ? `${backendDispatch.metrics.normalized_fulfillment_percent.toFixed(1)}%`
              : '—'
          }
          subtext={
            backendDispatch
              ? `Unreachable zones: ${backendDispatch.metrics.unreachable_zones_count}`
              : 'Backend offline'
          }
          icon={<AlertTriangle className="w-4 h-4" />}
          accent="orange"
        />
      </div>

      {warehouseList.length === 0 ? (
        <EmptyState
          title="Warehouse Inventory Unavailable"
          description="Connect to the FastAPI backend to load W1, W2, and W3 inventory snapshots."
        />
      ) : (
        <>
          {/* Warehouse Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {warehouseList.map((w) => (
              <Panel key={w.warehouse_id} elevated>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs text-[#38BDF8] font-bold">
                      {w.warehouse_id} · Zone {w.zone_id}
                    </div>
                    <div className="text-sm font-semibold text-[#EAF1F8] mt-0.5">{w.name}</div>
                  </div>
                  <StatusBadge
                    label={w.operational_status}
                    variant={
                      w.operational_status === 'OPERATIONAL'
                        ? 'ok'
                        : w.operational_status === 'DEGRADED'
                          ? 'warn'
                          : 'crit'
                    }
                    dot
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-xs font-mono text-[#A3B2C5]">
                  <div className="p-2 rounded bg-[#080E18] border border-[#26374B]">
                    <div className="text-[10px] text-[#71839A]">FLOOD DEPTH</div>
                    <div>
                      {w.current_water_depth_cm} / {w.flood_tolerance_cm} cm
                    </div>
                  </div>
                  <div className="p-2 rounded bg-[#080E18] border border-[#26374B]">
                    <div className="text-[10px] text-[#71839A]">DISPATCH CAP</div>
                    <div>{w.dispatch_capacity_slots} slots</div>
                  </div>
                </div>
              </Panel>
            ))}
          </div>

          {/* Resource Inventory Matrix */}
          <Panel>
            <SectionHeader
              title="District Warehouse Inventory Matrix"
              subtitle="Undispatched available units by warehouse"
              className="mb-3"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#26374B] text-[10px] font-mono uppercase text-[#71839A]">
                    <th className="py-2 pr-3">Resource</th>
                    {warehouseList.map((w) => (
                      <th key={w.warehouse_id} className="py-2 pr-3">
                        {w.warehouse_id}
                      </th>
                    ))}
                    <th className="py-2">Total Available</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26374B]/60 font-mono">
                  {resourceKeys.map((rk) => {
                    const tot = warehouseList.reduce(
                      (s, w) => s + Number(w.undispatched_inventory?.[rk] ?? 0),
                      0
                    );
                    return (
                      <tr key={rk} className="hover:bg-[#0D1624]">
                        <td className="py-2 pr-3 font-sans font-medium text-[#EAF1F8]">
                          {RESOURCE_LABELS[rk]}
                        </td>
                        {warehouseList.map((w) => (
                          <td key={w.warehouse_id} className="py-2 pr-3 text-[#A3B2C5]">
                            {Number(w.undispatched_inventory?.[rk] ?? 0).toLocaleString()}
                          </td>
                        ))}
                        <td className="py-2 font-bold text-[#38BDF8]">{tot.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Zone-wise Demand & Fulfilment */}
          <Panel>
            <SectionHeader
              title="Zone-Wise Demand & Fulfilment Status"
              subtitle="Demand estimated from simulation state and risk priority"
              className="mb-3"
            />
            <div className="space-y-3">
              {zoneSummaries.map((zs) => (
                <div
                  key={zs.zone_id}
                  className="p-3 rounded-lg bg-[#0D1624] border border-[#26374B] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#EAF1F8]">
                        {zs.zone_id}
                      </span>
                      <StatusBadge
                        label={zs.accessibility_status}
                        variant={zs.accessibility_status === 'ACCESSIBLE' ? 'ok' : 'crit'}
                      />
                      <span className="text-xs font-mono text-[#71839A]">
                        Priority {zs.current_risk_priority.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full sm:w-64 space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[#A3B2C5]">Fulfilment</span>
                      <span className="text-[#2DD4BF]">
                        {zs.demand_fulfillment_percent.toFixed(1)}%
                      </span>
                    </div>
                    <ProgressBar value={zs.demand_fulfillment_percent} colorClass="bg-[#2DD4BF]" />
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
};
