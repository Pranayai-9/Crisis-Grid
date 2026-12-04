import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import bridgesRaw from '../../data/varuna-infrastructure/bridges.json';
import { TwinAlarm } from '../../simulation/stepSimulation';
import { VARUNA_ZONES } from '../../spatial/zoneUtils';
import { getElevation } from '../../spatial/elevation';
import { ZoomLodLevel } from './DetailedRoadLayer';

interface AlarmMarkersLayerProps {
  visible?: boolean;
  showLabels?: boolean;
  zoomLod: ZoomLodLevel;
  alarms: TwinAlarm[];
  failedBridges: Set<string>;
  nh27Blocked: boolean;
}

export const AlarmMarkersLayer: React.FC<AlarmMarkersLayerProps> = ({
  visible = true,
  showLabels = true,
  zoomLod,
  alarms,
  failedBridges,
  nh27Blocked
}) => {
  const pulseGroupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!pulseGroupRef.current) return;
    const s = 1 + Math.sin(clock.getElapsedTime() * 4.5) * 0.16;
    pulseGroupRef.current.children.forEach((c) => {
      c.scale.set(s, s, 1);
    });
  });

  if (!visible) return null;

  const positionedAlarms = alarms.filter((a) => a.position);
  const criticalZones = alarms
    .filter((a) => a.category === 'ZONAL' && a.severity === 'CRITICAL')
    .map((a) => {
      const z = VARUNA_ZONES.find((vz) => vz.id === a.zoneId);
      if (!z) return null;
      return {
        alarm: a,
        x: z.labelPosition[0],
        y: getElevation(z.labelPosition[0], z.labelPosition[1]) + 0.4,
        z: z.labelPosition[1]
      };
    })
    .filter(Boolean) as Array<{ alarm: TwinAlarm; x: number; y: number; z: number }>;

  const failedBridgePositions = bridgesRaw
    .filter((b) => failedBridges.has(b.id))
    .map((b) => ({
      id: b.id,
      x: b.position[0],
      y: b.position[1] + 2.1,
      z: b.position[2]
    }));

  return (
    <group>
      {/* Pulsing Zonal Critical Rings */}
      <group ref={pulseGroupRef}>
        {criticalZones.map(({ alarm, x, y, z }) => (
          <mesh key={alarm.id} position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.4, 4.1, 24]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.65} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>

      {/* Geographical & Infrastructural Alarm Beacons */}
      {positionedAlarms.map((alm) => {
        const [ax, ay, az] = alm.position!;
        const color = alm.severity === 'CRITICAL' ? '#EF4444' : '#F59E0B';
        return (
          <group key={alm.id} position={[ax, ay + 0.8, az]}>
            <mesh>
              <coneGeometry args={[0.75, 1.4, 4]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.75} />
            </mesh>
            {showLabels && zoomLod !== 'DISTRICT' && (
              <Html position={[0, 1.3, 0]} center distanceFactor={62} zIndexRange={[12, 0]}>
                <div
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border pointer-events-none ${
                    alm.severity === 'CRITICAL'
                      ? 'bg-rose-950/95 border-rose-400 text-rose-100 animate-pulse'
                      : 'bg-amber-950/95 border-amber-400 text-amber-100'
                  }`}
                >
                  ⚠ {alm.title}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Road Network Alarms: Failed Bridges & SH-27 Blockage */}
      {failedBridgePositions.map((fb) => (
        <group key={`ALM_BR_${fb.id}`} position={[fb.x, fb.y, fb.z]}>
          <mesh>
            <octahedronGeometry args={[0.75, 0]} />
            <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.9} />
          </mesh>
          {showLabels && (
            <Html position={[0, 1.15, 0]} center distanceFactor={58} zIndexRange={[14, 0]}>
              <div className="px-2 py-0.5 rounded bg-rose-950/95 border border-rose-400 text-rose-100 text-[9px] font-mono font-bold whitespace-nowrap animate-pulse pointer-events-none">
                ⛔ BRIDGE {fb.id} FAILED · REROUTING
              </div>
            </Html>
          )}
        </group>
      ))}

      {nh27Blocked && (
        <group position={[-18, getElevation(-18, 8) + 2.2, 8]}>
          <mesh>
            <octahedronGeometry args={[0.7, 0]} />
            <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.85} />
          </mesh>
          {showLabels && (
            <Html position={[0, 1.1, 0]} center distanceFactor={60} zIndexRange={[14, 0]}>
              <div className="px-2 py-0.5 rounded bg-rose-950/95 border border-rose-400 text-rose-100 text-[9px] font-mono font-bold whitespace-nowrap pointer-events-none">
                ⛔ SH-27 CORRIDOR BLOCKED
              </div>
            </Html>
          )}
        </group>
      )}
    </group>
  );
};
