import React, { useState } from 'react';
import { useSimulation } from '../../context/SimulationContext';
import {
  LayoutDashboard,
  Radio,
  Film,
  BarChart3,
  Boxes,
  Truck,
  Navigation,
  AlertOctagon,
  FileCheck2,
  Sliders,
  Activity,
  TrendingUp,
  Cpu,
  Database,
  Info,
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin
} from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  badgeVariant?: 'crit' | 'warn' | 'info' | 'ok' | 'neutral';
}

interface NavGroup {
  category: string;
  items: NavItem[];
}

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen = false,
  onCloseMobile
}) => {
  const {
    activeTab,
    setActiveTab,
    setSimulationMode,
    kpis,
    simTimeCode,
    backendConnected,
    backendState
  } = useSimulation();

  const [collapsed, setCollapsed] = useState(false);

  const navGroups: NavGroup[] = [
    {
      category: 'REAL-WORLD CITY PILOTS',
      items: [
        {
          id: 'chennai',
          label: 'Chennai, India (Pilot)',
          icon: MapPin,
          badge: 'REAL',
          badgeVariant: 'info'
        }
      ]
    },
    {
      category: 'OPERATIONAL',
      items: [
        { id: 'overview', label: 'Command Centre', icon: LayoutDashboard },
        {
          id: 'situation',
          label: 'Situational Awareness',
          icon: Radio,
          badge: backendConnected ? `T+${backendState?.simulation_time_min ?? 0}m` : 'SIM',
          badgeVariant: 'ok'
        },
        {
          id: 'incidents',
          label: 'Incident Management',
          icon: AlertOctagon,
          badge: kpis.activeIncidents,
          badgeVariant: 'warn'
        }
      ]
    },
    {
      category: 'INTELLIGENCE',
      items: [
        {
          id: 'priority',
          label: 'Zone Intelligence',
          icon: BarChart3,
          badge: kpis.criticalZonesCount,
          badgeVariant: kpis.criticalZonesCount > 0 ? 'crit' : 'neutral'
        },
        { id: 'forecast', label: 'Predictive Intelligence', icon: TrendingUp },
        { id: 'analytics', label: 'Population & Analytics', icon: Activity }
      ]
    },
    {
      category: 'GEOSPATIAL',
      items: [
        { id: 'twin', label: '3D Digital Twin', icon: Globe, badge: '3D', badgeVariant: 'info' },
        { id: 'zonal', label: 'Zonal Maps & Brief Box', icon: Navigation, badge: 'HITL', badgeVariant: 'warn' },
        { id: 'architecture', label: 'Infrastructure Networks', icon: Cpu },
        {
          id: 'routes',
          label: 'Route Intelligence',
          icon: Navigation,
          badge: kpis.roadsBlockedCount > 0 ? `${kpis.roadsBlockedCount} BLK` : undefined,
          badgeVariant: 'warn'
        }
      ]
    },
    {
      category: 'RESPONSE',
      items: [
        {
          id: 'resources',
          label: 'Resource Management',
          icon: Boxes,
          badge: `${kpis.resourcesDeployedCount}/${kpis.totalResourcesCount}`,
          badgeVariant: 'neutral'
        },
        { id: 'allocation', label: 'Allocation & Dispatch', icon: Truck }
      ]
    },
    {
      category: 'SIMULATION',
      items: [
        { id: 'scenarios', label: 'Scenario Control', icon: Sliders },
        {
          id: 'replay',
          label: 'Mission Replay',
          icon: Film,
          badge: simTimeCode,
          badgeVariant: 'info'
        },
        { id: 'technical', label: 'Simulation Analytics', icon: Cpu }
      ]
    },
    {
      category: 'SYSTEM',
      items: [
        { id: 'datasources', label: 'Data Sources', icon: Database },
        { id: 'decisions', label: 'Audit & Decision Log', icon: FileCheck2 },
        { id: 'about', label: 'About & System', icon: Info }
      ]
    }
  ];

  const handleSelect = (id: string) => {
    setActiveTab(id);
    if (id === 'replay') setSimulationMode('MISSION_REPLAY');
    else if (id === 'analytics') setSimulationMode('ANALYSIS');
    else if (id === 'technical') setSimulationMode('TECHNICAL');
    else if (id === 'overview') setSimulationMode('LIVE_COMMAND');
    if (onCloseMobile) onCloseMobile();
  };

  const badgeStyles: Record<NonNullable<NavItem['badgeVariant']>, string> = {
    crit: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/40',
    warn: 'bg-[#F97316]/15 text-[#FB923C] border-[#F97316]/40',
    info: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/40',
    ok: 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/40',
    neutral: 'bg-[#1E222B] text-[#A1A8B3] border-[#2A2F3A]'
  };

  const navContent = (
    <aside
      aria-label="Primary Navigation"
      className={`h-full flex flex-col bg-[#0D1624] border-r border-[#26374B] transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-[250px]'
      }`}
    >
      {/* Collapse Toggle */}
      <div className="px-3 py-2.5 border-b border-[#26374B] flex items-center justify-between">
        {!collapsed && (
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#71839A]">
            Command Modules
          </span>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-md bg-[#111D2C] border border-[#26374B] text-[#A3B2C5] hover:text-[#EAF1F8] hover:border-[#38BDF8] cursor-pointer ml-auto hidden lg:inline-flex"
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-5">
        {navGroups.map((group) => (
          <div key={group.category}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] font-mono font-semibold uppercase tracking-widest text-[#71839A]">
                {group.category}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => handleSelect(item.id)}
                      title={collapsed ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#1E222B] text-[#F3F4F6] border border-[#F59E0B]/45 border-l-2 border-l-[#F59E0B] font-semibold'
                          : 'text-[#A1A8B3] hover:bg-[#171A21] hover:text-[#F3F4F6] border border-transparent'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#F59E0B]' : 'text-[#6E7685]'
                        }`}
                      />
                      {!collapsed && (
                        <>
                          <span className="truncate flex-1 text-left">{item.label}</span>
                          {item.badge !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-mono leading-none ${
                                badgeStyles[item.badgeVariant || 'neutral']
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-[#26374B] bg-[#080E18]/60">
        {collapsed ? (
          <div className="flex justify-center">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                backendConnected ? 'bg-[#34D399]' : 'bg-[#FBBF24]'
              }`}
              title={backendConnected ? 'Backend Connected' : 'Fallback Mode'}
            />
          </div>
        ) : (
          <div className="space-y-1 text-[11px] font-mono">
            <div className="flex items-center justify-between text-[#EAF1F8] font-semibold">
              <span>VARUNA EOC</span>
              <span className="text-[#2DD4BF]">Z1–Z5</span>
            </div>
            <div className="text-[#71839A]">Simulation Environment</div>
            <div className="flex items-center gap-1.5 pt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  backendConnected ? 'bg-[#34D399]' : 'bg-[#FBBF24]'
                }`}
              />
              <span className={backendConnected ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                {backendConnected ? 'Backend Connected' : 'Offline Fallback'}
              </span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full shrink-0">{navContent}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
