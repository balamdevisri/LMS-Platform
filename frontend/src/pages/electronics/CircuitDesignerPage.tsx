import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Gauge,
  RotateCw,
  Trash2,
  Undo2,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';
import { COMPONENT_LIBRARY, getComponentSpec, getPinWorldPosition } from '@/electronics/library';
import { validateAndBuildNetlist } from '@/electronics/netlist';
import type { PlacedComponent, Wire, WireEndpoint } from '@/electronics/types';

export const SCHEMATIC_STORAGE_KEY = 'kq_electronics_schematic_v1';
const GRID = 20;
const snap = (v: number) => Math.round(v / GRID) * GRID;

export const STARTER_COMPONENTS: PlacedComponent[] = [
  { id: 'v1', type: 'V_DC', label: 'V1', x: 140, y: 200, rotation: 0, value: 10, unit: 'V' },
  { id: 'r1', type: 'R', label: 'R1', x: 280, y: 120, rotation: 0, value: 1000, unit: 'Ω' },
  { id: 'r2', type: 'R', label: 'R2', x: 380, y: 200, rotation: 90, value: 1000, unit: 'Ω' },
  { id: 'gnd1', type: 'GND', label: 'GND1', x: 260, y: 300, rotation: 0, value: 0, unit: 'V' },
];

export const STARTER_WIRES: Wire[] = [
  { id: 'w1', from: { componentId: 'v1', pinId: 'pos' }, to: { componentId: 'r1', pinId: '1' } },
  { id: 'w2', from: { componentId: 'r1', pinId: '2' }, to: { componentId: 'r2', pinId: '1' } },
  { id: 'w3', from: { componentId: 'r2', pinId: '2' }, to: { componentId: 'gnd1', pinId: 'gnd' } },
  { id: 'w4', from: { componentId: 'v1', pinId: 'neg' }, to: { componentId: 'gnd1', pinId: 'gnd' } },
];

export const CircuitDesignerPage: React.FC = () => {
  const [components, setComponents] = useState<PlacedComponent[]>(() => {
    try {
      const raw = localStorage.getItem(SCHEMATIC_STORAGE_KEY);
      if (raw) return JSON.parse(raw).components || STARTER_COMPONENTS;
    } catch {}
    return STARTER_COMPONENTS;
  });
  const [wires, setWires] = useState<Wire[]>(() => {
    try {
      const raw = localStorage.getItem(SCHEMATIC_STORAGE_KEY);
      if (raw) return JSON.parse(raw).wires || STARTER_WIRES;
    } catch {}
    return STARTER_WIRES;
  });
  const [selectedId, setSelectedId] = useState<string | null>('r1');
  const [wireStart, setWireStart] = useState<WireEndpoint | null>(null);
  const [history, setHistory] = useState<Array<{ components: PlacedComponent[]; wires: Wire[] }>>([]);
  const dragRef = useRef<{ id: string; ox: number; oy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SCHEMATIC_STORAGE_KEY, JSON.stringify({ components, wires }));
    } catch {}
  }, [components, wires]);

  const { netlist, issues } = useMemo(
    () => validateAndBuildNetlist(components, wires),
    [components, wires]
  );

  const selected = components.find((c) => c.id === selectedId) || null;
  const errorCount = issues.filter((i) => i.severity === 'error').length;

  const pushHistory = () => {
    setHistory((h) => [...h.slice(-19), { components, wires }]);
  };

  const addComponent = (type: string) => {
    const spec = getComponentSpec(type);
    if (!spec) return;
    pushHistory();
    const count = components.filter((c) => c.type === type).length + 1;
    const id = `${type.toLowerCase()}_${Date.now().toString(36)}`;
    const next: PlacedComponent = {
      id,
      type,
      label: `${spec.prefix}${count}`,
      x: snap(240 + ((components.length * 30) % 240)),
      y: snap(180 + ((components.length * 20) % 140)),
      rotation: 0,
      value: spec.defaultValue,
      unit: spec.unit,
    };
    setComponents((prev) => [...prev, next]);
    setSelectedId(id);
  };

  const handlePinClick = (componentId: string, pinId: string) => {
    if (!wireStart) {
      setWireStart({ componentId, pinId });
      return;
    }
    if (wireStart.componentId === componentId && wireStart.pinId === pinId) {
      setWireStart(null);
      return;
    }
    pushHistory();
    setWires((prev) => [
      ...prev,
      { id: `w_${Date.now().toString(36)}`, from: wireStart, to: { componentId, pinId } },
    ]);
    setWireStart(null);
  };

  const rotateSelected = () => {
    if (!selectedId) return;
    pushHistory();
    setComponents((prev) =>
      prev.map((c) =>
        c.id === selectedId
          ? { ...c, rotation: ((c.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
          : c
      )
    );
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    pushHistory();
    setComponents((prev) => prev.filter((c) => c.id !== selectedId));
    setWires((prev) =>
      prev.filter((w) => w.from.componentId !== selectedId && w.to.componentId !== selectedId)
    );
    setSelectedId(null);
  };

  const undo = () => {
    if (!history.length) return;
    const last = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setComponents(last.components);
    setWires(last.wires);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ components, wires, netlist }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kaizenq-schematic.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Schematic JSON exported.');
  };

  const getPinCoords = (ep: WireEndpoint) => {
    const comp = components.find((c) => c.id === ep.componentId);
    const spec = comp ? getComponentSpec(comp.type) : undefined;
    const pin = spec?.pins.find((p) => p.id === ep.pinId);
    if (!comp || !pin) return { x: 0, y: 0 };
    return getPinWorldPosition(comp, pin.dx, pin.dy);
  };

  return (
    <div className="w-full px-3 sm:px-6 lg:px-8 py-4 space-y-4">
      <SEOHead
        title="2D Schematic Circuit Designer | KaizenQ Electronics Lab"
        description="Interactive snap-to-grid schematic editor with live netlist generation and connectivity validation."
      />

      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500 dark:text-cyan-400" />
            Schematic Circuit Designer
          </h1>
          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Click pins to wire • Drag components to move (20px grid snap)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={undo} disabled={!history.length} className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs">
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button type="button" onClick={rotateSelected} disabled={!selected} className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs">
            <RotateCw className="w-3.5 h-3.5" /> Rotate
          </button>
          <button type="button" onClick={deleteSelected} disabled={!selected} className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs text-rose-500">
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
          <button type="button" onClick={exportJson} className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          <Link to="/quantum-lab/electronics/simulator" className="ql-btn ql-btn-primary ql-focus px-3 py-1.5 text-xs">
            <Gauge className="w-3.5 h-3.5" /> Simulate →
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_270px] gap-4 items-start">
        {/* Left Component Palette */}
        <aside className="space-y-2 lg:pr-3 lg:border-r border-slate-200/60 dark:border-slate-800/70">
          <div className="text-[11px] font-heading font-bold uppercase tracking-wider text-slate-500">
            Add Component
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5 max-h-[420px] overflow-y-auto pr-1">
            {COMPONENT_LIBRARY.slice(0, 12).map((spec) => (
              <button
                key={spec.type}
                type="button"
                onClick={() => addComponent(spec.type)}
                className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-[11px] justify-between"
              >
                <span className="truncate">{spec.name}</span>
                <span className="font-mono text-[10px] text-indigo-600 dark:text-cyan-400">
                  {spec.prefix}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Center 2D Grid SVG Canvas */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-[#070b1a]">
          <svg
            ref={svgRef}
            viewBox="0 0 680 420"
            className="w-full min-w-[520px] h-[420px] select-none"
            onPointerMove={(e) => {
              if (!dragRef.current || !svgRef.current) return;
              const rect = svgRef.current.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 680;
              const y = ((e.clientY - rect.top) / rect.height) * 420;
              const { id, ox, oy } = dragRef.current;
              setComponents((prev) =>
                prev.map((c) => (c.id === id ? { ...c, x: snap(x - ox), y: snap(y - oy) } : c))
              );
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
          >
            <defs>
              <pattern id="elGrid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
                <circle cx={1} cy={1} r={0.9} fill="rgba(148,163,184,0.35)" />
              </pattern>
            </defs>
            <rect width="680" height="420" fill="url(#elGrid)" />

            {/* Wires (orthogonal routing) */}
            {wires.map((w) => {
              const p1 = getPinCoords(w.from);
              const p2 = getPinCoords(w.to);
              const d = `M ${p1.x} ${p1.y} L ${p2.x} ${p1.y} L ${p2.x} ${p2.y}`;
              return (
                <path
                  key={w.id}
                  d={d}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  className="cursor-pointer hover:stroke-rose-500"
                  onClick={() => {
                    pushHistory();
                    setWires((prev) => prev.filter((x) => x.id !== w.id));
                  }}
                >
                  <title>Click wire to delete</title>
                </path>
              );
            })}

            {/* Components */}
            {components.map((comp) => {
              const spec = getComponentSpec(comp.type);
              const isSel = selectedId === comp.id;
              return (
                <g
                  key={comp.id}
                  onPointerDown={(e) => {
                    if (!svgRef.current) return;
                    const rect = svgRef.current.getBoundingClientRect();
                    const px = ((e.clientX - rect.left) / rect.width) * 680;
                    const py = ((e.clientY - rect.top) / rect.height) * 420;
                    setSelectedId(comp.id);
                    dragRef.current = { id: comp.id, ox: px - comp.x, oy: py - comp.y };
                  }}
                  className="cursor-move"
                >
                  <g transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation})`}>
                    <rect
                      x={-28}
                      y={-18}
                      width={56}
                      height={36}
                      rx={8}
                      fill={isSel ? 'rgba(99,102,241,0.18)' : 'rgba(15,23,42,0.08)'}
                      stroke={isSel ? '#22d3ee' : '#64748b'}
                      strokeWidth={isSel ? 2.2 : 1.5}
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight="bold"
                      fill="currentColor"
                    >
                      {comp.label}
                    </text>
                  </g>

                  {/* Pins */}
                  {spec?.pins.map((pin) => {
                    const pos = getPinWorldPosition(comp, pin.dx, pin.dy);
                    const isWiring =
                      wireStart?.componentId === comp.id && wireStart?.pinId === pin.id;
                    return (
                      <g key={pin.id}>
                        <line
                          x1={comp.x + (pos.x - comp.x) * 0.5}
                          y1={comp.y + (pos.y - comp.y) * 0.5}
                          x2={pos.x}
                          y2={pos.y}
                          stroke="#64748b"
                          strokeWidth={1.8}
                        />
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={isWiring ? 7 : 5}
                          fill={isWiring ? '#f59e0b' : '#22d3ee'}
                          stroke="#0f172a"
                          strokeWidth={1.2}
                          className="cursor-crosshair"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            handlePinClick(comp.id, pin.id);
                          }}
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Properties & Live Validation */}
        <aside className="space-y-4 lg:pl-3 lg:border-l border-slate-200/60 dark:border-slate-800/70">
          <div className="space-y-2">
            <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
              Properties
            </h2>
            {selected ? (
              <div className="space-y-2 text-xs">
                <label className="block space-y-1">
                  <span className="text-slate-500">Label</span>
                  <input
                    value={selected.label}
                    onChange={(e) =>
                      setComponents((prev) =>
                        prev.map((c) => (c.id === selected.id ? { ...c, label: e.target.value } : c))
                      )
                    }
                    className="ql-focus w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-slate-500">Value ({selected.unit})</span>
                  <input
                    type="number"
                    value={selected.value}
                    onChange={(e) =>
                      setComponents((prev) =>
                        prev.map((c) =>
                          c.id === selected.id ? { ...c, value: Number(e.target.value) } : c
                        )
                      )
                    }
                    className="ql-focus w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 font-mono"
                  />
                </label>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Select a component to edit properties.</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/70 space-y-2">
            <div className="flex items-center justify-between text-xs font-heading font-bold uppercase tracking-wider text-slate-500">
              <span>Validation</span>
              {errorCount === 0 ? (
                <span className="text-emerald-500 inline-flex items-center gap-1 normal-case font-mono text-[10px]">
                  <CheckCircle2 className="w-3 h-3" /> Valid
                </span>
              ) : (
                <span className="text-rose-500 inline-flex items-center gap-1 normal-case font-mono text-[10px]">
                  <AlertTriangle className="w-3 h-3" /> {errorCount} error(s)
                </span>
              )}
            </div>
            <div className="space-y-1 text-[11px] max-h-40 overflow-y-auto">
              {issues.length === 0 ? (
                <p className="text-emerald-600 dark:text-emerald-400">
                  Netlist ready: {netlist.nodes.length} nodes, {netlist.elements.length} elements.
                </p>
              ) : (
                issues.map((iss, idx) => (
                  <div
                    key={idx}
                    className={
                      iss.severity === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    • {iss.message}
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default CircuitDesignerPage;
