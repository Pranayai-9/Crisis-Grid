/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SimulationProvider, useSimulation } from './context/SimulationContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { LandingIntroModal } from './components/common/LandingIntroModal';
import { DemoWalkthroughModal } from './components/common/DemoWalkthroughModal';
import { PresentationView } from './components/common/PresentationView';
import { LandingPage } from './components/portal/LandingPage';
import { LoginPage } from './components/portal/LoginPage';

// Tab Views
import { OverviewView } from './components/views/OverviewView';
import { MissionReplayView } from './components/views/MissionReplayView';
import { TechnicalView } from './components/views/TechnicalView';
import { LiveSituationView } from './components/views/LiveSituationView';
import { PriorityZonesView } from './components/views/PriorityZonesView';
import { ResourcesView } from './components/views/ResourcesView';
import { AllocationView } from './components/views/AllocationView';
import { RoutesView } from './components/views/RoutesView';
import { DecisionLogView } from './components/views/DecisionLogView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { ArchitectureView } from './components/views/ArchitectureView';
import { ForecastView } from './components/views/ForecastView';
import { ScenariosView } from './components/views/ScenariosView';
import { IncidentsView } from './components/views/IncidentsView';
import { DataSourcesView } from './components/views/DataSourcesView';
import { AboutView } from './components/views/AboutView';
import { VarunaDigitalTwin } from './components/twin/VarunaDigitalTwin';
import { ZonalTacticalGrid } from './components/zonal/ZonalTacticalGrid';
import { ChennaiPilotView } from './components/chennai/ChennaiPilotView';

const AppShell: React.FC = () => {
  const { activeTab } = useSimulation();
  const { user, setPortalView } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0D10] text-[#F3F4F6] overflow-hidden font-sans">
      <Header
        onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
        mobileNavOpen={mobileNavOpen}
      />

      {user?.readOnly && (
        <div className="px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/30 flex items-center justify-between gap-2 text-[11px] font-mono text-amber-300">
          <span>
            READ-ONLY DEMO VISITOR MODE: Exploring synthetic Varuna District data. Operational
            mutations require Operator Access.
          </span>
          <button
            type="button"
            onClick={() => setPortalView('LOGIN')}
            className="px-2 py-0.5 rounded bg-amber-500 text-[#0B0D10] font-bold cursor-pointer shrink-0"
          >
            Sign In as Operator
          </button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />
        <main className="flex-1 flex flex-col overflow-hidden bg-[#0B0D10]">
          {activeTab === 'overview' && <OverviewView />}
          {activeTab === 'twin' && (
            <div className="flex-1 p-4 lg:p-5 flex flex-col overflow-hidden">
              <VarunaDigitalTwin />
            </div>
          )}
          {activeTab === 'zonal' && <ZonalTacticalGrid />}
          {activeTab === 'replay' && <MissionReplayView />}
          {activeTab === 'technical' && <TechnicalView />}
          {activeTab === 'situation' && <LiveSituationView />}
          {activeTab === 'priority' && <PriorityZonesView />}
          {activeTab === 'resources' && <ResourcesView />}
          {activeTab === 'allocation' && <AllocationView />}
          {activeTab === 'routes' && <RoutesView />}
          {activeTab === 'analytics' && <AnalyticsView />}
          {activeTab === 'forecast' && <ForecastView />}
          {activeTab === 'scenarios' && <ScenariosView />}
          {activeTab === 'incidents' && <IncidentsView />}
          {(activeTab === 'decisions' || activeTab === 'decision-log') && <DecisionLogView />}
          {activeTab === 'architecture' && <ArchitectureView />}
          {activeTab === 'datasources' && <DataSourcesView />}
          {activeTab === 'about' && <AboutView />}
          {activeTab === 'chennai' && <ChennaiPilotView />}
        </main>
      </div>

      {/* Global Modals */}
      <LandingIntroModal />
      <DemoWalkthroughModal />
      <PresentationView />
    </div>
  );
};

const PortalRouter: React.FC = () => {
  const { portalView } = useAuth();
  if (portalView === 'LANDING') return <LandingPage />;
  if (portalView === 'LOGIN') return <LoginPage />;
  return <AppShell />;
};

export default function App() {
  return (
    <AuthProvider>
      <SimulationProvider>
        <PortalRouter />
      </SimulationProvider>
    </AuthProvider>
  );
}
