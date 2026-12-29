import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { Award, BookOpen, Check, Play, QrCode, Sparkles, Terminal } from 'lucide-react';
import { SectionHeading } from './Reveal';

const STEP_SECONDS = 6;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
});

// White in both themes: hex colours skip the global dark-mode overrides.
const Panel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`w-full max-w-md rounded-2xl bg-[#ffffff] p-5 text-[#0f172a] shadow-2xl ${className}`}>{children}</div>
);

const LearnScene: React.FC = () => (
  <Panel>
    <p className="flex items-center gap-2 text-sm font-semibold text-[#4338ca]">
      <BookOpen className="h-4 w-4" /> Loops in Python
    </p>
    <p className="mt-2 text-base font-medium">A loop repeats a block of code.</p>
    <motion.p {...rise(0.5)} className="ml-auto mt-5 w-fit rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2 text-sm text-white">
      Why does range(3) stop at 2?
    </motion.p>
    <motion.p {...rise(1.3)} className="mt-3 flex w-fit max-w-[90%] gap-2 rounded-2xl rounded-bl-md bg-[#f1f5f9] px-4 py-2 text-sm">
      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#4f46e5]" />
      It counts from 0, so you get 0, 1 and 2: three numbers.
    </motion.p>
  </Panel>
);

const PracticeScene: React.FC = () => (
  <div className="w-full max-w-md overflow-hidden rounded-2xl bg-slate-950 font-mono text-sm text-slate-200 shadow-2xl ring-1 ring-white/15">
    <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-slate-400">
      main.py
      <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 font-sans text-xs font-semibold text-white">
        <Play className="h-3 w-3 fill-current" /> Run
      </span>
    </div>
    <div className="space-y-1.5 px-4 py-4">
      {['for i in range(3):', '    print("Step", i + 1)'].map((line, i) => (
        <motion.p
          key={line}
          className="overflow-hidden whitespace-pre"
          initial={{ clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ delay: 0.3 + i * 0.7, duration: 0.7, ease: 'linear' }}
        >
          {line}
        </motion.p>
      ))}
    </div>
    <div className="border-t border-white/10 px-4 py-3 text-emerald-300">
      {[1, 2, 3].map((n) => (
        <motion.p key={n} {...rise(1.8 + n * 0.25)}>Step {n}</motion.p>
      ))}
    </div>
  </div>
);

const ProveScene: React.FC = () => (
  <Panel className="border-4 border-double border-indigo-200 text-center">
    <Award className="mx-auto h-10 w-10 text-[#4f46e5]" />
    <p className="mt-2 font-heading text-lg font-bold">Certificate of completion</p>
    <p className="text-sm text-[#475569]">Your name, your course, your own certificate ID</p>
    <div className="mt-5 flex items-center justify-center gap-4">
      <span className="relative overflow-hidden rounded-lg border border-slate-200 p-1.5">
        <QrCode className="h-14 w-14" strokeWidth={1.5} />
        <motion.span
          className="absolute inset-x-0 h-0.5 bg-sky-500"
          initial={{ top: '5%' }}
          animate={{ top: ['5%', '92%', '5%'] }}
          transition={{ duration: 1.6, delay: 0.4 }}
        />
      </span>
      <motion.span {...rise(1.9)} className="inline-flex items-center gap-1.5 rounded-full bg-[#d1fae5] px-3 py-1.5 text-sm font-semibold text-[#065f46]">
        <Check className="h-4 w-4" /> Verified
      </motion.span>
    </div>
  </Panel>
);

const STEPS = [
  { icon: BookOpen, title: 'Learn the concept', text: 'Follow short, module-by-module lessons, and ask the AI tutor when you get stuck.', Scene: LearnScene },
  { icon: Terminal, title: 'Practice in your browser', text: 'Write and run code, SQL and Linux commands without installing anything.', Scene: PracticeScene },
  { icon: Award, title: 'Prove your skill', text: 'Finish the course to get a certificate that recruiters can verify online.', Scene: ProveScene },
];

export const HowItWorks: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const still = useReducedMotion();
  const [active, setActive] = useState(0);
  // Moves on by itself until the visitor picks a step.
  const [auto, setAuto] = useState(true);
  const playing = auto && inView && !still;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setActive((i) => (i + 1) % STEPS.length), STEP_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [playing, active]);

  const { Scene } = STEPS[active];

  return (
    <section className="space-y-8">
      <SectionHeading title="How KaizenQ" accent="works" text="Three steps, from a new idea to proof that you can use it." />
      <div ref={ref} className="grid lg:grid-cols-2 gap-6 lg:gap-10 items-stretch">
        <ol className="flex flex-col justify-center gap-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => {
            const on = i === active;
            return (
              <li key={title}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => { setAuto(false); setActive(i); }}
                  className={`relative flex w-full cursor-pointer gap-4 overflow-hidden rounded-2xl border p-5 text-left transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                    on
                      ? 'border-indigo-300 bg-white shadow-lg dark:border-indigo-700 dark:bg-slate-900'
                      : 'border-transparent hover:bg-white/70 dark:hover:bg-slate-900/60'
                  }`}
                >
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${on ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'}`}>
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="space-y-1">
                    <span className="block text-sm font-semibold text-indigo-700 dark:text-indigo-300">Step {i + 1}</span>
                    <span className="block font-heading text-lg font-bold text-slate-950 dark:text-white">{title}</span>
                    <span className="block text-base leading-relaxed text-slate-600 dark:text-slate-400">{text}</span>
                  </span>
                  {on && playing && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-1 origin-left bg-indigo-600 dark:bg-indigo-400"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: STEP_SECONDS, ease: 'linear' }}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <div
          aria-hidden="true"
          className="flex min-h-80 sm:min-h-96 items-center justify-center overflow-hidden rounded-3xl bg-linear-to-br from-indigo-700 via-blue-700 to-sky-600 p-5 sm:p-10"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              className="flex w-full justify-center"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3 }}
            >
              <Scene />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};
