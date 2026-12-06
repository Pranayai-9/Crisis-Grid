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
import { HydroWaterSurface } from './HydroWaterSurface';
import { CascadeArcs } from './CascadeArcs';
import { EmergencyUnits } from './EmergencyUnits';
import { LabelProjector, ProjectedLabel } from './LabelManager';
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
  hydroField?: Float32Array | null;
  xrayDrainageMode?: boolean;
  showCascadeArcs?: boolean;
  showArrivalIsochrones?: boolean;
  showVelocityArrows?: boolean;
  cvdSafeMode?: boolean;
  depthFilterRangeM?: [number, number];
  useDeclutteredLabels?: boolean;
  onProjectedLabels?: (items: ProjectedLabel[], viewport: { w: number; h: number }) => void;
  onHoverTerrain?: (pt: { x: number; y: number; z: number } | null) => void;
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
  hydroField = null,
  xrayDrainageMode = false,
  showCascadeArcs = false,
  showArrivalIsochrones = false,
  showVelocityArrows = true,
  cvdSafeMode = false,
  depthFilterRangeM = [0, 3.0],
  useDeclutteredLabels = true,
  onProjectedLabels,
  onHoverTerrain,
  onSelectZone,
  onSelectEntity
}) => {
  const legacyLabels = layers.labels && !useDeclutteredLabels;

  return (
    <group>
      {/* Continuous Procedural Terrain & Mountain Ranges */}
      <Terrain
        visible={layers.terrain}
        xrayDrainageMode={xrayDrainageMode}
        onHoverPoint={onHoverTerrain}
      />
      <Mountains visible={layers.terrain} showLabels={legacyLabels} />

      {/* Unified Terrain-Conforming Hydrodynamic Water & Inundation Shader */}
      {hydroField ? (
        <HydroWaterSurface
          visible={layers.water || layers.flood}
          hydroField={hydroField}
          showArrivalIsochrones={showArrivalIsochrones}
          showVelocityArrows={showVelocityArrows}
          cvdSafeMode={cvdSafeMode}
          depthFilterRangeM={depthFilterRangeM}
        />
      ) : (
        <>
          <Reservoir
            visible={layers.water}
            showLabels={legacyLabels}
            reservoirStoragePercent={reservoirStoragePercent}
            reservoirLevelM={reservoirLevelM}
          />
          <RiverNetwork
            visible={layers.water}
            floodStageOffsetY={floodStageOffsetY}
            damReleaseCusecs={damReleaseCusecs}
          />
        </>
      )}

      <Dam
        visible={layers.infrastructure}
        showLabels={legacyLabels}
        damReleaseCusecs={damReleaseCusecs}
        damGatesOpen={damGatesOpen}
        reservoirLevelM={reservoirLevelM}
        reservoirStoragePercent={reservoirStoragePercent}
        onSelectEntity={onSelectEntity}
      />

      {/* Zone Severity Overlays & Gauge Poles */}
      <ZoneSeverityLayer visible={layers.zones} />
      <ZoneOverlayLayer
        visible={layers.zones}
        showLabels={legacyLabels}
        selectedLegacyZoneId={selectedZoneId}
        onSelectZone={onSelectZone}
      />
      <FloodVisualization
        visible={layers.flood}
        showLabels={legacyLabels && (zoomLod === 'URBAN' || zoomLod === 'STREET')}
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
        showLabels={legacyLabels && zoomLod !== 'DISTRICT'}
        floodStageOffsetY={floodStageOffsetY}
        failedBridges={failedBridges}
        onSelectEntity={onSelectEntity}
      />

      {/* Live Dijkstra Hazard-Aware Emergency Routes & Animated Dispatch Units */}
      <RouteOverlayLayer visible={layers.routes} routes={liveRoutes} />
      <EmergencyUnits visible={layers.routes} routes={liveRoutes} />

      {/* Cascading Infrastructure Dependency Graph */}
      <CascadeArcs
        visible={showCascadeArcs}
        hydroField={hydroField}
        failedBridges={failedBridges}
        damReleaseCusecs={damReleaseCusecs}
      />

      {/* Connected Urban Drainage Network */}
      <DrainageNetworkLayer
        visible={layers.drainage}
        showLabels={legacyLabels}
        zoomLod={zoomLod}
        drainageEffectiveness={drainageEffectiveness}
        onSelectEntity={onSelectEntity}
      />

      {/* 358 Individual Building Footprints & 10 Settlements */}
      <BuildingFootprintsLayer
        visible={layers.settlements}
        showLabels={legacyLabels}
        zoomLod={zoomLod}
        floodStageOffsetY={floodStageOffsetY}
        hydroField={hydroField}
        depthFilterRangeM={depthFilterRangeM}
        onSelectEntity={onSelectEntity}
      />

      {/* Critical Facilities (H1-H5, S1-S7, W1-W3, EOC_1, FRS_1) */}
      <AssetMarker
        visible={layers.infrastructure}
        showLabels={legacyLabels}
        zoomLod={zoomLod}
        floodStageOffsetY={floodStageOffsetY}
        onSelectEntity={onSelectEntity}
      />

      {/* Live Incident Markers */}
      <IncidentMarkers
        visible={layers.incidents}
        showLabels={legacyLabels}
        zoomLod={zoomLod}
        onSelectEntity={onSelectEntity}
      />

      {/* Multi-Level Alarm Signs & Warning Alerts */}
      <AlarmMarkersLayer
        visible={layers.alarms}
        showLabels={legacyLabels}
        zoomLod={zoomLod}
        alarms={alarms}
        failedBridges={failedBridges}
        nh27Blocked={nh27Blocked}
      />

      {/* Centralized Screen-Space 3D Label Decluttering Projector */}
      {useDeclutteredLabels && onProjectedLabels && (
        <LabelProjector
          visible={layers.labels}
          zoomLod={zoomLod}
          damReleaseCusecs={damReleaseCusecs}
          damGatesOpen={damGatesOpen}
          reservoirLevelM={reservoirLevelM}
          reservoirStoragePercent={reservoirStoragePercent}
          failedBridges={failedBridges}
          hydroField={hydroField}
          onProjected={onProjectedLabels}
        />
      )}
    </group>
  );
};
