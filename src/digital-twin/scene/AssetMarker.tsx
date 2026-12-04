import React from 'react';
import { Html } from '@react-three/drei';
import infraData from '../../data/varuna_infrastructure.json';
import { useSimulation } from '../../context/SimulationContext';
import { InspectedEntity } from '../../components/twin/twinTypes';
import { ZoomLodLevel } from './DetailedRoadLayer';

interface AssetMarkerProps {
  visible?: boolean;
  showLabels?: boolean;
  zoomLod?: ZoomLodLevel;
  floodStageOffsetY: number;
  onSelectEntity: (entity: InspectedEntity) => void;
}

export const AssetMarker: React.FC<AssetMarkerProps> = ({
  visible = true,
  showLabels = true,
  zoomLod = 'REGIONAL',
  floodStageOffsetY,
  onSelectEntity
}) => {
  const { hospitals, shelters, warehouses, resources, zones } = useSimulation();

  if (!visible) return null;

  const pointFacilities = infraData.facilities.filter(
    (f) => f.type !== 'DAM' && f.type !== 'RESERVOIR' && f.type !== 'WETLAND_COAST'
  );
  const floodplainWaterY = Math.max(0.15, 0.28 + floodStageOffsetY * 0.85);

  return (
    <group>
      {pointFacilities.map((f) => {
        const isAtRisk =
          f.position[2] > 10 && f.position[1] + 0.55 <= floodplainWaterY + floodStageOffsetY * 0.25;

        // Match live simulation records by ID prefix or zone
        const simHospital =
          f.type === 'HOSPITAL'
            ? hospitals.find((h) => h.name.startsWith(f.id)) ?? hospitals.find((h) => h.zoneId === f.subZoneId)
            : undefined;
        const simShelter =
          f.type === 'SHELTER'
            ? shelters.find((s) => s.name.startsWith(f.id)) ?? shelters.find((s) => s.zoneId === f.subZoneId)
            : undefined;
        const simWarehouse =
          f.type === 'WAREHOUSE'
            ? warehouses.find((w) => w.name.startsWith(f.id)) ?? warehouses.find((w) => w.zoneId === f.subZoneId)
            : undefined;
        const simZone = zones.find((z) => z.id === f.subZoneId);

        const incomingResources = resources.filter(
          (r) =>
            (r.assignedZoneId === f.subZoneId || r.currentZoneId === f.subZoneId) &&
            (r.status === 'EN_ROUTE' || r.status === 'DEPLOYED')
        );

        const handleSelect = () => {
          const details: Record<string, string | number> = {
            Zone: `${f.zoneId} (${simZone?.name ?? f.subZoneId})`,
            'Road Node': f.nearestRoadNodeId
          };

          let liveStatus = isAtRisk ? 'FLOOD EXPOSURE RISK' : f.status;

          if (simHospital) {
            liveStatus = simHospital.status;
            details['Total Capacity'] = `${simHospital.totalBeds} beds`;
            details['Available Beds'] = `${Math.max(0, simHospital.totalBeds - simHospital.occupiedBeds)} beds (ICU: ${simHospital.icuAvailable})`;
            details['Flood Risk'] = simHospital.floodRisk;
            details['Power Backup'] = simHospital.hasPowerBackup ? 'Active' : 'Offline';
          } else if (simShelter) {
            liveStatus = simShelter.status;
            details['Capacity'] = `${simShelter.capacity} persons`;
            details['Available Space'] = `${Math.max(0, simShelter.capacity - simShelter.currentOccupants)} (${simShelter.currentOccupants} occupied)`;
            details['Supplies Remaining'] = `${simShelter.suppliesDaysRemaining} days`;
          } else if (simWarehouse) {
            liveStatus = simWarehouse.status;
            details['Stock / Capacity'] = `${simWarehouse.currentStockTons} / ${simWarehouse.capacityTons} tons`;
            details['Ration Packs'] = simWarehouse.rationPacksAvailable.toLocaleString();
            details['Water Tanks'] = simWarehouse.waterTanksAvailable;
          } else {
            details['Capacity'] = f.capacity;
          }

          details['Incoming Resources'] =
            incomingResources.length > 0
              ? incomingResources.map((r) => r.callsign).slice(0, 3).join(', ')
              : 'None en-route';

          details['Warnings'] =
            isAtRisk
              ? 'Water level approaching plinth threshold'
              : simZone && simZone.severity === 'CRITICAL'
              ? `${simZone.code} CRITICAL: ${simZone.recommendedAction}`
              : 'Nominal operations';

          onSelectEntity({
            kind: 'FACILITY',
            id: f.id,
            name: simHospital?.name ?? simShelter?.name ?? simWarehouse?.name ?? f.name,
            zoneId: f.zoneId,
            subZoneId: f.subZoneId,
            status: liveStatus,
            elevationY: f.position[1],
            details
          });
        };

        const labelClass =
          f.type === 'HOSPITAL'
            ? 'bg-white/95 border-rose-500 text-rose-700'
            : f.type === 'SHELTER'
            ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
            : f.type === 'WAREHOUSE'
            ? 'bg-violet-950/90 border-violet-500 text-violet-200'
            : f.type === 'EOC'
            ? 'bg-cyan-950/95 border-cyan-400 text-cyan-100'
            : 'bg-red-950/95 border-red-500 text-red-200';

        return (
          <group
            key={f.id}
            position={[f.position[0], f.position[1] + 0.7, f.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              handleSelect();
            }}
          >
            {/* Hospital: White building with red medical cross marker */}
            {f.type === 'HOSPITAL' && (
              <group>
                <mesh castShadow>
                  <boxGeometry args={[1.4, 1.35, 1.4]} />
                  <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
                </mesh>
                <mesh position={[0, 0.75, 0]}>
                  <boxGeometry args={[0.95, 0.2, 0.32]} />
                  <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.45} />
                </mesh>
                <mesh position={[0, 0.75, 0]}>
                  <boxGeometry args={[0.32, 0.2, 0.95]} />
                  <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.45} />
                </mesh>
              </group>
            )}

            {/* Shelter: Building with emerald shelter dome */}
            {f.type === 'SHELTER' && (
              <group>
                <mesh position={[0, -0.15, 0]} castShadow>
                  <boxGeometry args={[1.3, 0.7, 1.3]} />
                  <meshStandardMaterial color="#1E293B" />
                </mesh>
                <mesh position={[0, 0.45, 0]} castShadow>
                  <coneGeometry args={[0.95, 0.9, 6]} />
                  <meshStandardMaterial color="#10B981" emissive="#059669" emissiveIntensity={0.3} />
                </mesh>
              </group>
            )}

            {/* Warehouse: Industrial building */}
            {f.type === 'WAREHOUSE' && (
              <mesh castShadow>
                <boxGeometry args={[1.8, 1.05, 1.3]} />
                <meshStandardMaterial color="#8B5CF6" emissive="#6D28D9" emissiveIntensity={0.25} />
              </mesh>
            )}

            {/* EOC: Administrative building with command beacon */}
            {f.type === 'EOC' && (
              <group>
                <mesh castShadow>
                  <boxGeometry args={[1.7, 1.5, 1.7]} />
                  <meshStandardMaterial color="#0F172A" />
                </mesh>
                <mesh position={[0, 1.25, 0]}>
                  <octahedronGeometry args={[0.65, 0]} />
                  <meshStandardMaterial color="#06B6D4" emissive="#22D3EE" emissiveIntensity={0.6} />
                </mesh>
              </group>
            )}

            {/* Fire & Rescue Station: Red emergency facility */}
            {f.type === 'FIRE_STATION' && (
              <group>
                <mesh castShadow>
                  <boxGeometry args={[1.5, 1.1, 1.3]} />
                  <meshStandardMaterial color="#DC2626" emissive="#B91C1C" emissiveIntensity={0.35} />
                </mesh>
                <mesh position={[0, 0.8, 0]}>
                  <cylinderGeometry args={[0.25, 0.25, 0.5, 10]} />
                  <meshStandardMaterial color="#F97316" emissive="#F97316" emissiveIntensity={0.6} />
                </mesh>
              </group>
            )}

            {showLabels &&
              zoomLod !== 'DISTRICT' &&
              (zoomLod === 'URBAN' || zoomLod === 'STREET' || f.type !== 'SHELTER') && (
              <Html position={[0, 1.55, 0]} center distanceFactor={64} zIndexRange={[8, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border pointer-events-none ${
                    isAtRisk ? 'bg-rose-950/95 border-rose-400 text-rose-100 animate-pulse' : labelClass
                  }`}
                >
                  {f.id}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
};
