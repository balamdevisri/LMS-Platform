import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, BadgeCheck, Sparkles } from 'lucide-react';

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

/**
 * Aurora particle field behind the giant wordmark. Lightweight 2D canvas:
 * rising code-sparks with pointer repulsion. Pauses off-screen, caps DPR,
 * and renders a single static frame for prefers-reduced-motion.
 */
const AuroraSparks: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let running = false;
    let width = 0;
    let height = 0;
    const pointer = { x: -9999, y: -9999 };

    type Spark = { x: number; y: number; r: number; vy: number; phase: number; hue: number; glyph: string | null };
    let sparks: Spark[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(110, Math.floor(width / 14));
      sparks = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.6 + Math.random() * 1.9,
        vy: 0.12 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        hue: 185 + Math.random() * 115, // cyan -> blue -> violet -> magenta aurora
        glyph: Math.random() < 0.16 ? ['</>', '{ }', ';', '()', '=>', '#'][Math.floor(Math.random() * 6)] : null,
      }));
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const s of sparks) {
        s.y -= s.vy;
        s.x += Math.sin(t / 1600 + s.phase) * 0.25;
        const dx = s.x - pointer.x;
        const dy = s.y - pointer.y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 14400) {
          const dist = Math.sqrt(dist2) || 1;
          const force = (120 - dist) / 120;
          s.x += (dx / dist) * force * 2.4;
          s.y += (dy / dist) * force * 2.4;
        }
        if (s.y < -4) {
          s.y = height + 4;
          s.x = Math.random() * width;
        }
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t / 900 + s.phase));
        if (s.glyph) {
          ctx.font = `600 ${10 + s.r * 4}px ui-monospace, monospace`;
          ctx.fillStyle = `hsla(${s.hue}, 95%, 78%, ${0.5 * twinkle})`;
          ctx.shadowColor = `hsla(${s.hue}, 95%, 65%, 0.8)`;
          ctx.shadowBlur = 10;
          ctx.fillText(s.glyph, s.x, s.y);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue}, 95%, 72%, ${0.55 * twinkle})`;
        ctx.shadowColor = `hsla(${s.hue}, 95%, 65%, 0.8)`;
        ctx.shadowBlur = 8;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      if (running && !reduced) raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    if (reduced) {
      draw(0);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (reduced) return;
        if (entries.some((e) => e.isIntersecting)) start();
        else stop();
      },
      { threshold: 0.02 }
    );
    observer.observe(canvas);

    const onResize = () => {
      resize();
      if (reduced) draw(0);
    };
    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };
    window.addEventListener('resize', onResize);
    canvas.parentElement?.addEventListener('pointermove', onPointer);
    canvas.parentElement?.addEventListener('pointerleave', onLeave);

    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      canvas.parentElement?.removeEventListener('pointermove', onPointer);
      canvas.parentElement?.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
};

export const SiteFooter: React.FC = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden bg-[#04070f] text-slate-300">
      {/* Aurora horizon glow + faint engineering grid (KaizenQ signature) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 45% at 50% 108%, rgba(37,99,235,0.32), transparent 70%), radial-gradient(38% 32% at 12% 0%, rgba(34,211,238,0.10), transparent 70%), radial-gradient(38% 32% at 88% 0%, rgba(99,102,241,0.12), transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.13] [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_75%,transparent)]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(125,211,252,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(125,211,252,0.35) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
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
                    <span className="absolute -top-[3px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-fuchsia-300 shadow-[0_0_8px_rgba(232,121,249,0.95)]" />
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
                className="bg-gradient-to-r from-cyan-300 via-sky-400 to-indigo-400 bg-clip-text text-transparent underline decoration-cyan-400/40 decoration-2 underline-offset-8 transition hover:decoration-cyan-300"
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
              <span className="text-fuchsia-300">future</span>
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

      {/* Giant aurora wordmark band */}
      <div
        role="img"
        aria-label="KaizenQ"
        className="group relative flex h-[clamp(150px,21vw,340px)] select-none items-end justify-center overflow-hidden"
      >
        <AuroraSparks />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d="M0 250 H320 L380 190 H760 L820 130 H1200" stroke="rgba(34,211,238,0.35)" strokeWidth="1.5" />
          <path d="M0 90 H240 L300 150 H640 L700 210 H1200" stroke="rgba(167,139,250,0.30)" strokeWidth="1.5" />
          <circle cx="380" cy="190" r="4" fill="#22d3ee" />
          <circle cx="820" cy="130" r="4" fill="#e879f9" />
          <circle cx="300" cy="150" r="4" fill="#818cf8" />
          <circle cx="700" cy="210" r="4" fill="#38bdf8" />
        </svg>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-0.05em] whitespace-nowrap text-[clamp(4.5rem,15.5vw,17rem)] font-black leading-none tracking-[-0.02em] text-transparent blur-[14px] transition-[filter] duration-700 group-hover:blur-[9px]"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(103,232,249,0.95), rgba(59,130,246,0.75) 45%, rgba(168,85,247,0.45) 80%, rgba(236,72,153,0.12))',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
          }}
        >
          KAIZENQ
        </span>
        <span
          aria-hidden="true"
          className="kq-footer-wordmark pointer-events-none absolute bottom-[-0.02em] z-10 whitespace-nowrap text-[clamp(4.5rem,15.5vw,17rem)] font-black leading-none tracking-[-0.02em] text-transparent"
          style={{
            backgroundImage:
              'linear-gradient(100deg, #a5f3fc 0%, #22d3ee 18%, #3b82f6 42%, #8b5cf6 68%, #e879f9 88%, #a5f3fc 100%)',
            backgroundSize: '220% 100%',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            WebkitTextStroke: '1px rgba(186,230,253,0.35)',
          }}
        >
          KAIZEN
          <svg
            aria-hidden="true"
            viewBox="0 0 100 118"
            className="relative z-20 -mb-[0.04em] ml-[0.01em] inline-block h-[0.78em] w-[0.66em] align-baseline drop-shadow-[0_0_18px_rgba(232,121,249,0.55)]"
          >
            <defs>
              <linearGradient id="kq-q-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#67e8f9" />
                <stop offset="45%" stopColor="#818cf8" />
                <stop offset="100%" stopColor="#e879f9" />
              </linearGradient>
            </defs>
            <circle cx="48" cy="52" r="38" fill="none" stroke="url(#kq-q-grad)" strokeWidth="17" />
            <line x1="58" y1="72" x2="94" y2="112" stroke="url(#kq-q-grad)" strokeWidth="17" strokeLinecap="round" />
          </svg>
        </span>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-1/6 bg-gradient-to-t from-[#04070f]/70 to-transparent"
        />
      </div>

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
        .kq-footer-wordmark { animation: kq-footer-shine 9s ease-in-out infinite; }
        .kq-logo-text {
          background-image: linear-gradient(100deg, #f0f9ff 0%, #67e8f9 30%, #60a5fa 55%, #a78bfa 80%, #f0f9ff 100%);
          background-size: 220% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: kq-footer-shine 7s ease-in-out infinite;
          filter: drop-shadow(0 0 14px rgba(56,189,248,0.35));
        }
        .kq-logo-ring {
          background: conic-gradient(from var(--kq-angle, 0deg), #22d3ee, #3b82f6, #8b5cf6, #e879f9, #22d3ee);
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
          .kq-footer-wordmark, .kq-logo-text, .kq-logo-ring, .kq-logo-orb, .kq-logo-shine, .kq-logo-orbit { animation: none; }
        }
      `}</style>
    </footer>
  );
};

export default SiteFooter;
