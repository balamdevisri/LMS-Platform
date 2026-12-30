import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, BadgeCheck, Sparkles } from 'lucide-react';
import { FooterWordmark } from './FooterWordmark';

const COLUMNS: { heading: string; links: { label: string; to: string }[] }[] = [
  {
    heading: 'Explore',
    links: [
      { label: 'Courses', to: '/courses' },
      { label: 'AI Interviewer', to: '/ai-interviewer' },
      { label: 'Quantum Lab', to: '/quantum-lab' },
      { label: 'Internships', to: '/careers' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
      { label: 'Verify Certificate', to: '/verify-certificate' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy', to: '/privacy' },
      { label: 'Terms', to: '/terms' },
      { label: 'Refunds', to: '/refunds' },
    ],
  },
];

export const SiteFooter: React.FC = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden bg-[#04070f] text-slate-300">
      {/* Soft blue light rising from the bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 45% at 50% 108%, rgba(37,99,235,0.32), transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
      />

      <div className="relative mx-auto w-full max-w-7xl px-6 pt-14 sm:px-10">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr]">
          {/* Brand + CTA */}
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/" className="group/logo relative inline-flex items-center gap-3.5" aria-label="KaizenQ home">
                <span className="kq-logo-orb relative flex h-14 w-14 shrink-0 items-center justify-center">
                  <span aria-hidden="true" className="kq-logo-orbit pointer-events-none absolute -inset-2.5 rounded-full border border-dashed border-cyan-300/35">
                    <span className="absolute -top-[3px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.95)]" />
                  </span>
                  <span aria-hidden="true" className="kq-logo-ring absolute inset-0 rounded-[18px]" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-[3px] rounded-[15px] bg-[#070d1f]/90 backdrop-blur"
                  />
                  <img
                    src="/brand/kaizenq-logo.webp"
                    alt=""
                    width="44"
                    height="44"
                    loading="lazy"
                    decoding="async"
                    className="relative h-11 w-11 object-contain drop-shadow-[0_0_10px_rgba(34,211,238,0.65)] transition-transform duration-500 group-hover/logo:scale-110 group-hover/logo:-rotate-3"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px]"
                  >
                    <span className="kq-logo-shine absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                  </span>
                </span>
                <span className="flex flex-col justify-center">
                  <span className="kq-logo-text text-[26px] font-black leading-none tracking-tight">
                    KaizenQ
                  </span>
                  <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.28em] text-cyan-200/70">
                    Learn &bull; Build &bull; Evolve
                  </span>
                </span>
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-200">
                <Sparkles className="h-3.5 w-3.5" />
                AI-integrated engineering LMS
              </span>
            </div>

            <h2 className="mt-9 max-w-xl text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl">
              Learn. Build.
              <br />
              <Link
                to="/courses"
                className="bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 bg-clip-text text-transparent underline decoration-cyan-400/40 decoration-2 underline-offset-8 transition hover:decoration-cyan-300"
              >
                Evolve with KaizenQ
                <ArrowUpRight className="ml-1 inline h-8 w-8 align-baseline text-cyan-300" />
              </Link>
            </h2>

            <p className="mt-5 max-w-md text-sm leading-6 text-slate-400">
              Structured engineering courses, mentored internships, an AI tutor and verifiable
              certificates — one platform from first lesson to first job.
            </p>

            <p aria-hidden="true" className="mt-6 font-mono text-[13px] text-slate-500">
              <span className="text-cyan-300">kaizenq@shaivika</span>
              <span className="text-slate-400">:~$</span> npm run{' '}
              <span className="text-sky-300">future</span>
              <span className="kq-caret ml-1 inline-block h-3.5 w-[7px] translate-y-[3px] bg-cyan-300" />
            </p>

            <Link
              to="/verify-certificate"
              className="mt-7 inline-flex items-center gap-2 rounded-full border border-slate-600/60 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-cyan-400/50 hover:text-cyan-200"
            >
              <BadgeCheck className="h-4 w-4 text-cyan-300" />
              Verify a certificate
            </Link>
          </div>

          {/* Link columns */}
          <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.heading}>
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {col.heading}
                </h3>
                <ul className="mt-5 space-y-3.5">
                  {col.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="text-[15px] font-medium text-slate-200 transition-colors duration-200 hover:text-cyan-300"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

      </div>

      <FooterWordmark />

      {/* Legal bar — complete bottom */}
      <div className="relative border-t border-slate-400/15 bg-[#03060d]/80">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-3 px-6 py-5 text-[13px] text-slate-400 sm:flex-row sm:items-center sm:px-10">
          <span>
            &copy; {year} <span className="font-bold text-slate-100">KaizenQ LMS</span> &bull;
            Powered by{' '}
            <a
              href="https://www.shaivikaittechnologies.in"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-200 transition-colors hover:text-cyan-300"
            >
              Shaivika IT Technologies
            </a>
          </span>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-200 transition-colors hover:text-cyan-300"
          >
            Back to top
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>

      <style>{`
        @keyframes kq-footer-shine {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .kq-logo-text {
          background-image: linear-gradient(100deg, #f0f9ff 0%, #67e8f9 30%, #60a5fa 55%, #38bdf8 80%, #f0f9ff 100%);
          background-size: 220% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: kq-footer-shine 7s ease-in-out infinite;
          filter: drop-shadow(0 0 14px rgba(56,189,248,0.35));
        }
        .kq-logo-ring {
          background: conic-gradient(from var(--kq-angle, 0deg), #22d3ee, #3b82f6, #2563eb, #38bdf8, #22d3ee);
          animation: kq-logo-spin 5s linear infinite;
          filter: drop-shadow(0 0 12px rgba(59,130,246,0.55));
        }
        @property --kq-angle { syntax: '<angle>'; initial-value: 0deg; inherits: false; }
        @keyframes kq-logo-spin { to { --kq-angle: 360deg; } }
        .kq-logo-orb { animation: kq-logo-float 5s ease-in-out infinite; }
        @keyframes kq-logo-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        .kq-logo-shine { left: -60%; transform: skewX(-18deg); animation: kq-logo-sweep 4.5s ease-in-out infinite; }
        .kq-logo-orbit { animation: kq-orbit-spin 9s linear infinite; }
        .kq-caret { animation: kq-caret-blink 1.1s steps(1) infinite; }
        @keyframes kq-caret-blink { 0%, 55% { opacity: 1; } 56%, 100% { opacity: 0; } }
        @keyframes kq-orbit-spin { to { transform: rotate(360deg); } }
        @keyframes kq-logo-sweep {
          0%, 55% { left: -60%; }
          85%, 100% { left: 130%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .kq-logo-text, .kq-logo-ring, .kq-logo-orb, .kq-logo-shine, .kq-logo-orbit { animation: none; }
        }
      `}</style>
    </footer>
  );
};

export default SiteFooter;
