import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Search, Sparkles, MapPin, Code2, ExternalLink, Users, FolderGit2 } from 'lucide-react';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { SEOHead } from '@/components/seo/SEOHead';

interface TalentCard {
  handle: string;
  fullName: string;
  headline: string;
  location: string;
  avatarUrl: string;
  skills: string[];
  projectsCount: number;
  updatedAt?: string;
}

export const PublicTalentShowcase: React.FC = () => {
  const [talents, setTalents] = useState<TalentCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<string>('All');

  useEffect(() => {
    let active = true;
    const loadPublishedPortfolios = async () => {
      setLoading(true);
      if (!isFirebaseConfigured || !db) {
        if (active) setLoading(false);
        return;
      }
      try {
        const snap = await getDocs(
          query(collection(db, 'public_portfolios'), where('isPublished', '==', true))
        );
        const list: TalentCard[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() || {};
          const ghLink = String(d.githubUrl || d.githubLink || '');
          const ghMatch = ghLink.match(/github\.com\/([^/?#]+)/i);
          const ghAvatar = ghMatch?.[1] ? `https://github.com/${ghMatch[1]}.png?size=200` : '';
          return {
            handle: String(d.customHandle || docSnap.id),
            fullName: String(d.fullName || d.name || 'KaizenQ Developer'),
            headline: String(d.headline || 'Full-Stack Developer & Cloud Engineer'),
            location: String(d.location || 'India'),
            avatarUrl: String(d.avatarUrl || d.photoURL || ghAvatar || ''),
            skills: Array.isArray(d.skills) ? d.skills.map(String).filter(Boolean) : [],
            projectsCount: Array.isArray(d.projects) ? d.projects.length : 0,
            updatedAt: d.updatedAt ? String(d.updatedAt) : undefined,
          };
        });
        list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        if (active) setTalents(list);
      } catch (err) {
        console.warn('[PublicTalentShowcase] Failed to load published portfolios:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPublishedPortfolios();
    return () => {
      active = false;
    };
  }, []);

  const topSkills = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of talents) {
      for (const s of t.skills) {
        counts.set(s, (counts.get(s) || 0) + 1);
      }
    }
    return ['All', ...Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s]) => s)];
  }, [talents]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return talents.filter((t) => {
      const matchesSkill =
        selectedSkill === 'All' || t.skills.some((s) => s.toLowerCase() === selectedSkill.toLowerCase());
      if (!matchesSkill) return false;
      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.headline.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q) ||
        t.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [talents, searchQuery, selectedSkill]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white py-12 px-4 sm:px-6 lg:px-10">
      <SEOHead
        title="KaizenQ Talent Showcase | Hire Verified Developers"
        description="Explore verified developer portfolios, live engineering projects, and certified skills from KaizenQ Academy learners."
      />

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Hero Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 dark:bg-cyan-500/15 text-sky-700 dark:text-cyan-300 border border-sky-200 dark:border-cyan-500/30 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Verified Engineering Talent
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              KaizenQ Developer Talent Showcase
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Browse live developer portfolios built by KaizenQ learners. Inspect shipped projects, verified skills, and connect directly.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs font-bold">
              <Users className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              <span>{talents.length} Published Portfolios</span>
            </div>
            <Link
              to="/dashboard?tab=portfolio-builder"
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              Publish Yours
            </Link>
          </div>
        </div>

        {/* Search & Skill Filters */}
        <div className="space-y-4">
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by developer name, skill (e.g. Python, Kubernetes, React), or city..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:border-indigo-500 focus:outline-hidden"
            />
          </div>

          {topSkills.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {topSkills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setSelectedSkill(skill)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    selectedSkill === skill
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                  }`}
                >
                  {skill}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Talent Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
            <Code2 className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-bold">No matching published portfolios found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try clearing your search filter or publish your own developer portfolio from the Student Dashboard.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((talent) => (
              <div
                key={talent.handle}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 transition-all flex flex-col justify-between gap-4 shadow-xs hover:shadow-lg"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-3.5">
                    {talent.avatarUrl ? (
                      <img loading="lazy" decoding="async"
                        src={talent.avatarUrl}
                        alt={talent.fullName}
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-lg font-black text-white shrink-0">
                        {talent.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold truncate">{talent.fullName}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                        {talent.headline}
                      </p>
                    </div>
                  </div>

                  {talent.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {talent.skills.slice(0, 4).map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {skill}
                        </span>
                      ))}
                      {talent.skills.length > 4 && (
                        <span className="px-2 py-0.5 text-[11px] font-semibold text-slate-400">
                          +{talent.skills.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 min-w-0">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{talent.location.split(',')[0]}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <FolderGit2 className="w-3.5 h-3.5" />
                      <span>{talent.projectsCount}</span>
                    </span>
                  </div>

                  <Link
                    to={`/portfolio/${encodeURIComponent(talent.handle)}`}
                    className="inline-flex items-center gap-1 font-bold text-indigo-600 dark:text-cyan-400 hover:underline shrink-0"
                  >
                    <span>View Portfolio</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicTalentShowcase;
