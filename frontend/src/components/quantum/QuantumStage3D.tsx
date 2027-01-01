import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import { SceneLabel } from './SceneLabel';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Circuit3D } from '@/components/quantum/Circuit3D';
import { ProbabilityTowers3D } from '@/components/quantum/ProbabilityTowers3D';
import type { C, ReducedQubitState, Step } from '@/quantum/types';

export type StageView = 'bloch' | 'towers' | 'circuit';

/**
 * Maps right-handed Bloch coordinates (bx, by, bz) to right-handed Three.js
 * scene coordinates where +Y is up:
 *   e_bx = (1, 0, 0), e_by = (0, 0, -1), e_bz = (0, 1, 0)
 *   e_bx × e_by = (1,0,0) × (0,0,-1) = (0,1,0) = e_bz  (right-handed!)
 */
export function blochToScene(vec: [number, number, number]): [number, number, number] {
  return [vec[0], vec[2], -vec[1]];
}

interface BlochSphere3DProps {
  index: number;
  position: [number, number, number];
  reduced: ReducedQubitState;
  showMixedAura: boolean;
  isDark: boolean;
  selected: boolean;
  trailResetKey: number;
  collapseSignal: number;
  onSelect: () => void;
}

const TRAIL_MAX = 32;
const UP_VEC = new THREE.Vector3(0, 1, 0);

const BlochSphere3D: React.FC<BlochSphere3DProps> = ({
  index,
  position,
  reduced,
  showMixedAura,
  isDark,
  selected,
  trailResetKey,
  collapseSignal,
  onSelect,
}) => {
  const arrowGroupRef = useRef<THREE.Group>(null);
  const collapseRingRef = useRef<THREE.Mesh>(null);
  const collapseProgressRef = useRef(0);
  const trailPtsRef = useRef<THREE.Vector3[]>([]);
  const prevTipRef = useRef<THREE.Vector3 | null>(null);
  const scratchDir = useRef(new THREE.Vector3());
  const scratchQuat = useRef(new THREE.Quaternion());
  const scratchTailCol = useRef(new THREE.Color());
  const scratchHeadCol = useRef(new THREE.Color('#f97316'));
  const scratchMixCol = useRef(new THREE.Color());

  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(max-width: 768px)').matches ||
      window.matchMedia('(pointer: coarse)').matches);

  const sceneVec = useMemo(() => blochToScene(reduced.vec), [reduced.vec]);
  const tipPos = useMemo(
    () => new THREE.Vector3(sceneVec[0], sceneVec[1], sceneVec[2]),
    [sceneVec]
  );

  const trailGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(TRAIL_MAX * 3);
    const colors = new Float32Array(TRAIL_MAX * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setDrawRange(0, 0);
    return geo;
  }, []);

  const trailMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
      }),
    []
  );

  const trailLine = useMemo(() => new THREE.Line(trailGeo, trailMaterial), [trailGeo, trailMaterial]);

  useEffect(() => {
    trailPtsRef.current = [];
    prevTipRef.current = null;
    trailGeo.setDrawRange(0, 0);
  }, [trailResetKey, trailGeo]);

  useEffect(() => {
    if (collapseSignal > 0) {
      collapseProgressRef.current = 1;
    }
  }, [collapseSignal]);

  useEffect(() => {
    return () => {
      trailGeo.dispose();
      trailMaterial.dispose();
    };
  }, [trailGeo, trailMaterial]);

  useFrame((_, delta) => {
    const dir = scratchDir.current.copy(tipPos);
    const len = dir.length();

    if (arrowGroupRef.current) {
      if (len > 1e-4) {
        dir.divideScalar(len);
        scratchQuat.current.setFromUnitVectors(UP_VEC, dir);
        arrowGroupRef.current.quaternion.copy(scratchQuat.current);
        arrowGroupRef.current.scale.set(1, Math.max(0.08, len), 1);
      } else {
        arrowGroupRef.current.scale.set(1, 0.08, 1);
      }
    }

    // Measurement collapse ring pulse
    if (collapseRingRef.current) {
      if (collapseProgressRef.current > 0.01) {
        collapseProgressRef.current = Math.max(0, collapseProgressRef.current - delta * 2.6);
        const p = 1 - collapseProgressRef.current;
        collapseRingRef.current.visible = true;
        collapseRingRef.current.scale.setScalar(0.6 + p * 0.95);
        const mat = collapseRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = collapseProgressRef.current * 0.85;
      } else {
        collapseRingRef.current.visible = false;
      }
    }

    // Fading trail (zero per-frame allocations after initial point push)
    if (!prevTipRef.current || prevTipRef.current.distanceToSquared(tipPos) > 0.0004) {
      if (!prevTipRef.current) prevTipRef.current = new THREE.Vector3();
      prevTipRef.current.copy(tipPos);
      if (trailPtsRef.current.length >= TRAIL_MAX) {
        const recycled = trailPtsRef.current.shift()!;
        recycled.copy(tipPos);
        trailPtsRef.current.push(recycled);
      } else {
        trailPtsRef.current.push(tipPos.clone());
      }
      if (trailPtsRef.current.length >= 2) {
        const posAttr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
        const colAttr = trailGeo.getAttribute('color') as THREE.BufferAttribute;
        const count = trailPtsRef.current.length;
        scratchTailCol.current.set(isDark ? '#0b1124' : '#c7d2fe');

        for (let i = 0; i < count; i++) {
          const p = trailPtsRef.current[i];
          posAttr.setXYZ(i, p.x, p.y, p.z);
          const alpha = i / (count - 1);
          scratchMixCol.current.copy(scratchTailCol.current).lerp(scratchHeadCol.current, alpha);
          colAttr.setXYZ(i, scratchMixCol.current.r, scratchMixCol.current.g, scratchMixCol.current.b);
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        trailGeo.setDrawRange(0, count);
      }
    }
  });

  const { equatorPts, meridianXPts, meridianYPts } = useMemo(() => {
    const seg = isMobile ? 36 : 64;
    const eq: [number, number, number][] = [];
    const mx: [number, number, number][] = [];
    const my: [number, number, number][] = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      eq.push(blochToScene([Math.cos(a), Math.sin(a), 0]));
      mx.push(blochToScene([Math.cos(a), 0, Math.sin(a)]));
      my.push(blochToScene([0, Math.cos(a), Math.sin(a)]));
    }
    return { equatorPts: eq, meridianXPts: mx, meridianYPts: my };
  }, []);

  const ringColor = isDark ? '#334155' : '#cbd5e1';
  const eqColor = isDark ? '#fb923c' : '#f59e0b';
  const sphereColor = isDark ? '#0ea5e9' : '#6366f1';
  const mixedness = Math.max(0, Math.min(1, (1 - reduced.purity) * 2));

  return (
    <group position={position}>
      {/* Clickable Sphere Shell */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <sphereGeometry args={[1, isMobile ? 20 : 36, isMobile ? 14 : 24]} />
        <meshPhysicalMaterial
          color={sphereColor}
          transparent
          opacity={isDark ? 0.14 : 0.16}
          roughness={0.2}
          metalness={0.1}
          depthWrite={false}
        />
      </mesh>

      {/* Mixed-state aura for >2 qubits (no pairwise links from single-qubit entropy) */}
      {showMixedAura && mixedness > 0.04 && (
        <mesh>
          <sphereGeometry args={[1.08, 28, 20]} />
          <meshBasicMaterial
            color={isDark ? '#a855f7' : '#8b5cf6'}
            transparent
            opacity={0.08 + mixedness * 0.18}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Measurement Collapse Flash Ring */}
      <mesh ref={collapseRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.95, 1.12, 48]} />
        <meshBasicMaterial color="#10b981" side={THREE.DoubleSide} transparent opacity={0} />
      </mesh>

      {/* Equator & Meridians */}
      <Line points={equatorPts} color={eqColor} lineWidth={1.5} transparent opacity={0.75} />
      <Line points={meridianXPts} color={ringColor} lineWidth={1} transparent opacity={0.45} />
      <Line points={meridianYPts} color={ringColor} lineWidth={1} transparent opacity={0.45} />

      {/* Right-Handed Orthogonal Axes */}
      <Line
        points={[blochToScene([-1.15, 0, 0]), blochToScene([1.15, 0, 0])]}
        color={isDark ? '#34d399' : '#059669'}
        lineWidth={1.2}
        dashed
        dashSize={0.08}
        gapSize={0.05}
      />
      <Line
        points={[blochToScene([0, -1.15, 0]), blochToScene([0, 1.15, 0])]}
        color={isDark ? '#22d3ee' : '#0284c7'}
        lineWidth={1.2}
        dashed
        dashSize={0.08}
        gapSize={0.05}
      />
      <Line
        points={[blochToScene([0, 0, -1.15]), blochToScene([0, 0, 1.15])]}
        color={isDark ? '#a78bfa' : '#4f46e5'}
        lineWidth={1.2}
        dashed
        dashSize={0.08}
        gapSize={0.05}
      />

      {/* Basis Labels */}
      <SceneLabel position={blochToScene([1.28, 0, 0])} className="pointer-events-none">
        <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
          x |+⟩
        </span>
      </SceneLabel>
      <SceneLabel position={blochToScene([0, 1.28, 0])} className="pointer-events-none">
        <span className="font-mono text-[10px] font-bold text-sky-600 dark:text-cyan-300 whitespace-nowrap">
          y |+i⟩
        </span>
      </SceneLabel>
      <SceneLabel position={blochToScene([0, 0, 1.28])} className="pointer-events-none">
        <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-violet-300 whitespace-nowrap">
          z |0⟩
        </span>
      </SceneLabel>
      <SceneLabel position={blochToScene([0, 0, -1.28])} className="pointer-events-none">
        <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300 whitespace-nowrap">
          |1⟩
        </span>
      </SceneLabel>

      {/* Fading Gate Trail */}
      <primitive object={trailLine} />

      {/* Bloch State Vector Arrow */}
      <group ref={arrowGroupRef}>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 0.84, 16]} />
          <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, 0.91, 0]}>
          <coneGeometry args={[0.085, 0.18, 18]} />
          <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.45} />
        </mesh>
      </group>

      {/* Origin Dot */}
      <mesh>
        <sphereGeometry args={[0.055, 16, 16]} />
        <meshStandardMaterial color={isDark ? '#e2e8f0' : '#312e81'} />
      </mesh>

      {/* Active Selection Ring */}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.28, 0]}>
          <ringGeometry args={[0.92, 1.04, 48]} />
          <meshBasicMaterial
            color={isDark ? '#22d3ee' : '#4f46e5'}
            side={THREE.DoubleSide}
            transparent
            opacity={0.85}
          />
        </mesh>
      )}

      {/* Qubit Caption */}
      <SceneLabel position={[0, -1.58, 0]} className="pointer-events-none">
        <div className="text-center whitespace-nowrap">
          <div className="font-heading text-xs font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1">
            <span>Qubit {index}</span>
            {selected && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-sans bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950">
                Active
              </span>
            )}
          </div>
          <div className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
            |r|={reduced.len.toFixed(2)} • θ={Math.round(reduced.theta)}° • φ={Math.round(reduced.phi)}°
          </div>
        </div>
      </SceneLabel>
    </group>
  );
};

interface SceneRigProps {
  state: C[];
  reds: ReducedQubitState[];
  conc: number | null;
  steps: Step[];
  cursor: number;
  replaying: boolean;
  stageView: StageView;
  noiseActive: boolean;
  isDark: boolean;
  selected: number;
  autoRotate: boolean;
  resetSignal: number;
  trailResetKey: number;
  collapseSignal: number;
  onSelect: (i: number) => void;
}

const SceneRig: React.FC<SceneRigProps> = ({
  state,
  reds,
  conc,
  steps,
  cursor,
  replaying,
  stageView,
  noiseActive,
  isDark,
  selected,
  autoRotate,
  resetSignal,
  trailResetKey,
  collapseSignal,
  onSelect,
}) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { invalidate, camera, size } = useThree();

  useEffect(() => {
    if (resetSignal > 0 && controlsRef.current) {
      controlsRef.current.reset();
      invalidate();
    }
  }, [resetSignal, invalidate]);

  useEffect(() => {
    invalidate();
  }, [state, reds, conc, cursor, replaying, stageView, isDark, selected, invalidate]);

  const spacing = reds.length > 3 ? 2.85 : 3.1;
  const totalWidth = (reds.length - 1) * spacing;
  const showEntangleLink = !noiseActive && reds.length === 2 && conc !== null && conc > 0.02;
  const showMixedAura = reds.length > 2 || noiseActive;
  const activeView: StageView = replaying ? 'circuit' : stageView;

  // Step back until the whole scene fits, on any screen shape.
  const sceneHalfWidth =
    activeView === 'bloch'
      ? totalWidth / 2 + 1.6
      : activeView === 'towers'
        ? Math.min(4.9, Math.max(1.8, state.length * 0.42))
        : Math.max(4.5, steps.length * 1.15 + 1.2) / 2 + 0.6;
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.max(4.6, sceneHalfWidth / (Math.tan((42 * Math.PI) / 360) * aspect));
    camera.position.set(0, distance * 0.2, distance);
    controlsRef.current?.update();
    controlsRef.current?.saveState();
    invalidate();
  }, [camera, invalidate, sceneHalfWidth, size.height, size.width]);

  return (
    <>
      <ambientLight intensity={isDark ? 0.75 : 0.95} />
      <directionalLight position={[5, 8, 6]} intensity={isDark ? 1.1 : 1.3} />
      <pointLight
        position={[-5, -3, -4]}
        intensity={0.45}
        color={isDark ? '#22d3ee' : '#6366f1'}
      />

      {activeView === 'bloch' && (
        <>
          {reds.map((r, i) => (
            <BlochSphere3D
              key={i}
              index={i}
              position={[i * spacing - totalWidth / 2, 0.35, 0]}
              reduced={r}
              showMixedAura={showMixedAura}
              isDark={isDark}
              selected={selected === i}
              trailResetKey={trailResetKey}
              collapseSignal={collapseSignal}
              onSelect={() => onSelect(i)}
            />
          ))}

          {/* 2-Qubit Concurrence Link */}
          {showEntangleLink && (
            <group>
              <Line
                points={[
                  [-spacing / 2 + 1.02, 0.35, 0],
                  [spacing / 2 - 1.02, 0.35, 0],
                ]}
                color={isDark ? '#c084fc' : '#6d28d9'}
                lineWidth={1.5 + conc! * 4}
                transparent
                opacity={0.35 + conc! * 0.65}
              />
              <SceneLabel position={[0, 0.65, 0]} className="pointer-events-none">
                <span className="px-2 py-0.5 rounded-full bg-violet-600/90 text-white font-mono text-[10px] font-bold whitespace-nowrap shadow">
                  C = {conc!.toFixed(2)}
                </span>
              </SceneLabel>
            </group>
          )}
        </>
      )}

      {activeView === 'towers' && (
        <ProbabilityTowers3D state={state} n={reds.length} position={[0, -0.8, 0]} isDark={isDark} />
      )}

      {activeView === 'circuit' && (
        <Circuit3D
          n={reds.length}
          steps={steps}
          cursor={cursor}
          replaying={replaying}
          isDark={isDark}
          position={[0, 0.1, 0]}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom={false}
        autoRotate={autoRotate && activeView === 'bloch'}
        autoRotateSpeed={1.2}
        onChange={() => invalidate()}
      />
    </>
  );
};

interface QuantumStage3DProps {
  state: C[];
  reds: ReducedQubitState[];
  conc: number | null;
  steps: Step[];
  cursor: number;
  replaying: boolean;
  stageView: StageView;
  noiseActive?: boolean;
  isDark: boolean;
  selected: number;
  autoRotate: boolean;
  animating: boolean;
  resetSignal: number;
  trailResetKey: number;
  collapseSignal: number;
  fullHeight?: boolean;
  onSelect: (i: number) => void;
}

const QuantumStage3D: React.FC<QuantumStage3DProps> = ({
  state,
  reds,
  conc,
  steps,
  cursor,
  replaying,
  stageView,
  noiseActive = false,
  isDark,
  selected,
  autoRotate,
  animating,
  resetSignal,
  trailResetKey,
  collapseSignal,
  fullHeight = false,
  onSelect,
}) => {
  const camZ = reds.length >= 3 ? 6.8 : reds.length === 2 ? 5.3 : 4.2;
  const activeView: StageView = replaying ? 'circuit' : stageView;
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(max-width: 768px)').matches ||
      window.matchMedia('(pointer: coarse)').matches);

  return (
    <div
      className={`relative w-full overflow-hidden ${
        fullHeight
          ? 'h-[calc(100vh-220px)] min-h-[340px] sm:min-h-[460px]'
          : 'h-[290px] sm:h-[380px] lg:h-[420px]'
      }`}
    >
      <Canvas
        dpr={isMobile ? [1, 1.25] : [1, 2]}
        frameloop={animating || replaying || autoRotate || collapseSignal > 0 ? 'always' : 'demand'}
        camera={{ position: [0, 1.35, camZ], fov: 42 }}
        style={{ touchAction: 'pan-y' }}
        gl={{ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' }}
      >
        <SceneRig
          state={state}
          reds={reds}
          conc={conc}
          steps={steps}
          cursor={cursor}
          replaying={replaying}
          stageView={stageView}
          noiseActive={noiseActive}
          isDark={isDark}
          selected={selected}
          autoRotate={autoRotate}
          resetSignal={resetSignal}
          trailResetKey={trailResetKey}
          collapseSignal={collapseSignal}
          onSelect={onSelect}
        />
      </Canvas>

      {/* Phase Color Legend when viewing 3D Probability Towers */}
      {activeView === 'towers' && (
        <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/85 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 backdrop-blur-sm text-[10px] font-mono">
          <span className="font-sans font-bold text-slate-700 dark:text-slate-200">
            Height = P(|ψ⟩) • Color = Phase ∠α (hover bar for exact values)
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'hsl(0,85%,56%)' }} />0°
            </span>
            <span className="inline-flex items-center gap-1">
              <i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'hsl(90,85%,56%)' }} />+90°
            </span>
            <span className="inline-flex items-center gap-1">
              <i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'hsl(180,85%,56%)' }} />180°
            </span>
            <span className="inline-flex items-center gap-1">
              <i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: 'hsl(270,85%,56%)' }} />−90°
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuantumStage3D;
