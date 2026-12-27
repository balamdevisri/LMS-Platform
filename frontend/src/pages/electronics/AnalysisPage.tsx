import React, { useMemo, useState } from 'react';
import { Activity, Download } from 'lucide-react';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';
import { simulateACResponse, simulateRCTransient } from '@/electronics/mnaSolver';

export const AnalysisPage: React.FC = () => {
  const [vin, setVin] = useState(5);
  const [rOhms, setROhms] = useState(1000);
  const [cMicroF, setCMicroF] = useState(10);
  const [lMilliH, setLMilliH] = useState(0);

  const transient = useMemo(
    () => simulateRCTransient(vin, rOhms, cMicroF, Math.max(10, rOhms * cMicroF * 1e-3 * 5), 100),
    [vin, rOhms, cMicroF]
  );

  const ac = useMemo(
    () => simulateACResponse(rOhms, cMicroF, lMilliH, 1, 100000, 80),
    [rOhms, cMicroF, lMilliH]
  );

  const maxT = transient.points[transient.points.length - 1]?.tMs || 1;
  const rcPath = transient.points
    .map((p, i) => {
      const x = 40 + (p.tMs / maxT) * 520;
      const y = 170 - (p.vCap / Math.max(0.1, vin)) * 130;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const bodePath = ac.points
    .map((p, i) => {
      const x = 40 + (i / (ac.points.length - 1)) * 520;
      const clampedDb = Math.max(-40, Math.min(20, p.gainDb));
      const y = 40 + ((20 - clampedDb) / 60) * 130;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const exportCsv = () => {
    const rows = ['t_ms,v_source,v_cap,current_ma', ...transient.points.map((p) => `${p.tMs.toFixed(3)},${p.vSource.toFixed(3)},${p.vCap.toFixed(4)},${p.currentMa.toFixed(4)}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kaizenq-rc-transient.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Waveform CSV exported.');
  };

  return (
    <div className="w-full min-h-[calc(100vh-56px)] font-sans p-4 flex flex-col gap-4 bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100">
      <SEOHead
        title="Oscilloscope & Bode Analysis | KaizenQ Electronics Lab"
        description="Real Backward-Euler RC transient oscilloscope and exact complex-impedance AC Bode analysis."
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            Oscilloscope &amp; Frequency Analysis
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Computed numerically via Backward-Euler integration &amp; complex impedance H(jω).
          </p>
        </div>
        <button type="button" onClick={exportCsv} className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* Parameter Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
        <label className="space-y-1">
          <div className="flex justify-between"><span>Vin</span><span>{vin} V</span></div>
          <input type="range" min={1} max={24} value={vin} onChange={(e) => setVin(+e.target.value)} className="w-full accent-indigo-600 dark:accent-cyan-400" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between"><span>R</span><span>{rOhms} Ω</span></div>
          <input type="range" min={100} max={10000} step={100} value={rOhms} onChange={(e) => setROhms(+e.target.value)} className="w-full accent-indigo-600 dark:accent-cyan-400" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between"><span>C</span><span>{cMicroF} µF</span></div>
          <input type="range" min={1} max={100} value={cMicroF} onChange={(e) => setCMicroF(+e.target.value)} className="w-full accent-indigo-600 dark:accent-cyan-400" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between"><span>L (RLC)</span><span>{lMilliH} mH</span></div>
          <input type="range" min={0} max={100} value={lMilliH} onChange={(e) => setLMilliH(+e.target.value)} className="w-full accent-indigo-600 dark:accent-cyan-400" />
        </label>
      </div>

      {/* Transient Oscilloscope */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between text-xs">
          <h2 className="font-heading font-bold uppercase tracking-wider text-slate-500">
            Transient Step Response (V_C vs. Time)
          </h2>
          <span className="font-mono text-indigo-600 dark:text-cyan-400">
            τ = RC = {transient.tauMs.toFixed(2)} ms
          </span>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-[#070b1a] p-2">
          <svg viewBox="0 0 580 200" className="w-full min-w-[420px] h-[200px]">
            <line x1="40" y1="40" x2="560" y2="40" stroke="rgba(148,163,184,0.25)" strokeDasharray="4 4" />
            <line x1="40" y1="170" x2="560" y2="170" stroke="rgba(148,163,184,0.45)" />
            <line x1="40" y1="30" x2="40" y2="175" stroke="rgba(148,163,184,0.45)" />
            <path d={rcPath} fill="none" stroke="#22d3ee" strokeWidth={2.5} />
            <text x="10" y="44" fontSize="10" fill="#94a3b8">{vin}V</text>
            <text x="14" y="173" fontSize="10" fill="#94a3b8">0V</text>
            <text x="515" y="188" fontSize="10" fill="#94a3b8">{maxT.toFixed(1)} ms</text>
          </svg>
        </div>
      </section>

      {/* AC Bode Plot */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between text-xs">
          <h2 className="font-heading font-bold uppercase tracking-wider text-slate-500">
            AC Frequency Response (Bode Magnitude, dB)
          </h2>
          <span className="font-mono text-amber-600 dark:text-amber-300">
            f_c = 1/(2πRC) = {ac.cutoffHz.toFixed(2)} Hz
          </span>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-[#070b1a] p-2">
          <svg viewBox="0 0 580 200" className="w-full min-w-[420px] h-[200px]">
            <line x1="40" y1="83" x2="560" y2="83" stroke="rgba(245,158,11,0.3)" strokeDasharray="4 4" />
            <line x1="40" y1="170" x2="560" y2="170" stroke="rgba(148,163,184,0.45)" />
            <line x1="40" y1="30" x2="40" y2="175" stroke="rgba(148,163,184,0.45)" />
            <path d={bodePath} fill="none" stroke="#f59e0b" strokeWidth={2.5} />
            <text x="6" y="44" fontSize="10" fill="#94a3b8">+20</text>
            <text x="10" y="86" fontSize="10" fill="#94a3b8">0 dB</text>
            <text x="6" y="173" fontSize="10" fill="#94a3b8">−40</text>
            <text x="40" y="188" fontSize="10" fill="#94a3b8">1 Hz</text>
            <text x="515" y="188" fontSize="10" fill="#94a3b8">100 kHz</text>
          </svg>
        </div>
      </section>
    </div>
  );
};

export default AnalysisPage;
