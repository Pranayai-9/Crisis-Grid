import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulation } from '../../context/SimulationContext';
import { getMacroZoneByLegacyId } from '../../spatial/zoneUtils';
import { getElevation } from '../../spatial/elevation';
import { InspectedEntity } from '../../components/twin/twinTypes';
import { ZoomLodLevel } from './DetailedRoadLayer';

export interface TwinIncident {
  id: string;
  zoneId: string;
  location: [number, number, number];
  type: string;
  severity: number;
  status: 'REPORTED' | 'VERIFIED' | 'RESPONDING' | 'RESOLVED';
  observedAt: number;
  description: string;
  peopleAffected: number;
}

interface IncidentMarkersProps {
  visible?: boolean;
  showLabels?: boolean;
  zoomLod?: ZoomLodLevel;
  onSelectEntity: (entity: InspectedEntity) => void;
}

const INCIDENT_COLORS: Record<string, string> = {
  'People Trapped': '#EF4444',
  'Building Inundation': '#38BDF8',
  'Medical Emergency': '#F43F5E',
  'Road Blockage': '#F59E0B',
  'Bridge Damage': '#FB923C',
  Landslide: '#A855F7',
  'Shelter Saturation': '#EC4899'
};

function mapIncidentType(rawType: string, description: string): string {
  const lower = description.toLowerCase();
  if (lower.includes('bridge')) return 'Bridge Damage';
  if (lower.includes('landslide') || lower.includes('hill')) return 'Landslide';
  if (lower.includes('shelter')) return 'Shelter Saturation';
  if (rawType === 'Rescue') return 'People Trapped';
  if (rawType === 'Evacuation' || rawType === 'Water') return 'Building Inundation';
  if (rawType === 'Medical') return 'Medical Emergency';
  if (rawType === 'Infrastructure') return 'Road Blockage';
  return rawType;
}

function mapIncidentStatus(rawStatus: string): TwinIncident['status'] {
  if (rawStatus === 'RESOLVED') return 'RESOLVED';
  if (rawStatus === 'EN_ROUTE' || rawStatus === 'ASSIGNED') return 'RESPONDING';
  if (rawStatus === 'ACKNOWLEDGED') return 'VERIFIED';
  return 'REPORTED';
}

export const IncidentMarkers: React.FC<IncidentMarkersProps> = ({
  visible = true,
  showLabels = true,
  zoomLod = 'REGIONAL',
  onSelectEntity
}) => {
  const { incidents, nh27Blocked, shelters, hydrologicalTelemetry } = useSimulation();
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const bob = Math.sin(clock.getElapsedTime() * 3.2) * 0.16;
    groupRef.current.children.forEach((child, i) => {
      child.position.y = (i % 2 === 0 ? bob : -bob);
    });
  });

  const twinIncidents = useMemo<TwinIncident[]>(() => {
    const active = incidents.filter((inc) => inc.status !== 'RESOLVED').slice(0, 14);
    const list: TwinIncident[] = active.map((inc, idx) => {
      const macro = getMacroZoneByLegacyId(inc.zoneId);
      // Deterministic offset around macro-zone center so markers don't stack
      const angle = (idx * 2.39996) % (Math.PI * 2);
      const radius = 3.2 + (idx % 4) * 2.1;
      const x = Math.max(-56, Math.min(56, macro.labelPosition[0] + Math.cos(angle) * radius));
      const z = Math.max(-46, Math.min(46, macro.labelPosition[1] + Math.sin(angle) * radius));
      const y = getElevation(x, z);

      const sevNum =
        inc.severity === 'CRITICAL' ? 4 : inc.severity === 'HIGH' ? 3 : inc.severity === 'MODERATE' ? 2 : 1;

      return {
        id: inc.id,
        zoneId: macro.id,
        location: [x, y + 1.4, z],
        type: mapIncidentType(inc.type, inc.description),
        severity: sevNum,
        status: mapIncidentStatus(inc.status),
        observedAt: Date.now() - idx * 180000,
        description: inc.description,
        peopleAffected: inc.peopleAffected
      };
    });

    // Derived operational incidents from live state
    if (nh27Blocked) {
      const bx = -14;
      const bz = 7;
      list.push({
        id: 'INC_SH27_BLOCK',
        zoneId: 'Z4',
        location: [bx, getElevation(bx, bz) + 1.5, bz],
        type: 'Road Blockage',
        severity: 4,
        status: 'VERIFIED',
        observedAt: Date.now(),
        description: 'SH-27 Arterial Corridor blocked by floodwater & debris',
        peopleAffected: 1200
      });
    }

    const saturatedShelter = shelters.find((s) => s.currentOccupants >= s.capacity * 0.9);
    if (saturatedShelter) {
      const sx = 2;
      const sz = 7;
      list.push({
        id: 'INC_SHELTER_SAT',
        zoneId: 'Z4',
        location: [sx, getElevation(sx, sz) + 1.5, sz],
        type: 'Shelter Saturation',
        severity: 3,
        status: 'REPORTED',
        observedAt: Date.now(),
        description: `${saturatedShelter.name} at critical occupancy`,
        peopleAffected: saturatedShelter.currentOccupants
      });
    }

    if (hydrologicalTelemetry.riverStageMeters >= 5.2) {
      const lx = -48;
      const lz = -32;
      list.push({
        id: 'INC_LANDSLIDE_Z1',
        zoneId: 'Z1',
        location: [lx, getElevation(lx, lz) + 1.5, lz],
        type: 'Landslide',
        severity: 3,
        status: 'VERIFIED',
        observedAt: Date.now(),
        description: 'Slope instability near Pine Valley highland access road',
        peopleAffected: 320
      });
    }

    return list;
  }, [incidents, nh27Blocked, shelters, hydrologicalTelemetry.riverStageMeters]);

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {twinIncidents.map((inc) => {
        const color = INCIDENT_COLORS[inc.type] ?? '#F43F5E';

        return (
          <group key={inc.id}>
            <group
              position={inc.location}
              onClick={(e) => {
                e.stopPropagation();
                onSelectEntity({
                  kind: 'INCIDENT',
                  id: inc.id,
                  name: `${inc.type} (${inc.id})`,
                  zoneId: inc.zoneId,
                  status: inc.status,
                  elevationY: inc.location[1] - 1.4,
                  details: {
                    Type: inc.type,
                    'Severity (1-4)': inc.severity,
                    'People Affected': inc.peopleAffected.toLocaleString(),
                    Observed: new Date(inc.observedAt).toLocaleTimeString(),
                    Summary: inc.description
                  }
                });
              }}
            >
              <mesh>
                <octahedronGeometry args={[0.55, 0]} />
                <meshStandardMaterial
                  color={color}
                  emissive={color}
                  emissiveIntensity={0.65}
                />
              </mesh>
              {showLabels && (zoomLod === 'URBAN' || zoomLod === 'STREET') && (
                <Html position={[0, 1.0, 0]} center distanceFactor={58} zIndexRange={[6, 0]}>
                  <div
                    className="px-1.5 py-0.5 rounded bg-slate-950/90 border text-[8px] font-mono font-bold whitespace-nowrap pointer-events-none"
                    style={{ borderColor: color, color: '#F8FAFC' }}
                  >
                    ! {inc.type}
                  </div>
                </Html>
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
};
