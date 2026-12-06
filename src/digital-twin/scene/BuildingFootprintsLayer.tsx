import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import buildingsRaw from '../../data/varuna-infrastructure/building_footprints.json';
import settlementsData from '../../data/varuna_settlements.json';
import { BuildingAsset } from '../network/types';
import { InspectedEntity } from '../../components/twin/twinTypes';
import { ZoomLodLevel } from './DetailedRoadLayer';
import { sampleHydroAt } from '../../spatial/hydroGrid';

export const INFRA_BUILDINGS: BuildingAsset[] = buildingsRaw as BuildingAsset[];

interface BuildingFootprintsLayerProps {
  visible?: boolean;
  showLabels?: boolean;
  zoomLod: ZoomLodLevel;
  floodStageOffsetY: number;
  hydroField?: Float32Array | null;
  depthFilterRangeM?: [number, number];
  onSelectEntity: (entity: InspectedEntity) => void;
}

const TYPE_COLORS: Record<string, string> = {
  RESIDENTIAL: '#64748B',
  COMMERCIAL: '#475569',
  INDUSTRIAL: '#9A6B42',
  ADMINISTRATIVE: '#3B6E8C',
  HEALTHCARE: '#944C5C',
  EDUCATIONAL: '#3E6B5C'
};

export const BuildingFootprintsLayer: React.FC<BuildingFootprintsLayerProps> = ({
  visible = true,
  showLabels = true,
  zoomLod,
  floodStageOffsetY,
  hydroField = null,
  depthFilterRangeM = [0, 3.0],
  onSelectEntity
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);
  const isFilterActive = depthFilterRangeM[0] > 0.05 || depthFilterRangeM[1] < 2.95;

  const buildingRenderData = useMemo(() => {
    return INFRA_BUILDINGS.map((b) => {
      const h = Math.max(0.45, b.heightMeters * 0.22);
      const sample = hydroField ? sampleHydroAt(hydroField, b.center[0], b.center[2]) : null;
      const depthM = sample
        ? sample.depthM
        : b.center[2] > 10 && b.center[1] <= floodplainWaterY + 0.2
        ? 0.45
        : 0;
      const isInundated = depthM >= 0.15;

      let hex = TYPE_COLORS[b.buildingType] ?? '#64748B';
      if (depthM >= 0.60) hex = '#D946EF';
      else if (depthM >= 0.30) hex = '#F43F5E';
      else if (depthM >= 0.15) hex = '#F59E0B';

      const color = new THREE.Color(hex);
      if (isFilterActive && (depthM < depthFilterRangeM[0] || depthM > depthFilterRangeM[1])) {
        color.multiplyScalar(0.22);
      }

      return { b, h, depthM, isInundated, color };
    });
  }, [floodplainWaterY, hydroField, depthFilterRangeM, isFilterActive]);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    buildingRenderData.forEach(({ b, h, color }, idx) => {
      dummy.position.set(b.center[0], b.center[1] + h * 0.5, b.center[2]);
      dummy.scale.set(b.width, h, b.depth);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(idx, dummy.matrix);
      meshRef.current!.setColorAt(idx, color);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [buildingRenderData]);

  if (!visible) return null;

  // Non-overlapping LOD label policy:
  // DISTRICT: hide village labels (only show Z1-Z5 macro zones)
  // REGIONAL / URBAN / STREET: show settlement pills
  const showSettlementLabels = showLabels && zoomLod !== 'DISTRICT';

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, buildingRenderData.length]}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (e.instanceId === undefined) return;
          const item = buildingRenderData[e.instanceId];
          if (!item) return;
          const { b, isInundated } = item;
          onSelectEntity({
            kind: 'SETTLEMENT',
            id: b.id,
            name: `${b.buildingType} Building (${b.id})`,
            zoneId: b.zoneId,
            status: isInundated ? 'AT_RISK (FLOODED)' : b.structuralStatus,
            elevationY: b.center[1],
            details: {
              Type: b.buildingType,
              Floors: `${b.floors} (${b.heightMeters}m)`,
              'Occupancy Est.': b.occupancyEstimate,
              'Flood Exposure': `${Math.round(b.floodExposure * 100)}%`,
              Criticality: b.criticality
            }
          });
        }}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.65} metalness={0.18} />
      </instancedMesh>

      {/* Settlement Markers & Decluttered Labels */}
      {settlementsData.settlements.map((s) => {
        const isInundated = s.position[2] > 10 && s.elevationY <= floodplainWaterY + 0.25;
        const pinColor = isInundated ? '#F43F5E' : '#38BDF8';

        return (
          <group
            key={s.id}
            position={[s.position[0], s.position[1] + 0.45, s.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntity({
                kind: 'SETTLEMENT',
                id: s.id,
                name: s.name,
                zoneId: s.zoneId,
                subZoneId: s.subZoneId,
                status: isInundated ? 'FLOODED / EVACUATE' : 'MONITORING',
                elevationY: s.elevationY,
                details: {
                  Population: s.population.toLocaleString(),
                  'Density Tier': s.densityTier,
                  'Elevation (m)': `${s.elevationMeters}m`,
                  'Baseline Risk': s.baselineFloodRisk
                }
              });
            }}
          >
            <mesh>
              <cylinderGeometry args={[0.3, 0.3, 0.7, 10]} />
              <meshStandardMaterial color={pinColor} emissive={pinColor} emissiveIntensity={0.35} />
            </mesh>
            {showSettlementLabels && (
              <Html position={[0, 1.25, 0]} center distanceFactor={72} zIndexRange={[5, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono whitespace-nowrap border pointer-events-none ${
                    isInundated
                      ? 'bg-rose-950/95 text-rose-200 border-rose-500 font-bold'
                      : 'bg-slate-950/80 text-slate-200 border-slate-700'
                  }`}
                >
                  {s.name}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
