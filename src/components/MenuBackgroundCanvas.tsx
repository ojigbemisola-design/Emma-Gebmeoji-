import React, { useEffect, useRef } from 'react';

export const MenuBackgroundCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const cols = 22;
    const rows = 14;
    const layout: number[][] = Array.from({ length: rows }, (_, y) =>
      Array.from({ length: cols }, (_, x) => {
        if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) return 1;
        if ((x % 2 === 0 && y % 2 === 0) || ((x * 7 + y * 13) % 11 === 0 && (x > 2 || y > 2))) {
          return 1;
        }
        return 0;
      })
    );
    for (let x = 3; x < cols - 3; x++) {
      layout[6][x] = 0;
      layout[7][x] = 0;
    }

    const dust = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 37) % 100) / 100,
      r: 1 + (i % 3) * 0.8,
      speed: 0.008 + (i % 5) * 0.004,
      alpha: 0.15 + (i % 4) * 0.1,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();

    const render = (now: number) => {
      const t = (now - startTime) / 1000;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.fillStyle = '#07080D';
      ctx.fillRect(0, 0, w, h);

      const tileSize = Math.max(44, Math.ceil(Math.max(w / (cols - 2), h / (rows - 2))));
      const panX = Math.sin(t * 0.18) * tileSize * 0.7;
      const panY = Math.cos(t * 0.14) * tileSize * 0.45;
      const offsetX = (w - cols * tileSize) / 2 + panX;
      const offsetY = (h - rows * tileSize) / 2 + panY;

      // Draw normal stone maze background
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = offsetX + x * tileSize;
          const py = offsetY + y * tileSize;
          if (px + tileSize < 0 || py + tileSize < 0 || px > w || py > h) continue;

          if (layout[y][x] === 1) {
            ctx.fillStyle = '#12151F';
            ctx.fillRect(px, py, tileSize, tileSize);
            ctx.fillStyle = '#1E2434';
            ctx.fillRect(px + 2, py + 2, tileSize - 4, 3);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.strokeRect(px + 0.5, py + 0.5, tileSize - 1, tileSize - 1);
          } else {
            ctx.fillStyle = '#0B0D14';
            ctx.fillRect(px, py, tileSize, tileSize);
            ctx.strokeStyle = 'rgba(255,255,255,0.02)';
            ctx.strokeRect(px + 0.5, py + 0.5, tileSize - 1, tileSize - 1);
          }
        }
      }

      // Wandering human survivor silhouette + torchlight beam
      const phase = t * 0.45;
      const walkX = Math.sin(phase) * 4.5;
      const dir = Math.cos(phase) >= 0 ? 1 : -1;
      const explorerX = offsetX + (cols * 0.5 + walkX) * tileSize;
      const explorerY = offsetY + 6.5 * tileSize;

      // Warm exit beacon on the right
      const exitX = offsetX + (cols - 3.5) * tileSize;
      const exitY = offsetY + 6.5 * tileSize;
      const exitGrad = ctx.createRadialGradient(exitX, exitY, 4, exitX, exitY, tileSize * 3.2);
      exitGrad.addColorStop(0, 'rgba(245, 158, 11, 0.35)');
      exitGrad.addColorStop(0.45, 'rgba(245, 158, 11, 0.08)');
      exitGrad.addColorStop(1, 'rgba(7, 8, 13, 0)');
      ctx.fillStyle = exitGrad;
      ctx.beginPath();
      ctx.arc(exitX, exitY, tileSize * 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Flickering torchlight cone + glow
      const flicker = 1 + Math.sin(t * 9) * 0.04;
      const torchGrad = ctx.createRadialGradient(
        explorerX,
        explorerY,
        6,
        explorerX,
        explorerY,
        tileSize * 4.2 * flicker
      );
      torchGrad.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
      torchGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
      torchGrad.addColorStop(1, 'rgba(7, 8, 13, 0)');
      ctx.fillStyle = torchGrad;
      ctx.beginPath();
      const beamAngle = dir > 0 ? 0 : Math.PI;
      ctx.moveTo(explorerX, explorerY);
      ctx.arc(explorerX, explorerY, tileSize * 4.2 * flicker, beamAngle - 0.48, beamAngle + 0.48);
      ctx.closePath();
      ctx.fill();

      // Human survivor top-down silhouette
      ctx.save();
      ctx.translate(explorerX, explorerY);
      ctx.rotate(beamAngle);
      const hr = tileSize * 0.24;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(-hr * 0.1, 0, hr * 0.55, hr * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DFC3AD';
      ctx.beginPath();
      ctx.arc(hr * 0.15, 0, hr * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1C1917';
      ctx.beginPath();
      ctx.arc(hr * 0.04, 0, hr * 0.45, Math.PI * 0.4, Math.PI * 1.6);
      ctx.fill();
      ctx.restore();

      // Distant stalking monster eyes behind human
      const stalkerX = offsetX + (cols * 0.5 + Math.sin(phase - 0.68) * 4.5) * tileSize;
      const stalkerY = offsetY + 7.35 * tileSize;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
      ctx.beginPath();
      ctx.arc(stalkerX - 4, stalkerY, 2.2, 0, Math.PI * 2);
      ctx.arc(stalkerX + 4, stalkerY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Drifting golden embers
      for (const d of dust) {
        const dx = ((d.x + t * d.speed * 0.4) % 1) * w;
        const dy = ((1 + d.y - ((t * d.speed) % 1)) % 1) * h;
        ctx.fillStyle = `rgba(251, 191, 36, ${d.alpha * (0.65 + 0.35 * Math.sin(t * 2 + d.x * 10))})`;
        ctx.beginPath();
        ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft vignette
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      vig.addColorStop(0, 'rgba(7, 8, 13, 0.45)');
      vig.addColorStop(0.6, 'rgba(7, 8, 13, 0.78)');
      vig.addColorStop(1, 'rgba(7, 8, 13, 0.94)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
    />
  );
};
