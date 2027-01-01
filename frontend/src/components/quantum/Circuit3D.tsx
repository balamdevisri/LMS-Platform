import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { SceneLabel } from './SceneLabel';
import * as THREE from 'three';
import { gateSymbol } from '@/quantum/gates';
import type { Step } from '@/quantum/types';

interface Circuit3DProps {
  n: number;
  steps: Step[];
  cursor: number;
  replaying: boolean;
  isDark: boolean;
  position?: [number, number, number];
}

export const Circuit3D: React.FC<Circuit3DProps> = ({
  n,
  steps,
  cursor,
  replaying,
  isDark,
  position = [0, 0.15, 0],
}) => {
  const pulseRef = useRef<THREE.Group>(null);
  const count = Math.max(1, steps.length);
  const wireLen = Math.max(4.5, count * 1.15 + 1.2);
  const startX = -wireLen / 2 + 0.6;
  const stepX = (i: number) => startX + 0.7 + i * 1.05;
  const wireY = (q: number) => ((n - 1) / 2 - q) * 0.75;

  const activeGateIndex = cursor > 0 ? cursor - 1 : -1;

  // Animate traveling light pulse along the wires during replay
  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    if (!replaying || steps.length === 0) {
      pulseRef.current.visible = false;
      return;
    }
    pulseRef.current.visible = true;
    const targetX = activeGateIndex >= 0 ? stepX(activeGateIndex) : startX;
    pulseRef.current.position.x = THREE.MathUtils.lerp(
      pulseRef.current.position.x,
      targetX,
      0.22
    );
    const s = 1 + Math.sin(clock.elapsedTime * 8) * 0.18;
    pulseRef.current.scale.setScalar(s);
  });

  const wireColor = isDark ? '#334155' : '#94a3b8';

  const wires = useMemo(
    () => Array.from({ length: n }, (_, q) => wireY(q)),
    [n]
  );

  return (
    <group position={position}>
      {/* Qubit Wires */}
      {wires.map((y, q) => (
        <group key={q}>
          <Line
            points={[
              [startX - 0.3, y, 0],
              [startX + wireLen - 0.7, y, 0],
            ]}
            color={wireColor}
            lineWidth={2}
          />
          <SceneLabel position={[startX - 0.55, y, 0]} className="pointer-events-none">
            <span className="font-mono text-[11px] font-bold text-indigo-700 dark:text-cyan-300">
              q{q}
            </span>
          </SceneLabel>
        </group>
      ))}

      {/* 3D Gate Blocks */}
      {steps.map((s, i) => {
        const x = stepX(i);
        const isLit = i === activeGateIndex;
        const isExecuted = i < cursor;
        const opacity = isExecuted ? 1 : 0.32;

        if (s.gate === 'CCX' && s.a !== undefined && s.b !== undefined && s.c !== undefined) {
          const ya = wireY(s.a);
          const yb = wireY(s.b);
          const yc = wireY(s.c);
          const yMin = Math.min(ya, yb, yc);
          const yMax = Math.max(ya, yb, yc);
          return (
            <group key={i}>
              <Line
                points={[
                  [x, yMin, 0],
                  [x, yMax, 0],
                ]}
                color={isLit ? '#34d399' : '#10b981'}
                lineWidth={isLit ? 3.5 : 2}
                transparent
                opacity={opacity}
              />
              {[ya, yb].map((cy, idx) => (
                <mesh key={idx} position={[x, cy, 0]}>
                  <sphereGeometry args={[0.11, 16, 16]} />
                  <meshStandardMaterial
                    color="#10b981"
                    emissive="#10b981"
                    emissiveIntensity={isLit ? 0.9 : 0.25}
                    transparent
                    opacity={opacity}
                  />
                </mesh>
              ))}
              <mesh position={[x, yc, 0]}>
                <boxGeometry args={[0.42, 0.42, 0.24]} />
                <meshStandardMaterial
                  color={isLit ? '#34d399' : '#059669'}
                  emissive="#10b981"
                  emissiveIntensity={isLit ? 0.85 : 0.2}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              <SceneLabel position={[x, yc, 0.16]} className="pointer-events-none">
                <span className="font-heading text-[10px] font-bold text-white">⊕</span>
              </SceneLabel>
            </group>
          );
        }

        if (s.a !== undefined && s.b !== undefined) {
          const ya = wireY(s.a);
          const yb = wireY(s.b);
          return (
            <group key={i}>
              <Line
                points={[
                  [x, ya, 0],
                  [x, yb, 0],
                ]}
                color={isLit ? '#fbbf24' : '#f59e0b'}
                lineWidth={isLit ? 3.5 : 2}
                transparent
                opacity={opacity}
              />
              <mesh position={[x, ya, 0]}>
                <sphereGeometry args={[0.12, 16, 16]} />
                <meshStandardMaterial
                  color="#f59e0b"
                  emissive="#f59e0b"
                  emissiveIntensity={isLit ? 0.9 : 0.25}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              <mesh position={[x, yb, 0]}>
                <boxGeometry args={[0.42, 0.42, 0.24]} />
                <meshStandardMaterial
                  color={isLit ? '#fbbf24' : '#ea580c'}
                  emissive="#f97316"
                  emissiveIntensity={isLit ? 0.85 : 0.2}
                  transparent
                  opacity={opacity}
                />
              </mesh>
              <SceneLabel position={[x, yb, 0.16]} className="pointer-events-none">
                <span className="font-heading text-[10px] font-bold text-white">
                  {s.gate === 'SWAP' ? '×' : s.gate === 'CZ' ? 'Z' : s.gate === 'CU1' ? 'P' : '⊕'}
                </span>
              </SceneLabel>
            </group>
          );
        }

        const y = wireY(s.q ?? 0);
        const gateCol = isLit
          ? '#22d3ee'
          : isDark
            ? '#0891b2'
            : '#4f46e5';

        return (
          <group key={i} position={[x, y, 0]}>
            <mesh>
              <boxGeometry args={[0.48, 0.48, 0.26]} />
              <meshStandardMaterial
                color={gateCol}
                emissive={gateCol}
                emissiveIntensity={isLit ? 0.85 : 0.2}
                transparent
                opacity={opacity}
              />
            </mesh>
            <SceneLabel position={[0, 0, 0.16]} className="pointer-events-none">
              <span className="font-heading text-[10px] font-bold text-white whitespace-nowrap">
                {gateSymbol(s.gate)}
              </span>
            </SceneLabel>
          </group>
        );
      })}

      {/* Traveling Replay Light Pulse */}
      <group ref={pulseRef} position={[startX, 0, 0.18]} visible={false}>
        {wires.map((y, q) => (
          <mesh key={q} position={[0, y, 0]}>
            <sphereGeometry args={[0.14, 16, 16]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.9} />
          </mesh>
        ))}
        <pointLight color="#22d3ee" intensity={1.8} distance={3} />
      </group>
    </group>
  );
};
