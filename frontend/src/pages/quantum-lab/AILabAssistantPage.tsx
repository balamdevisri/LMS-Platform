import React, { useEffect, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { askAiTutor, warmUpAiTutor } from '@/services/aiTutorService';
import { validateAndBuildNetlist } from '@/electronics/netlist';
import { SCHEMATIC_STORAGE_KEY } from '@/pages/electronics/CircuitDesignerPage';
import type { PlacedComponent, Wire } from '@/electronics/types';
import { ACTIVE_CIRCUIT_KEY } from '@/quantum/circuitModel';
import { formatDirac, replaySteps } from '@/quantum/engine';
import { sanitizeCircuit } from '@/quantum/share';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS = [
  'Explain how H followed by CNOT creates a Bell state.',
  'Explain what my open circuit does, gate by gate.',
  'How does phase interference work in H → Z → H?',
  'Check my current Electronics schematic for validation issues.',
  'Explain the −3 dB cutoff frequency of an RC low-pass filter.',
];

export const AILabAssistantPage: React.FC = () => {
  const [domain, setDomain] = useState<'quantum' | 'electronics'>('quantum');
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slowNotice, setSlowNotice] = useState(false);

  useEffect(() => {
    warmUpAiTutor();
  }, []);

  const buildLabContext = (): string => {
    if (domain === 'electronics') {
      try {
        const raw = localStorage.getItem(SCHEMATIC_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { components?: PlacedComponent[]; wires?: Wire[] };
          if (Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
            const { netlist, issues } = validateAndBuildNetlist(parsed.components, parsed.wires);
            return `Active Electronics Netlist (${netlist.nodes.length} nodes, ${netlist.elements.length} elements): ${JSON.stringify(netlist.elements)}. Validation issues: ${issues.map((i) => i.message).join('; ') || 'None'}.`;
          }
        }
      } catch {}
    }
    if (domain === 'quantum') {
      try {
        const saved = JSON.parse(localStorage.getItem(ACTIVE_CIRCUIT_KEY) || 'null') as { bits?: unknown; steps?: unknown } | null;
        const circuit = saved && sanitizeCircuit(saved.bits, saved.steps);
        if (circuit && circuit.steps.length) {
          return `The student's open quantum circuit has ${circuit.bits.length} qubits starting in |${circuit.bits.join('')}>. Gates in order: ${circuit.steps.map((s) => s.label).join(', ')}. Simulated final state: ${formatDirac(replaySteps(circuit.bits, circuit.steps), circuit.bits.length)}.`;
        }
      } catch {}
    }
    return `KaizenQ ${domain === 'quantum' ? 'Quantum Technology Lab (1–5 qubit state-vector & density matrix)' : 'Electronics Engineering Lab (MNA DC/AC/Transient)'}. Note: Always ground explanations in exact math and flag unverified circuit designs.`;
  };

  const send = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;
    setError(null);
    setSlowNotice(false);
    setInput('');
    setTurns((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await askAiTutor(
        {
          question: q,
          course_slug: domain === 'quantum' ? 'quantum-lab' : 'electronics-lab',
          lesson_title: domain === 'quantum' ? 'Quantum Technology Studio' : 'Electronics Engineering Studio',
          lesson_content: buildLabContext(),
          history: turns.slice(-6),
          use_rag: false,
        },
        () => setSlowNotice(true)
      );
      setTurns((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unknown';
      if (code === 'sign-in-required') {
        setError('Please sign in to your KaizenQ account to use the AI Lab Assistant.');
      } else if (code === 'daily-quota' || code === 'rate-limit') {
        setError('AI Lab Assistant rate limit reached. Please try again in a moment.');
      } else {
        setError('The assistant did not answer. Check your connection and try again.');
      }
    } finally {
      setLoading(false);
      setSlowNotice(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5 max-w-4xl">
      <SEOHead
        title="AI Lab Assistant | KaizenQ"
        description="Context-aware Quantum & Electronics lab assistant powered by the secure KaizenQ Gemini backend."
      />

      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <Bot className="w-6 h-6 text-indigo-600 dark:text-cyan-400" />
            AI Lab Assistant
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Ask about quantum or electronics. It can see the circuit or schematic you have open in the lab.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 text-xs">
          {(['quantum', 'electronics'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={`ql-focus px-3 py-1 rounded-lg capitalize font-semibold cursor-pointer ${
                domain === d ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </header>

      {/* Starter Prompts */}
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => send(p)}
            disabled={loading}
            className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-[11px] text-left"
          >
            <Sparkles className="w-3 h-3 text-indigo-500 dark:text-cyan-400 shrink-0" />
            <span>{p}</span>
          </button>
        ))}
      </div>

      {/* Chat Transcript */}
      <div className="space-y-3 min-h-[240px] max-h-[50vh] overflow-y-auto py-2">
        {turns.length === 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            Ask a question about quantum gates, entanglement, RC/RLC circuits, or your active schematic.
          </p>
        )}
        {turns.map((t, i) => (
          <div
            key={i}
            className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
              t.role === 'user'
                ? 'ml-auto max-w-[85%] bg-indigo-600 dark:bg-cyan-600 text-white'
                : 'mr-auto max-w-[90%] border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/50 text-slate-800 dark:text-slate-100'
            }`}
          >
            {t.text}
          </div>
        ))}
        {loading && (
          <div className="text-xs font-mono text-indigo-600 dark:text-cyan-400">
            {slowNotice ? 'The assistant is starting up. This can take about 30 seconds…' : 'Thinking…'}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask about ${domain} physics, gates, or troubleshooting…`}
          className="ql-focus flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-xs sm:text-sm"
        />
        <button type="submit" disabled={loading || !input.trim()} className="ql-btn ql-btn-primary ql-focus px-4 py-2.5 text-xs">
          <Send className="w-4 h-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};

export default AILabAssistantPage;
