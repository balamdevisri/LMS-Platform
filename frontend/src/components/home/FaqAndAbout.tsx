import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, MessageCircle, Plus } from 'lucide-react';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { openTutor } from '@/components/tutor/openTutor';
import { Reveal, SectionHeading } from './Reveal';

const FAQS = [
  {
    q: 'Do I need any experience to start?',
    a: 'No. Many courses are marked Beginner and start from the basics. Each course card shows its level, so you can pick one that suits you.',
  },
  {
    q: 'Do I have to install any software?',
    a: 'Not for the built-in labs. The code editor, SQL and Linux practice run in your browser.',
  },
  {
    q: 'When do I get my certificate?',
    a: 'It unlocks when you complete 100% of the course. It carries a unique ID that anyone can check on our verification page.',
  },
  {
    q: 'Can I get a refund?',
    a: 'You can request a refund within 7 days of purchase. Some conditions apply, for example if you have already finished most of the course.',
    link: { to: '/refunds', label: 'Read the refund policy' },
  },
];

export const Faq: React.FC = () => {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="grid lg:grid-cols-[1fr_1.7fr] items-start gap-8 lg:gap-12">
      <div className="space-y-5 lg:sticky lg:top-28">
        <SectionHeading title="Common" accent="questions" text="Something else on your mind? The AI tutor can help." />
        <button type="button" onClick={() => openTutor()} className={buttonClasses('secondary', 'md')}>
          <MessageCircle className="h-4 w-4" /> Ask the AI tutor
        </button>
      </div>
      <div className="space-y-3">
        {FAQS.map(({ q, a, link }, i) => {
          const on = open === i;
          return (
            <Reveal key={q} delay={i * 0.06}>
              <div className={`rounded-2xl border bg-white transition duration-300 dark:bg-slate-900 ${on ? 'border-indigo-300 shadow-md dark:border-indigo-700' : 'border-slate-200 hover:border-indigo-200 dark:border-slate-800 dark:hover:border-slate-700'}`}>
                <h3>
                  <button
                    type="button"
                    id={`faq-q-${i}`}
                    aria-expanded={on}
                    aria-controls={`faq-a-${i}`}
                    onClick={() => setOpen(on ? null : i)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left font-heading text-base sm:text-lg font-semibold text-slate-950 dark:text-white focus-visible:outline-2 focus-visible:outline-indigo-500"
                  >
                    {q}
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition duration-300 ${on ? 'rotate-45 bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'}`}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </button>
                </h3>
                <div
                  id={`faq-a-${i}`}
                  role="region"
                  aria-labelledby={`faq-q-${i}`}
                  inert={!on}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ${on ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 text-base leading-relaxed text-slate-600 dark:text-slate-400">
                      {a}{' '}
                      {link && (
                        <Link to={link.to} className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300">{link.label}</Link>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
};

export const About: React.FC = () => (
  <Reveal>
    <section className="relative flex flex-col sm:flex-row items-center gap-6 sm:gap-10 overflow-hidden rounded-3xl bg-linear-to-br from-slate-950 via-indigo-950 to-blue-900 p-7 sm:p-10 text-center sm:text-left ring-1 ring-white/10">
      <img
        src="/brand/kaizenq-logo.webp"
        alt=""
        width="144"
        height="144"
        loading="lazy"
        decoding="async"
        className="kq-float-3d h-28 w-28 sm:h-36 sm:w-36 shrink-0 object-contain"
      />
      <div className="flex-1 space-y-3">
        <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight !text-white">
          About KaizenQ &amp; Shaivika IT Technologies
        </h2>
        <p className="max-w-2xl text-base sm:text-lg leading-relaxed !text-indigo-100">
          Built to make technical education practical and verifiable, with structured courses, browser
          labs and real project mentorship on one platform.
        </p>
        <a
          href="https://www.shaivikaittechnologies.in"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#ffffff] px-5 py-2.5 text-base font-semibold !text-[#3730a3] transition-colors hover:bg-[#e0e7ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Visit company site <ArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    </section>
  </Reveal>
);
