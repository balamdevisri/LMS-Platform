import React from 'react';
import { motion } from 'framer-motion';

/** Fades content in the first time it scrolls into view. Motion settings are respected by MotionConfig. */
export const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({
  children,
  delay = 0,
  className,
}) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y: 22 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.2 }}
    transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

export const SectionHeading: React.FC<{
  title: string;
  /** Last words of the title, shown in the brand gradient. */
  accent?: string;
  text?: string;
  action?: React.ReactNode;
}> = ({ title, accent, text, action }) => (
  <Reveal className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div className="space-y-2">
      <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
        {title}{' '}
        {accent && (
          <span className="bg-linear-to-r from-indigo-600 to-sky-600 dark:from-indigo-300 dark:to-sky-300 bg-clip-text text-transparent">
            {accent}
          </span>
        )}
      </h2>
      {text && <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl">{text}</p>}
    </div>
    {action}
  </Reveal>
);
