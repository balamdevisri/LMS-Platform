import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  ChevronDown,
  Cpu,
  Layers,
  Terminal,
} from 'lucide-react';
import { toast } from 'sonner';
import { courseService } from '@/services/courseService';
import type { ICourse } from '../../../shared/types/course';
import { SEOHead } from '@/components/seo/SEOHead';
import { OrganizationSchema, CoFounderSchema } from '@/components/seo/StructuredData';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { CourseCard, CourseCardSkeleton } from '@/components/courses/CourseCard';
import { sortByPopularity } from '@/components/courses/popularCourses';

const CheckoutModal = React.lazy(() =>
  import('../components/courses/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);

const HERO_TOPICS = ['Python & Java', 'Generative AI', 'Full-Stack Web', 'Cloud & DevOps'];

const STEPS = [
  {
    title: 'Learn the concept',
    text: 'Follow short, module-by-module lessons, and ask the AI tutor when you get stuck.',
  },
  {
    title: 'Practice in your browser',
    text: 'Write and run code, SQL and Linux commands without installing anything.',
  },
  {
    title: 'Prove your skill',
    text: 'Finish the course to get a certificate that recruiters can verify online.',
  },
];

const OFFERINGS = [
  {
    icon: BookOpen,
    title: 'Structured courses',
    text: 'Clear learning paths across programming, AI, cloud, data, design and business.',
    to: '/courses',
    action: 'Browse courses',
  },
  {
    icon: Terminal,
    title: 'Practice IDE and labs',
    text: 'Run Java, Python, SQL and Linux in the browser and see the result straight away.',
    to: '/dashboard/practice-lab',
    action: 'Open the IDE',
    requiresAuth: true,
  },
  {
    icon: Briefcase,
    title: 'Mentored internships',
    text: 'Work on 8–12 week projects with milestones, mentor feedback and a completion certificate.',
    to: '/careers#internships-hero',
    action: 'See openings',
  },
  {
    icon: Award,
    title: 'Verified certificates',
    text: 'Every certificate has its own ID, so employers can check that it is genuine in seconds.',
    to: '/verify-certificate',
    action: 'Verify a certificate',
  },
];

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

const SectionHeading: React.FC<{ title: string; text?: string; action?: React.ReactNode }> = ({
  title,
  text,
  action,
}) => (
  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div className="space-y-1.5">
      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">{title}</h2>
      {text && <p className="text-base text-slate-600 dark:text-slate-400 max-w-2xl">{text}</p>}
    </div>
    {action}
  </div>
);

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState<ICourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutCourses, setCheckoutCourses] = useState<{ id: string; title: string }[]>([]);
  const [checkoutPrice, setCheckoutPrice] = useState(0);

  const [topicIndex, setTopicIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const interval = setInterval(() => {
      setTopicIndex((prev) => (prev + 1) % HERO_TOPICS.length);
    }, 3600);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        // The whole catalogue, so popular courses can be picked from all of it.
        const result = await courseService.getCourses({ status: 'published', limit: 500 });
        setCourses(
          (result.courses || []).filter(
            (c) => (c.status === 'published' || !c.status) && c.visibility !== 'private'
          )
        );
      } catch (err) {
        console.warn('Failed to load preview courses:', err);
      } finally {
        setLoadingCourses(false);
      }
    };
    fetchCourses();
  }, []);

  const popularCourses = sortByPopularity(courses).slice(0, 6);
  const paidPrices = courses.map((c) => c.price).filter((p) => typeof p === 'number' && p > 0);

  const facts = [
    courses.length > 0 && { value: `${courses.length}`, label: 'courses to choose from' },
    paidPrices.length > 0 && { value: `₹${Math.min(...paidPrices)}`, label: 'starting price' },
    { value: 'No setup', label: 'labs run in your browser' },
    { value: 'QR verified', label: 'certificates for recruiters' },
  ].filter((fact) => !!fact);

  const requireSignIn = (e: React.MouseEvent, to: string) => {
    if (user) return;
    e.preventDefault();
    toast.info('Please sign in to open the Practice IDE.');
    navigate(`/auth/login?redirect=${encodeURIComponent(to)}`);
  };

  const handleEnroll = (course: ICourse) => {
    const courseId = course.id || course.slug;
    const slug = course.slug || courseId;
    if (!user) {
      toast.info('Please sign in to enroll in this course.');
      navigate(`/auth/login?redirect=${encodeURIComponent(`/courses/${slug}`)}`);
      return;
    }
    if (typeof course.price !== 'number') {
      navigate(`/course/${slug}`);
      return;
    }
    setCheckoutCourses([{ id: courseId, title: course.title }]);
    setCheckoutPrice(course.price);
    setIsCheckoutOpen(true);
  };

  return (
    <div className="space-y-16 sm:space-y-20 pb-10">
      <SEOHead
        title="KaizenQ — Engineering Courses, Internships & Verified Certificates"
        description="Learn core computer science, practice in browser labs, join mentored internships, and earn verifiable credentials with KaizenQ by Shaivika IT Technologies."
      />
      <OrganizationSchema />
      <CoFounderSchema />

      {/* Hero */}
      <section className="grid lg:grid-cols-2 items-center gap-12 lg:gap-16 pt-8 sm:pt-12 lg:px-4">
        <div className="space-y-6 text-center lg:text-left">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.15] text-slate-950 dark:text-white">
            Build real skills in{' '}
            <span className="sr-only">{HERO_TOPICS.join(', ')}</span>
            <span
              key={topicIndex}
              aria-hidden="true"
              className="kq-hero-topic block text-indigo-600 dark:text-indigo-400"
            >
              {HERO_TOPICS[topicIndex]}
            </span>
          </h1>
          <p className="text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl mx-auto lg:mx-0">
            Learn with structured courses, practice in your browser with an AI tutor beside you, and
            earn certificates recruiters can verify.
          </p>
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
            <Link to="/courses" className={buttonClasses('primary', 'lg')}>
              Browse courses <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/careers" className={buttonClasses('outline', 'lg')}>
              Explore internships
            </Link>
          </div>
        </div>
        <div className="flex items-center justify-center py-4">
          <div className="relative w-72 h-72 sm:w-84 sm:h-84 flex flex-col items-center justify-center select-none group">
            {/* Multi-layer Aurora Glow Aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full blur-2xl opacity-75 dark:opacity-90 transform-gpu"
              style={{
                background:
                  'radial-gradient(circle at 35% 35%, rgba(59,130,246,0.34), rgba(124,58,237,0.24) 45%, rgba(236,72,153,0.18) 70%, transparent 82%)',
              }}
            />

            {/* Orbital Dashed Ring */}
            <div
              aria-hidden="true"
              className="kq-orbit-ring pointer-events-none absolute inset-3 rounded-full border border-dashed border-indigo-400/40 dark:border-cyan-400/30"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-9 rounded-full border border-violet-400/20 dark:border-violet-400/20"
            />

            {/* Floating 3D Tech Badges */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl kq-glass-card text-[11px] font-bold text-slate-800 dark:text-white absolute -top-1 right-2 z-20 kq-float-3d">
              <Cpu className="w-3.5 h-3.5 text-cyan-500" />
              <span>AI Tutor</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl kq-glass-card text-[11px] font-bold text-slate-800 dark:text-white absolute bottom-6 -left-4 z-20 kq-float-3d [animation-delay:1.2s]">
              <Layers className="w-3.5 h-3.5 text-fuchsia-500" />
              <span>Linux &amp; K8s</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl kq-glass-card text-[11px] font-bold text-slate-800 dark:text-white absolute bottom-2 right-0 z-20 kq-float-3d [animation-delay:2.1s]">
              <Award className="w-3.5 h-3.5 text-emerald-500" />
              <span>QR Verified</span>
            </div>

            {/* Center 3D Floating Logo */}
            <div className="relative z-10 kq-float-3d transition-transform duration-300 group-hover:scale-105">
              <img
                src="/brand/kaizenq-logo.webp"
                alt="KaizenQ"
                width="224"
                height="224"
                fetchPriority="high"
                decoding="async"
                draggable={false}
                className="w-44 h-44 sm:w-52 sm:h-52 object-contain select-none"
                style={{
                  filter:
                    'drop-shadow(0 14px 32px rgba(99,102,241,0.38)) drop-shadow(0 4px 12px rgba(6,182,212,0.20))',
                }}
              />
            </div>

            <span className="relative z-10 mt-2 text-[14px] sm:text-[15px] font-bold tracking-[0.34em] uppercase kq-gradient-text">
              KAIZEN Q
            </span>
          </div>
        </div>
      </section>

      {/* Facts, all taken from the live catalogue or the product itself */}
      <dl className="flex flex-wrap justify-around gap-x-2 gap-y-6 py-6 border-y border-slate-200 dark:border-slate-800">
        {facts.map((fact) => (
          <div key={fact.label} className="flex flex-col-reverse justify-end items-center text-center w-[45%] sm:w-auto">
            <dt className="text-sm text-slate-600 dark:text-slate-400">{fact.label}</dt>
            <dd className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">{fact.value}</dd>
          </div>
        ))}
      </dl>

      {/* Popular courses */}
      {(loadingCourses || popularCourses.length > 0) && (
        <section className="space-y-6">
          <SectionHeading
            title="Popular courses"
            text="A good place to start if you are new here."
            action={
              <Link to="/courses" className={buttonClasses('secondary', 'sm')}>
                View all courses <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {loadingCourses
              ? [1, 2, 3].map((n) => <CourseCardSkeleton key={n} />)
              : popularCourses.map((course) => (
                  <CourseCard
                    key={course.id || course.slug}
                    course={course}
                    to={`/course/${course.slug || course.id}`}
                    onEnroll={() => handleEnroll(course)}
                  />
                ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="space-y-6">
        <SectionHeading title="How KaizenQ works" />
        <ol className="grid md:grid-cols-3 gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t-2 border-indigo-600 dark:border-indigo-400 pt-5 space-y-2">
              <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">Step {i + 1}</span>
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">{step.title}</h3>
              <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* What you get */}
      <section className="space-y-6">
        <SectionHeading title="Everything in one place" text="From your first lesson to your first internship." />
        <div className="grid sm:grid-cols-2 gap-6">
          {OFFERINGS.map(({ icon: Icon, title, text, to, action, requiresAuth }) => (
            <Card key={title} interactive className="relative flex gap-4">
              <Icon className="w-7 h-7 mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-slate-950 dark:text-white">{title}</h3>
                <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400">{text}</p>
                <Link
                  to={to}
                  onClick={requiresAuth ? (e) => requireSignIn(e, to) : undefined}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 after:absolute after:inset-0 after:rounded-2xl"
                >
                  {action} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="grid lg:grid-cols-[1fr_2fr] items-start gap-6 lg:gap-12">
        <SectionHeading title="Common questions" />
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {FAQS.map(({ q, a, link }) => (
            <details key={q} className="group">
              <summary className="flex items-center justify-between gap-4 py-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-base font-semibold text-slate-900 dark:text-white">
                {q}
                <ChevronDown className="w-5 h-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-5 pr-8 text-base leading-relaxed text-slate-600 dark:text-slate-400">
                {a}{' '}
                {link && (
                  <Link to={link.to} className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                    {link.label}
                  </Link>
                )}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* About */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            About KaizenQ &amp; Shaivika IT Technologies
          </h2>
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Built to make technical education practical and verifiable, with structured courses, browser
            labs and real project mentorship on one platform.
          </p>
        </div>
        <a
          href="https://www.shaivikaittechnologies.in"
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses('outline', 'md', 'shrink-0 w-fit')}
        >
          Visit company site
        </a>
      </Card>

      {isCheckoutOpen && (
        <React.Suspense fallback={null}>
          <CheckoutModal
            isOpen={isCheckoutOpen}
            onClose={() => setIsCheckoutOpen(false)}
            courses={checkoutCourses}
            totalPrice={checkoutPrice}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export default LandingPage;
