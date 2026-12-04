import React from 'react';
import { Terrain } from './Terrain';
import { Mountains } from './Mountains';
import { Reservoir } from './Reservoir';
import { Dam } from './Dam';
import { RiverNetwork } from './RiverNetwork';
import { DetailedRoadLayer, ZoomLodLevel } from './DetailedRoadLayer';
import { BridgeNetwork } from './BridgeNetwork';
import { BuildingFootprintsLayer } from './BuildingFootprintsLayer';
import { DrainageNetworkLayer } from './DrainageNetworkLayer';
import { RouteOverlayLayer } from './RouteOverlayLayer';
import { AssetMarker } from './AssetMarker';
import { FloodVisualization } from './FloodVisualization';
import { ZoneSeverityLayer } from './ZoneSeverityLayer';
import { IncidentMarkers } from './IncidentMarkers';
import { AlarmMarkersLayer } from './AlarmMarkersLayer';
import { ZoneOverlayLayer } from '../../components/twin/ZoneOverlayLayer';
import { GraphRouteResult, LiveEdgeState } from '../network/routingEngine';
import { TwinAlarm } from '../../simulation/stepSimulation';
import { InspectedEntity, TwinLayerVisibility } from '../../components/twin/twinTypes';

interface DistrictSceneProps {
  layers: TwinLayerVisibility;
  zoomLod: ZoomLodLevel;
  floodStageOffsetY: number;
  reservoirStoragePercent: number;
  reservoirLevelM: number;
  damReleaseCusecs: number;
  damGatesOpen: number;
  drainageEffectiveness: number;
  selectedZoneId: string;
  edgeStates: Map<string, LiveEdgeState>;
  liveRoutes: GraphRouteResult[];
  failedBridges: Set<string>;
  alarms: TwinAlarm[];
  nh27Blocked: boolean;
  onSelectZone: (legacyId: string, entity: InspectedEntity) => void;
  onSelectEntity: (entity: InspectedEntity) => void;
}

export const DistrictScene: React.FC<DistrictSceneProps> = ({
  layers,
  zoomLod,
  floodStageOffsetY,
  reservoirStoragePercent,
  reservoirLevelM,
  damReleaseCusecs,
  damGatesOpen,
  drainageEffectiveness,
  selectedZoneId,
  edgeStates,
  liveRoutes,
  failedBridges,
  alarms,
  nh27Blocked,
  onSelectZone,
  onSelectEntity
}) => {
  return (
    <group>
      {/* Continuous Procedural Terrain & Mountain Ranges */}
      <Terrain visible={layers.terrain} />
      <Mountains visible={layers.terrain} showLabels={layers.labels} />

      {/* Reservoir, Dam & Spline River Network */}
      <Reservoir
        visible={layers.water}
        showLabels={layers.labels}
        reservoirStoragePercent={reservoirStoragePercent}
        reservoirLevelM={reservoirLevelM}
      />
      <Dam
        visible={layers.infrastructure}
        showLabels={layers.labels}
        damReleaseCusecs={damReleaseCusecs}
        damGatesOpen={damGatesOpen}
        reservoirLevelM={reservoirLevelM}
        reservoirStoragePercent={reservoirStoragePercent}
        onSelectEntity={onSelectEntity}
      />
      <RiverNetwork
        visible={layers.water}
        floodStageOffsetY={floodStageOffsetY}
        damReleaseCusecs={damReleaseCusecs}
      />

      {/* Zone Severity Overlays & Progressive Flood Visualization */}
      <ZoneSeverityLayer visible={layers.zones} />
      <ZoneOverlayLayer
        visible={layers.zones}
        showLabels={layers.labels}
        selectedLegacyZoneId={selectedZoneId}
        onSelectZone={onSelectZone}
      />
      <FloodVisualization
        visible={layers.flood}
        showLabels={layers.labels && (zoomLod === 'URBAN' || zoomLod === 'STREET')}
        floodStageOffsetY={floodStageOffsetY}
      />

      {/* Infrastructure-Level Road Graph (97 edges, 74 nodes) & Bridges */}
      <DetailedRoadLayer
        showPrimary={layers.primaryRoads}
        showSecondary={layers.secondaryRoads}
        showLocal={layers.localRoads}
        showIntersections={layers.intersections}
        showAccessibilityColors={layers.roadAccessibility}
        zoomLod={zoomLod}
        edgeStates={edgeStates}
        onSelectEntity={onSelectEntity}
      />
      <BridgeNetwork
        visible={layers.primaryRoads || layers.secondaryRoads}
        showLabels={layers.labels && zoomLod !== 'DISTRICT'}
        floodStageOffsetY={floodStageOffsetY}
        failedBridges={failedBridges}
        onSelectEntity={onSelectEntity}
      />

      {/* Live Dijkstra Hazard-Aware Emergency Routes */}
      <RouteOverlayLayer visible={layers.routes} routes={liveRoutes} />

      {/* Connected Urban Drainage Network */}
      <DrainageNetworkLayer
        visible={layers.drainage}
        showLabels={layers.labels}
        zoomLod={zoomLod}
        drainageEffectiveness={drainageEffectiveness}
        onSelectEntity={onSelectEntity}
      />

      {/* 358 Individual Building Footprints & 10 Settlements */}
      <BuildingFootprintsLayer
        visible={layers.settlements}
        showLabels={layers.labels}
        zoomLod={zoomLod}
        floodStageOffsetY={floodStageOffsetY}
        onSelectEntity={onSelectEntity}
      />

      {/* Critical Facilities (H1-H5, S1-S7, W1-W3, EOC_1, FRS_1) */}
      <AssetMarker
        visible={layers.infrastructure}
        showLabels={layers.labels}
        zoomLod={zoomLod}
        floodStageOffsetY={floodStageOffsetY}
        onSelectEntity={onSelectEntity}
      />

      {/* Live Incident Markers */}
      <IncidentMarkers
        visible={layers.incidents}
        showLabels={layers.labels}
        zoomLod={zoomLod}
        onSelectEntity={onSelectEntity}
      />

      {/* Multi-Level Alarm Signs & Warning Alerts */}
      <AlarmMarkersLayer
        visible={layers.alarms}
        showLabels={layers.labels}
        zoomLod={zoomLod}
        alarms={alarms}
        failedBridges={failedBridges}
        nh27Blocked={nh27Blocked}
      />
    </group>
  );
};
