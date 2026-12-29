import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Award, Cpu, Layers } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { toast } from 'sonner';
import { courseService } from '@/services/courseService';
import type { ICourse } from '../../../shared/types/course';
import { SEOHead } from '@/components/seo/SEOHead';
import { OrganizationSchema, CoFounderSchema } from '@/components/seo/StructuredData';
import { useAuth } from '@/contexts/AuthContext';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { CourseCard, CourseCardSkeleton } from '@/components/courses/CourseCard';
import { HeroFacts } from '@/components/home/HeroFacts';
import { HowItWorks } from '@/components/home/HowItWorks';
import { Offerings } from '@/components/home/Offerings';
import { About, Faq } from '@/components/home/FaqAndAbout';
import { Reveal, SectionHeading } from '@/components/home/Reveal';
import { sortByPopularity } from '@/components/courses/popularCourses';

const CheckoutModal = React.lazy(() =>
  import('../components/courses/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);

const HERO_TOPICS = ['Python & Java', 'Generative AI', 'Full-Stack Web', 'Cloud & DevOps'];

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
    <MotionConfig reducedMotion="user">
    <div className="space-y-16 sm:space-y-24 pb-10">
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

      <HeroFacts
        courseCount={courses.length}
        lowestPrice={paidPrices.length > 0 ? Math.min(...paidPrices) : null}
        onOpenLab={requireSignIn}
      />

      {/* Popular courses */}
      {(loadingCourses || popularCourses.length > 0) && (
        <section className="space-y-6">
          <SectionHeading
            title="Popular"
            accent="courses"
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
              : popularCourses.map((course, i) => (
                  <Reveal key={course.id || course.slug} delay={(i % 3) * 0.08} className="h-full">
                    <CourseCard
                      course={course}
                      to={`/course/${course.slug || course.id}`}
                      onEnroll={() => handleEnroll(course)}
                    />
                  </Reveal>
                ))}
          </div>
        </section>
      )}

      <HowItWorks />
      <Offerings courses={popularCourses.length > 0 ? sortByPopularity(courses) : []} onOpenLab={requireSignIn} />
      <Faq />
      <About />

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
    </MotionConfig>
  );
};

export default LandingPage;
