import React, { useEffect, useRef } from 'react';
import zonesData from '../../data/varuna_zones.json';
import infraData from '../../data/varuna_infrastructure.json';
import { WORLD_CONFIG } from '../../spatial/worldConfig';
import { RIVER_SPINE_SAMPLES } from '../../spatial/riverSpline';
import { HYDRO_COLS, HYDRO_ROWS } from '../../spatial/hydroGrid';

interface Minimap2DProps {
  hydroField: Float32Array | null;
  cameraTarget: { x: number; z: number };
  onTeleport: (x: number, z: number) => void;
}

const WIDTH = 210;
const HEIGHT = 175;

function worldToMini(x: number, z: number): [number, number] {
  const mx = ((x - WORLD_CONFIG.X_MIN) / WORLD_CONFIG.WIDTH) * WIDTH;
  const my = ((z - WORLD_CONFIG.Z_MIN) / WORLD_CONFIG.DEPTH) * HEIGHT;
  return [mx, my];
}

export const Minimap2D: React.FC<Minimap2DProps> = ({
  hydroField,
  cameraTarget,
  onTeleport
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Dark-mode EOC background
    ctx.fillStyle = '#011926';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // 2. Macro Zones Z1-Z5
    zonesData.forEach((z) => {
      const pts = z.polygon as [number, number][];
      if (!pts || pts.length < 3) return;
      ctx.beginPath();
      pts.forEach(([px, pz], idx) => {
        const [mx, my] = worldToMini(px, pz);
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(30, 58, 95, 0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(109, 145, 176, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const [cx, cy] = worldToMini(z.labelPosition[0], z.labelPosition[2]);
      ctx.fillStyle = '#6d91b0';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(z.id, cx - 7, cy + 3);
    });

    // 3. Active Flood Extent from hydroField
    if (hydroField && hydroField.length >= HYDRO_COLS * HYDRO_ROWS * 5) {
      const cellW = WIDTH / HYDRO_COLS;
      const cellH = HEIGHT / HYDRO_ROWS;
      for (let r = 0; r < HYDRO_ROWS; r += 2) {
        for (let c = 0; c < HYDRO_COLS; c += 2) {
          const depthM = hydroField[(r * HYDRO_COLS + c) * 5 + 1];
          if (depthM < 0.15) continue;
          ctx.fillStyle =
            depthM >= 1.2
              ? 'rgba(217, 70, 239, 0.85)'
              : depthM >= 0.6
              ? 'rgba(103, 232, 249, 0.78)'
              : depthM >= 0.3
              ? 'rgba(6, 182, 212, 0.65)'
              : 'rgba(30, 111, 159, 0.55)';
          ctx.fillRect(c * cellW, r * cellH, cellW * 2.1, cellH * 2.1);
        }
      }
    }

    // 4. River Spine & Reservoir
    ctx.beginPath();
    RIVER_SPINE_SAMPLES.forEach((p, i) => {
      const [mx, my] = worldToMini(p.x, p.z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 5. Key Facilities (EOC, Hospitals, Bridges)
    infraData.facilities.forEach((f) => {
      if (f.type !== 'EOC' && f.type !== 'HOSPITAL' && f.type !== 'DAM') return;
      const [mx, my] = worldToMini(f.position[0], f.position[2]);
      ctx.fillStyle = f.type === 'EOC' ? '#f6c51b' : f.type === 'DAM' ? '#38bdf8' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(mx, my, f.type === 'EOC' ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // 6. Camera Focus Reticle
    const [tx, ty] = worldToMini(cameraTarget.x, cameraTarget.z);
    ctx.strokeStyle = '#f6c51b';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(tx - 16, ty - 12, 32, 24);
    ctx.beginPath();
    ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f6c51b';
    ctx.fill();
  }, [hydroField, cameraTarget]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const wx = WORLD_CONFIG.X_MIN + (mx / WIDTH) * WORLD_CONFIG.WIDTH;
    const wz = WORLD_CONFIG.Z_MIN + (my / HEIGHT) * WORLD_CONFIG.DEPTH;
    onTeleport(wx, wz);
  };

  return (
    <div className="rounded-lg border border-[#1e3a5f] bg-[#011926]/95 p-1.5 shadow-xl">
      <div className="flex items-center justify-between text-[9px] font-mono text-[#92e6e4] mb-1 px-0.5">
        <span>2D TACTICAL MINIMAP (N ↑)</span>
        <span className="text-[#6d91b0]">Click to Fly</span>
      </div>
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        onClick={handleClick}
        className="rounded border border-[#1e3a5f] cursor-crosshair block"
      />
    </div>
  );
};
