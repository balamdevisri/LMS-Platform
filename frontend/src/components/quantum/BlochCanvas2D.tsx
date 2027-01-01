import React, { useEffect, useRef, useState } from 'react';

interface BlochCanvas2DProps {
  vec: [number, number, number];
  label: string;
  sub: string;
  isDark: boolean;
  autoRotate: boolean;
  selected?: boolean;
  /** Width in pixels; phones get a little less. */
  size?: number;
  onSelect?: () => void;
  onDropGate?: (gate: string) => void;
}

export const BlochCanvas2D: React.FC<BlochCanvas2DProps> = ({
  vec,
  label,
  sub,
  isDark,
  autoRotate,
  selected,
  size = 255,
  onSelect,
  onDropGate,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const cur = useRef<[number, number, number]>([0, 0, 1]);
  const vecRef = useRef(vec);
  vecRef.current = vec;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const [dragOver, setDragOver] = useState(false);

  const orbitRef = useRef({ yaw: -0.5, tilt: 0.3, dragging: false, lastX: 0, lastY: 0 });

  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(max-width: 768px)').matches ||
      window.matchMedia('(pointer: coarse)').matches);
  const cssSize = isMobile ? Math.min(210, Math.max(150, size)) : size;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(cssSize * dpr);
    cv.height = Math.round(cssSize * dpr);

    const seg = isMobile ? 40 : 64;
    const latCount: number = isMobile ? 3 : 5;
    const lonCount = isMobile ? 4 : 6;
    const frameMs = isMobile ? 1000 / 30 : 0;
    const lerp = isMobile ? 0.12 : 0.08;

    let raf = 0;
    let running = false;
    let last = 0;
    let drawnKey = '';

    const draw = (t: number) => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (frameMs && t - last < frameMs) return;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;

      if (autoRotateRef.current && !orbitRef.current.dragging) {
        orbitRef.current.yaw += dt * 0.42;
      }

      const target = vecRef.current;
      // Nothing moved since the last frame: skip the repaint.
      const key = `${target.join()}|${orbitRef.current.yaw}|${orbitRef.current.tilt}|${isDarkRef.current}`;
      const settled = cur.current.every((v, i) => Math.abs(v - target[i]) < 0.001);
      if (settled && key === drawnKey) return;
      drawnKey = key;
      cur.current = cur.current.map((v, i) => v + (target[i] - v) * lerp) as [
        number,
        number,
        number,
      ];
      const [vx, vy, vz] = cur.current;
      const dark = isDarkRef.current;

      const W = cv.width;
      const cx = W / 2;
      const cy = W / 2;
      const R = W * 0.34;
      const ang = orbitRef.current.yaw;
      const tilt = orbitRef.current.tilt;

      const proj = (x: number, y: number, z: number) => {
        const xr = x * Math.cos(ang) - y * Math.sin(ang);
        const yr = x * Math.sin(ang) + y * Math.cos(ang);
        // Camera looks slightly down: +z (|0⟩) is up, +y points away from the viewer.
        const y2 = z * Math.cos(tilt) + yr * Math.sin(tilt);
        const z2 = z * Math.sin(tilt) - yr * Math.cos(tilt);
        const s = R * (1 + z2 * 0.12);
        return [cx + xr * s, cy - y2 * s, z2] as const;
      };

      ctx.clearRect(0, 0, W, W);

      const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.06, cx, cy, R * 1.25);
      if (dark) {
        g.addColorStop(0, 'rgba(34, 211, 238, 0.26)');
        g.addColorStop(0.55, 'rgba(139, 92, 246, 0.18)');
        g.addColorStop(1, 'rgba(5, 8, 22, 0.7)');
      } else {
        g.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
        g.addColorStop(0.55, 'rgba(199, 210, 254, 0.55)');
        g.addColorStop(1, 'rgba(79, 70, 229, 0.14)');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(34, 211, 238, 0.45)' : 'rgba(79, 70, 229, 0.55)';
      ctx.lineWidth = 1.6 * dpr;
      ctx.stroke();

      const ring = (pts: [number, number, number][], col: string, w = 1) => {
        ctx.beginPath();
        pts.forEach((p, i) => {
          const [px, py] = proj(...p);
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        });
        ctx.strokeStyle = col;
        ctx.lineWidth = w * dpr;
        ctx.stroke();
      };

      for (let k = 0; k < latCount; k++) {
        const z = latCount === 1 ? 0 : -2 / 3 + (4 / 3) * (k / (latCount - 1));
        const r = Math.sqrt(Math.max(0, 1 - z * z));
        const equator = Math.abs(z) < 0.01;
        ring(
          Array.from({ length: seg + 1 }, (_, s) => {
            const a = (s / seg) * 2 * Math.PI;
            return [r * Math.cos(a), r * Math.sin(a), z] as [number, number, number];
          }),
          equator
            ? dark
              ? 'rgba(251, 146, 60, 0.78)'
              : 'rgba(245, 158, 11, 0.82)'
            : dark
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(79, 70, 229, 0.22)',
          equator ? 1.8 : 0.9
        );
      }

      for (let k = 0; k < lonCount; k++) {
        const ph = (k * Math.PI) / lonCount;
        ring(
          Array.from({ length: seg + 1 }, (_, s) => {
            const th = (s / seg) * 2 * Math.PI;
            return [
              Math.sin(th) * Math.cos(ph),
              Math.sin(th) * Math.sin(ph),
              Math.cos(th),
            ] as [number, number, number];
          }),
          dark ? 'rgba(34, 211, 238, 0.16)' : 'rgba(79, 70, 229, 0.16)',
          0.9
        );
      }

      const axis = (v: [number, number, number], txt: string, col: string) => {
        const [x1, y1] = proj(-v[0] * 1.1, -v[1] * 1.1, -v[2] * 1.1);
        const [x2, y2] = proj(v[0] * 1.22, v[1] * 1.22, v[2] * 1.22);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2 * dpr;
        ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.font = `600 ${Math.round((isMobile ? 11 : 12.5) * dpr)}px 'JetBrains Mono', ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(txt, x2, y2 - 4 * dpr);
      };
      axis([1, 0, 0], 'x |+⟩', dark ? '#34d399' : '#059669');
      axis([0, 1, 0], 'y |+i⟩', dark ? '#22d3ee' : '#0284c7');
      axis([0, 0, 1], 'z |0⟩', dark ? '#a78bfa' : '#4f46e5');

      const [bx, by] = proj(0, 0, -1.28);
      ctx.fillStyle = dark ? '#fb923c' : '#d97706';
      ctx.font = `600 ${Math.round((isMobile ? 11 : 12.5) * dpr)}px 'JetBrains Mono', ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('|1⟩', bx, by + 12 * dpr);

      const phi = Math.atan2(vy, vx);
      const rr = Math.hypot(vx, vy);
      if (rr > 0.08) {
        ring(
          Array.from({ length: (isMobile ? 16 : 32) + 1 }, (_, s) => {
            const a = (phi * s) / (isMobile ? 16 : 32);
            return [Math.cos(a), Math.sin(a), 0] as [number, number, number];
          }),
          dark ? 'rgba(34, 211, 238, 0.92)' : 'rgba(79, 70, 229, 0.9)',
          2.6
        );
      }

      const [ax, ay] = proj(vx, vy, vz);
      if (!isMobile) {
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 12 * dpr;
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4 * dpr;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ax, ay, 7.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(cx, cy, 3.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#e2e8f0' : '#312e81';
      ctx.fill();
    };

    const start = () => {
      if (!running && !document.hidden) {
        running = true;
        last = 0;
        drawnKey = '';
        raf = requestAnimationFrame(draw);
      }
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => entries.forEach((e) => (e.isIntersecting ? start() : stop())),
            { rootMargin: '80px' }
          )
        : null;
    if (io) io.observe(cv);
    else start();

    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [cssSize, isMobile]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
      onDragOver={(e) => {
        if (!onDropGate) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const gate = e.dataTransfer.getData('text/plain');
        if (gate && onDropGate) onDropGate(gate);
      }}
      className={`ql-focus p-3 transition-all cursor-pointer flex flex-col items-center rounded-2xl ${
        dragOver
          ? 'ring-2 ring-amber-400 dark:ring-cyan-400 bg-amber-500/10 dark:bg-cyan-500/10 scale-[1.02]'
          : selected
            ? 'ring-2 ring-indigo-500/70 dark:ring-cyan-400/70 bg-indigo-500/5 dark:bg-cyan-500/5'
            : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
      }`}
    >
      <canvas
        ref={ref}
        onPointerDown={(e) => {
          orbitRef.current.dragging = true;
          orbitRef.current.lastX = e.clientX;
          orbitRef.current.lastY = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!orbitRef.current.dragging) return;
          const dx = e.clientX - orbitRef.current.lastX;
          const dy = e.clientY - orbitRef.current.lastY;
          orbitRef.current.lastX = e.clientX;
          orbitRef.current.lastY = e.clientY;
          orbitRef.current.yaw += dx * 0.012;
          orbitRef.current.tilt = Math.max(
            -1.35,
            Math.min(1.35, orbitRef.current.tilt + dy * 0.012)
          );
        }}
        onPointerCancel={() => {
          orbitRef.current.dragging = false;
        }}
        onPointerUp={(e) => {
          orbitRef.current.dragging = false;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {}
        }}
        style={{
          width: `min(${cssSize}px, 72vw)`,
          height: 'auto',
          aspectRatio: '1',
          touchAction: 'pan-y',
        }}
        className="block cursor-grab active:cursor-grabbing select-none"
        aria-label={`Interactive 3D Bloch sphere ${label}. Drop a gate here to apply it.`}
      />
      <div className="mt-1.5 flex items-center gap-1.5 font-heading text-sm font-bold text-slate-900 dark:text-white">
        <span>{label}</span>
        {selected && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950">
            Active
          </span>
        )}
      </div>
      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 text-center mt-0.5">
        {sub}
      </div>
    </div>
  );
};
