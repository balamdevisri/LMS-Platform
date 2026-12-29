import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BookOpen, IndianRupee, QrCode, Terminal, type LucideIcon } from 'lucide-react';

const CountUp: React.FC<{ to: number; prefix?: string }> = ({ to, prefix = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView || still) return;
    const run = animate(0, to, { duration: 1.2, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) });
    return () => run.stop();
  }, [inView, still, to]);
  return (
    <span ref={ref} className="tabular-nums">
      <span className="sr-only">{prefix}{to}</span>
      <span aria-hidden="true">{prefix}{still ? to : shown}</span>
    </span>
  );
};

interface HeroFactsProps {
  courseCount: number;
  lowestPrice: number | null;
  /** The practice lab needs an account, so the page may redirect to sign in. */
  onOpenLab: (e: React.MouseEvent, to: string) => void;
}

interface Fact {
  icon: LucideIcon;
  value: React.ReactNode;
  label: string;
  to: string;
  tint: string;
  onClick?: (e: React.MouseEvent) => void;
}

/** Facts from the live catalogue or the product itself; each one leads to the matching page. */
export const HeroFacts: React.FC<HeroFactsProps> = ({ courseCount, lowestPrice, onOpenLab }) => {
  const lab = '/dashboard/practice-lab';
  const facts: Fact[] = [
    {
      icon: BookOpen,
      value: courseCount > 0 ? <CountUp to={courseCount} /> : 'All courses',
      label: courseCount > 0 ? 'courses to choose from' : 'in one catalogue',
      to: '/courses',
      tint: 'from-indigo-500 to-blue-600',
    },
    {
      icon: IndianRupee,
      value: lowestPrice ? <CountUp to={lowestPrice} prefix="₹" /> : 'See prices',
      label: lowestPrice ? 'starting price' : 'lowest first',
      to: '/courses?sort=price-asc',
      tint: 'from-emerald-500 to-teal-600',
    },
    {
      icon: Terminal,
      value: 'No setup',
      label: 'labs run in your browser',
      to: lab,
      tint: 'from-sky-500 to-cyan-600',
      onClick: (e) => onOpenLab(e, lab),
    },
    {
      icon: QrCode,
      value: 'QR verified',
      label: 'certificates for recruiters',
      to: '/verify-certificate',
      tint: 'from-violet-500 to-fuchsia-600',
    },
  ];

  return (
    <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {facts.map(({ icon: Icon, value, label, to, tint, onClick }, i) => (
        <motion.li
          key={to}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 + i * 0.09, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            to={to}
            onClick={onClick}
            className="group relative flex h-full flex-col sm:flex-row sm:items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm transition duration-300 hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-lg motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br ${tint} text-white transition-transform duration-300 motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-lg sm:text-xl font-extrabold leading-tight text-slate-950 dark:text-white">{value}</span>
              <span className="block text-sm leading-snug text-slate-600 dark:text-slate-400">{label}</span>
            </span>
            <ArrowUpRight aria-hidden="true" className="absolute right-3 top-3 h-4 w-4 text-slate-400 transition duration-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
          </Link>
        </motion.li>
      ))}
    </ul>
  );
};
