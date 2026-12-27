import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronUp,
  Download,
  Gauge,
  RotateCw,
  Trash2,
  Undo2,
  X,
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [outputOpen, setOutputOpen] = useState(false);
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
    <div className="w-full min-h-[calc(100vh-56px)] font-sans p-2 sm:p-4 flex flex-col gap-4 bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100">
      <SEOHead
        title="2D Schematic Circuit Designer | KaizenQ Electronics Lab"
        description="Interactive snap-to-grid schematic editor with live netlist generation and connectivity validation."
      />

      {/* Compact Canvas Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-600 dark:text-slate-400">
          Circuit Designer · Click pins to wire · Drag to snap (20px grid)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={undo} disabled={!history.length} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button type="button" onClick={rotateSelected} disabled={!selected} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer">
            <RotateCw className="w-3.5 h-3.5" /> Rotate
          </button>
          <button type="button" onClick={deleteSelected} disabled={!selected} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
          <button type="button" onClick={exportJson} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export
          </button>
          <Link to="/quantum-lab/electronics/simulator" className="h-8 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-medium inline-flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5" /> Simulate
          </Link>
        </div>
      </div>

      <div
        className={`flex-1 grid grid-cols-1 gap-4 items-start ${
          selected
            ? 'lg:grid-cols-[200px_minmax(0,1fr)_272px]'
            : 'lg:grid-cols-[200px_minmax(0,1fr)]'
        }`}
      >
        {/* Left Component Palette */}
        <aside className="space-y-2 lg:pr-4 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Components
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 max-h-[480px] overflow-y-auto pr-1">
            {COMPONENT_LIBRARY.slice(0, 12).map((spec) => (
              <button
                key={spec.type}
                type="button"
                onClick={() => addComponent(spec.type)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 text-xs font-medium flex items-center justify-between cursor-pointer"
              >
                <span className="truncate">{spec.name}</span>
                <span className="text-[11px] text-cyan-600 dark:text-cyan-400">
                  {spec.prefix}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Center 2D Grid SVG Canvas */}
        <div
          className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070b1a]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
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
            <rect
              width="680"
              height="420"
              fill="url(#elGrid)"
              onClick={() => setSelectedId(null)}
            />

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

        {/* Right Properties Panel — opens only when a component is selected */}
        {selected && (
          <aside className="space-y-4 lg:pl-4 lg:border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Properties · {selected.label}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close properties panel"
                className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:border-cyan-500"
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
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:border-cyan-500"
                />
              </label>
            </div>
          </aside>
        )}
      </div>

      {/* Collapsible Output & Netlist Validation Panel */}
      <section aria-label="Output and Validation" className="border-t border-slate-200 dark:border-slate-800 pt-2">
        <div className="flex items-center justify-between gap-2 min-h-[40px]">
          <button
            type="button"
            onClick={() => setOutputOpen((v) => !v)}
            aria-expanded={outputOpen}
            className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer"
          >
            <ChevronUp className={`w-4 h-4 transition-transform ${outputOpen ? 'rotate-180' : ''}`} />
            <span>Output & Validation</span>
            <span className="text-xs text-slate-500">
              {netlist.nodes.length} nodes · {netlist.elements.length} elements
            </span>
          </button>
          {errorCount === 0 ? (
            <span className="text-cyan-600 dark:text-cyan-400 inline-flex items-center gap-1 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
            </span>
          ) : (
            <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 text-xs font-medium">
              <AlertTriangle className="w-3.5 h-3.5" /> {errorCount} error(s)
            </span>
          )}
        </div>

        {outputOpen && (
          <div className="pt-2 space-y-1 text-xs max-h-40 overflow-y-auto">
            {issues.length === 0 ? (
              <p className="text-cyan-600 dark:text-cyan-400">
                Netlist ready: {netlist.nodes.length} nodes, {netlist.elements.length} elements.
              </p>
            ) : (
              issues.map((iss, idx) => (
                <div key={idx} className="text-slate-600 dark:text-slate-300">
                  • [{iss.severity}] {iss.message}
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
};

export default CircuitDesignerPage;
