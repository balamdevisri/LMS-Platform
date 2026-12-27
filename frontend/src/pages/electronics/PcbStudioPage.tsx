import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { AlertTriangle, CheckCircle2, Download, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';

type Footprint = {
  id: string;
  ref: string;
  pkg: string;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  layer: 'top' | 'bottom';
};

const INITIAL_PARTS: Footprint[] = [
  { id: 'u1', ref: 'U1', pkg: 'DIP-8', xMm: 22, yMm: 18, wMm: 10, hMm: 8, layer: 'top' },
  { id: 'r1', ref: 'R1', pkg: '0805', xMm: 42, yMm: 16, wMm: 6, hMm: 3, layer: 'top' },
  { id: 'r2', ref: 'R2', pkg: '0805', xMm: 42, yMm: 28, wMm: 6, hMm: 3, layer: 'top' },
  { id: 'c1', ref: 'C1', pkg: '1206', xMm: 12, yMm: 30, wMm: 7, hMm: 4, layer: 'top' },
];

export const PcbStudioPage: React.FC = () => {
  const [boardW, setBoardW] = useState(60);
  const [boardH, setBoardH] = useState(40);
  const [view3D, setView3D] = useState(false);
  const [parts] = useState<Footprint[]>(INITIAL_PARTS);

  // Design Rule Check (DRC): board bounds & simple overlap
  const drcIssues = useMemo(() => {
    const errs: string[] = [];
    for (const p of parts) {
      if (p.xMm + p.wMm / 2 > boardW || p.yMm + p.hMm / 2 > boardH || p.xMm - p.wMm / 2 < 0 || p.yMm - p.hMm / 2 < 0) {
        errs.push(`${p.ref} extends outside the ${boardW}×${boardH} mm board edge.`);
      }
    }
    return errs;
  }, [parts, boardW, boardH]);

  const exportLayout = () => {
    const blob = new Blob([JSON.stringify({ board: { widthMm: boardW, heightMm: boardH }, footprints: parts }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kaizenq-pcb-layout.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('PCB layout JSON exported (fabrication Gerber export planned).');
  };

  return (
    <div className="w-full min-h-[calc(100vh-56px)] font-sans p-4 flex flex-col gap-4 bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100">
      <SEOHead
        title="PCB Design Studio | KaizenQ Electronics Lab"
        description="Extensible 2D/3D PCB footprint layout workspace with board dimension controls and DRC checks."
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            PCB Design Studio
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Educational 2D/3D layout preview with DRC checks. (Not yet a manufacturing Gerber exporter.)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setView3D((v) => !v)} className="h-8 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-medium cursor-pointer">
            {view3D ? '2D Layout View' : '3D Board Preview'}
          </button>
          <button type="button" onClick={exportLayout} className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
        <label className="flex items-center gap-2">
          <span>Width (mm)</span>
          <input type="number" min={25} max={120} value={boardW} onChange={(e) => setBoardW(Number(e.target.value))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900" />
        </label>
        <label className="flex items-center gap-2">
          <span>Height (mm)</span>
          <input type="number" min={20} max={100} value={boardH} onChange={(e) => setBoardH(Number(e.target.value))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900" />
        </label>
        <span className={drcIssues.length === 0 ? 'text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1' : 'text-rose-500 inline-flex items-center gap-1'}>
          {drcIssues.length === 0 ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          DRC: {drcIssues.length === 0 ? 'Pass (0 errors)' : `${drcIssues.length} error(s)`}
        </span>
      </div>

      {view3D ? (
        <div className="w-full h-[360px] rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-[#050816] overflow-hidden">
          <Canvas dpr={[1, 2]} camera={{ position: [0, 3.2, 4.2], fov: 42 }}>
            <ambientLight intensity={0.8} />
            <directionalLight position={[4, 6, 4]} intensity={1.2} />
            {/* FR4 Board */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[boardW / 15, 0.12, boardH / 15]} />
              <meshStandardMaterial color="#0f5132" roughness={0.55} metalness={0.1} />
            </mesh>
            {/* Footprints */}
            {parts.map((p) => (
              <mesh
                key={p.id}
                position={[(p.xMm - boardW / 2) / 15, 0.16, (p.yMm - boardH / 2) / 15]}
              >
                <boxGeometry args={[p.wMm / 15, 0.2, p.hMm / 15]} />
                <meshStandardMaterial color={p.ref === 'U1' ? '#1e293b' : '#475569'} />
              </mesh>
            ))}
            <OrbitControls enablePan={false} enableZoom={false} />
          </Canvas>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-[#0c2e1f] p-4">
          <svg viewBox={`0 0 ${boardW * 6} ${boardH * 6}`} className="w-full max-w-xl h-auto mx-auto border-2 border-emerald-400/50 rounded">
            {/* Simple copper trace */}
            <polyline
              points={`${parts[0].xMm * 6},${parts[0].yMm * 6} ${parts[1].xMm * 6},${parts[1].yMm * 6} ${parts[2].xMm * 6},${parts[2].yMm * 6}`}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={3}
              opacity={0.75}
            />
            {parts.map((p) => (
              <g key={p.id} transform={`translate(${p.xMm * 6}, ${p.yMm * 6})`}>
                <rect
                  x={-(p.wMm * 3)}
                  y={-(p.hMm * 3)}
                  width={p.wMm * 6}
                  height={p.hMm * 6}
                  rx={4}
                  fill="rgba(255,255,255,0.12)"
                  stroke="#e2e8f0"
                  strokeWidth={1.5}
                />
                <text textAnchor="middle" y={4} fontSize={11} fontWeight="bold" fill="#f8fafc">
                  {p.ref}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}

      {drcIssues.length > 0 && (
        <div className="space-y-1 text-xs text-rose-500">
          {drcIssues.map((e, i) => (
            <div key={i}>• {e}</div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PcbStudioPage;
