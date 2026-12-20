import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Sparkles, ShieldCheck, Zap, Crown, ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { CheckoutModal } from '@/components/courses/CheckoutModal';
import { SEOHead } from '@/components/seo/SEOHead';

export const PricingPage: React.FC = () => {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const [showVipModal, setShowVipModal] = useState(false);

  const isProUnlocked = Boolean(
    (userProfile as any)?.isPro ||
      (userProfile as any)?.vipPassActive ||
      (userProfile as any)?.subscriptionTier === 'pro'
  );

  const handleVipClick = () => {
    if (!user) {
      navigate('/auth/login?redirect=/pricing');
      return;
    }
    setShowVipModal(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white py-14 px-4 sm:px-6 lg:px-10">
      <SEOHead
        title="Pricing & VIP All-Access Pro Pass | KaizenQ Academy"
        description="Compare KaizenQ free learning tracks, individual courses, and the 3-Month All-Access VIP Pro Pass."
      />

      <div className="max-w-6xl mx-auto space-y-12">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Simple, Transparent Pricing
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Invest in Skills That Get You Hired
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Start for free, pick individual engineering tracks, or unlock every course, AI lab, and Pro portfolio template with the VIP Pass.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* Free Tier */}
          <div className="p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-6 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Starter
                </span>
                <Zap className="w-4 h-4 text-sky-500" />
              </div>
              <div>
                <div className="text-4xl font-black">₹0</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Free forever • No card needed</div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Explore foundational lessons, interactive coding sandboxes, and build your starter developer portfolio.
              </p>

              <ul className="space-y-2.5 pt-2 text-xs text-slate-700 dark:text-slate-200">
                {[
                  'Free intro lessons & Practice IDE',
                  'Starter Resume & Portfolio Builder',
                  'Public listing on /talent showcase',
                  'Community leaderboard & XP tracking',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to={user ? '/dashboard' : '/auth/signup'}
              className="w-full py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-center transition-colors"
            >
              {user ? 'Go to Dashboard' : 'Start Learning Free'}
            </Link>
          </div>

          {/* Single Course */}
          <div className="p-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-6 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Single Course
                </span>
                <ShieldCheck className="w-4 h-4 text-indigo-500" />
              </div>
              <div>
                <div className="text-4xl font-black">₹199+</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">One-time payment • Lifetime access</div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Master a specific stack (Kubernetes, React, Python, Java, DSA, Linux, or DBMS) at your own pace.
              </p>

              <ul className="space-y-2.5 pt-2 text-xs text-slate-700 dark:text-slate-200">
                {[
                  'Full course modules, labs & quizzes',
                  'Verified completion certificate',
                  '1-Click Add to LinkedIn & /verify URL',
                  'Coupon codes supported at checkout',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to="/courses"
              className="w-full py-3 px-4 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold text-center inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Browse Courses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* VIP All-Access Pro Pass */}
          <div className="relative p-7 rounded-3xl bg-gradient-to-b from-slate-900 to-indigo-950 text-white border-2 border-indigo-500 flex flex-col justify-between space-y-6 shadow-2xl shadow-indigo-500/20">
            <span className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-md">
              Best Value
            </span>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                  VIP All-Access Pro Pass
                </span>
                <Crown className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-black">₹1,299</span>
                  <span className="text-xs text-slate-300">/ 3 months</span>
                </div>
                <div className="text-xs text-cyan-300 mt-1">All courses + AI tools + Pro templates</div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Unlock every learning track, interactive simulator, AI career assistant, and premium portfolio theme.
              </p>

              <ul className="space-y-2.5 pt-2 text-xs text-slate-100">
                {[
                  'Unlimited access to ALL 12+ courses',
                  'All 4 Pro Portfolio templates unlocked',
                  'AI Tutor, Resume Enhancer & Code Assist',
                  'Verified certificates for every track',
                  'Priority internship & career showcase review',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {isProUnlocked ? (
              <div className="w-full py-3 px-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-black text-center">
                VIP Pro Pass Active
              </div>
            ) : (
              <button
                type="button"
                onClick={handleVipClick}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white text-xs font-black text-center inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-all"
              >
                <span>Unlock VIP Pro Pass</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Trust / FAQ Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-cyan-400">
              Instant Razorpay Checkout
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Pay securely via UPI, Google Pay, PhonePe, Cards, or NetBanking with instant enrollment activation.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-cyan-400">
              Verifiable Credentials
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Every completed course issues a unique verification ID you can add directly to your LinkedIn profile.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-cyan-400">
              Public Developer Portfolio
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Publish your projects, GitHub profile, and skills to a custom shareable URL and appear on /talent.
            </p>
          </div>
        </div>
      </div>

      <CheckoutModal
        isOpen={showVipModal}
        onClose={() => setShowVipModal(false)}
        courses={[{ id: 'vip_pass_3m', title: 'VIP 3-Month All-Access Pro Pass' }]}
        totalPrice={1299}
      />
    </div>
  );
};

export default PricingPage;
