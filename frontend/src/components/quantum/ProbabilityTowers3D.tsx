import React, { useMemo, useState } from 'react';
import { SceneLabel } from './SceneLabel';
import { basis, fmt, phaseDeg } from '@/quantum/complex';
import type { C } from '@/quantum/types';

interface ProbabilityTowers3DProps {
  state: C[];
  n: number;
  position?: [number, number, number];
  isDark: boolean;
}

function phaseToColor(rad: number): string {
  // Map [-pi, pi] to [0, 360) degrees in HSL for crisp phase wheel coloring
  const deg = ((rad * 180) / Math.PI + 360) % 360;
  return `hsl(${Math.round(deg)}, 85%, 56%)`;
}

export const ProbabilityTowers3D: React.FC<ProbabilityTowers3DProps> = ({
  state,
  n,
  position = [0, -1.65, 0],
  isDark,
}) => {
  const [hovered, setHovered] = useState<number | null>(null);

  const towers = useMemo(() => {
    const count = state.length;
    const width = Math.min(8.5, Math.max(2.6, count * 0.72));
    const step = count > 1 ? width / (count - 1) : 0;
    const barW = Math.min(0.48, (width / Math.max(2, count)) * 0.65);

    return state.map((amp, i) => {
      const prob = amp.re * amp.re + amp.im * amp.im;
      const rad = Math.atan2(amp.im, amp.re);
      const height = Math.max(0.03, prob * 1.9);
      const x = count > 1 ? i * step - width / 2 : 0;
      return {
        i,
        ket: `|${basis(i, n)}⟩`,
        prob,
        deg: phaseDeg(amp),
        color: prob > 0.0005 ? phaseToColor(rad) : isDark ? '#334155' : '#cbd5e1',
        height,
        x,
        barW,
      };
    });
  }, [state, n, isDark]);

  return (
    <group position={position}>
      {/* Base Platform */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[Math.min(9.4, Math.max(3.2, state.length * 0.8)), 0.04, 1.1]} />
        <meshStandardMaterial
          color={isDark ? '#0f172a' : '#e2e8f0'}
          transparent
          opacity={0.75}
        />
      </mesh>

      {towers.map((t) => (
        <group key={t.i} position={[t.x, 0, 0]}>
          <mesh
            position={[0, t.height / 2, 0]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(t.i);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHovered((prev) => (prev === t.i ? null : prev));
            }}
          >
            <boxGeometry args={[t.barW, t.height, t.barW]} />
            <meshStandardMaterial
              color={t.color}
              emissive={t.color}
              emissiveIntensity={hovered === t.i ? 0.55 : t.prob > 0.01 ? 0.25 : 0}
              roughness={0.3}
              metalness={0.15}
            />
          </mesh>

          {/* Compact basis label under tower (show all for <=8 states, or hovered) */}
          {(state.length <= 8 || hovered === t.i) && (
            <SceneLabel position={[0, -0.22, 0.38]} className="pointer-events-none">
              <span className="font-mono text-[9px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {t.ket}
              </span>
            </SceneLabel>
          )}

          {/* Exact value tooltip on hover */}
          {hovered === t.i && (
            <SceneLabel position={[0, t.height + 0.35, 0]} className="pointer-events-none">
              <div className="px-2 py-1 rounded-lg bg-slate-950/90 text-white border border-cyan-400/40 shadow-lg font-mono text-[10px] whitespace-nowrap">
                <strong>{t.ket}</strong> • P={(t.prob * 100).toFixed(1)}% • ∠{fmt(t.deg, 0)}°
              </div>
            </SceneLabel>
          )}
        </group>
      ))}
    </group>
  );
};
