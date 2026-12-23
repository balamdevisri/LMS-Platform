import React, { useEffect, useMemo, useState } from 'react';
import {
  X, ExternalLink, MapPin, Building, Globe, GitFork, Star, BookOpen,
  Calendar, Code2, Lock, LockOpen, Loader2, RefreshCw, Search, FolderGit2, AlertTriangle,
} from 'lucide-react';
import type { StudentUser } from '@/services/studentService';
import {
  extractGithubUsername, fetchGithubProfile, fetchPublicRepos, fetchReposWithToken,
  isProjectRepo, GithubFetchError, type GithubRepo, type GithubProfileInfo,
} from '@/services/githubReposService';

interface Props {
  student: StudentUser | null;
  onClose: () => void;
  /** Called after admin saves a GitHub username so the roster state can update. */
  onUsernameSaved?: (studentId: string, username: string) => void;
}

type Tab = 'all' | 'public' | 'private' | 'projects';

export const GitHubPortfolioDrawer: React.FC<Props> = ({ student, onClose, onUsernameSaved }) => {
  const [username, setUsername] = useState<string | undefined>(undefined);
  const [profile, setProfile] = useState<GithubProfileInfo | null>(null);
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [hasToken, setHasToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const studentId = student?.id || student?.uid;

  useEffect(() => {
    if (!student) return;
    const ghObj = typeof student.github === 'object' && student.github !== null ? student.github : {};
    setUsername(
      extractGithubUsername(student.githubUsername) ||
      extractGithubUsername(ghObj.username) ||
      extractGithubUsername(student.githubUrl) ||
      extractGithubUsername(typeof student.github === 'string' ? student.github : undefined)
    );
    setTab('all'); setSearch(''); setError(null); setProfile(null); setRepos([]); setHasToken(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  useEffect(() => {
    if (!student || !username) return;
    let cancelled = false;
    (async () => {
      setLoading(true); setError(null);
      try {
        // Private repos need the student's own OAuth token, stored (by the
        // student, on connect) at profiles/{uid}/private/github.
        let token: string | undefined =
          (student as any).githubAccessToken || (student as any).githubToken || undefined;
        if (!token && studentId) {
          try {
            const [{ db }, { doc, getDoc }] = await Promise.all([
              import('@/lib/firebase'), import('firebase/firestore'),
            ]);
            if (db) {
              const snap = await getDoc(doc(db, 'profiles', studentId, 'private', 'github'));
              if (snap.exists()) token = snap.data()?.accessToken || undefined;
            }
          } catch { /* no token / rules not published yet -> public only */ }
        }
        if (cancelled) return;
        setHasToken(Boolean(token));

        const [prof, repoList] = await Promise.all([
          fetchGithubProfile(username),
          token ? fetchReposWithToken(token) : fetchPublicRepos(username),
        ]);
        if (cancelled) return;
        // Token may belong to the connected account; keep only this student's repos.
        setRepos(repoList.filter((r) => r.fullName.toLowerCase().startsWith(`${username.toLowerCase()}/`)));
        setProfile(prof);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof GithubFetchError ? e.message : 'Failed to fetch GitHub data.');
        // Fall back to public repos if the token path failed (e.g. revoked).
        try {
          const pub = await fetchPublicRepos(username);
          if (!cancelled) { setRepos(pub); setHasToken(false); }
        } catch { /* keep original error */ }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, studentId, reloadTick]);

  const counts = useMemo(() => ({
    all: repos.length,
    public: repos.filter((r) => !r.isPrivate).length,
    private: repos.filter((r) => r.isPrivate).length,
    projects: repos.filter(isProjectRepo).length,
  }), [repos]);

  const visible = useMemo(() => {
    let list = repos;
    if (tab === 'public') list = list.filter((r) => !r.isPrivate);
    if (tab === 'private') list = list.filter((r) => r.isPrivate);
    if (tab === 'projects') list = list.filter(isProjectRepo);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((r) =>
      r.name.toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q) ||
      (r.language || '').toLowerCase().includes(q) ||
      r.topics.some((t) => t.toLowerCase().includes(q)));
    return list;
  }, [repos, tab, search]);

  const languages = useMemo(() => {
    const set = new Map<string, number>();
    repos.forEach((r) => { if (r.language) set.set(r.language, (set.get(r.language) || 0) + 1); });
    return [...set.entries()].sort((a, b) => b[1] - a[1]).map(([l]) => l);
  }, [repos]);

  if (!student) return null;

  const saveUsername = async () => {
    const u = extractGithubUsername(usernameInput);
    if (!u || !studentId) { setError('Enter a valid GitHub username or profile URL.'); return; }
    setSavingUsername(true);
    try {
      const [{ db }, { doc, setDoc }] = await Promise.all([
        import('@/lib/firebase'), import('firebase/firestore'),
      ]);
      if (db) {
        await setDoc(doc(db, 'profiles', studentId), {
          githubUsername: u, githubUrl: `https://github.com/${u}`, updatedAt: new Date().toISOString(),
        }, { merge: true });
      }
      onUsernameSaved?.(studentId, u);
      setUsername(u);
    } catch {
      setError('Could not save username to Firestore (check admin rules). Showing repos for this session only.');
      setUsername(u);
    } finally { setSavingUsername(false); }
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'all', label: `All (${counts.all})` },
    { key: 'public', label: `Public (${counts.public})` },
    { key: 'private', label: `Private (${hasToken ? counts.private : '🔒'})` },
    { key: 'projects', label: `Projects (${counts.projects})` },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-end animate-in fade-in duration-200 font-['Sora']">
      <div className="bg-white dark:bg-slate-900 border-l border-sky-200 dark:border-slate-800 w-full max-w-2xl h-full flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
        <div className="p-6 border-b border-sky-100 dark:border-slate-800 flex items-center justify-between bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30"><Code2 className="w-6 h-6" /></div>
            <div>
              <h2 className="font-heading font-extrabold text-lg text-white leading-tight">GitHub Repositories &amp; Projects</h2>
              <p className="text-xs text-slate-400">{student.fullName || student.name} · live from GitHub API</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {username && (
              <button onClick={() => setReloadTick((t) => t + 1)} title="Refresh from GitHub"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer">
                <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!username ? (
            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-950 border border-sky-100 dark:border-slate-800 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-sm space-y-1">
                  <p className="font-bold">No GitHub username on this student's profile.</p>
                  <p className="text-slate-500 dark:text-slate-400 text-xs">
                    Ask the student to add their GitHub URL in Profile, or enter it here. We never guess a username from the email address.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <input value={usernameInput} onChange={(e) => setUsernameInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveUsername()}
                  placeholder="github username or https://github.com/username"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                <button onClick={saveUsername} disabled={savingUsername}
                  className="px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer disabled:opacity-50">
                  {savingUsername ? 'Saving…' : 'Save & Fetch'}
                </button>
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
            </div>
          ) : (
            <>
              {/* Profile hero */}
              <div className="p-6 rounded-3xl bg-linear-to-br from-slate-900 via-slate-800 to-sky-950 text-white space-y-4 shadow-xl border border-slate-700/60">
                <div className="flex items-center gap-5">
                  <img loading="lazy" decoding="async"
                    src={profile?.avatarUrl || `https://github.com/${username}.png?size=200`}
                    alt={username} className="w-20 h-20 rounded-2xl object-cover border-2 border-sky-400 shadow-lg shrink-0" />
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading font-extrabold text-xl">{student.fullName || student.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[10px] font-extrabold font-mono">@{username}</span>
                      {hasToken
                        ? <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold flex items-center gap-1"><LockOpen className="w-3 h-3" /> Private connected</span>
                        : <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold flex items-center gap-1"><Lock className="w-3 h-3" /> Public only</span>}
                    </div>
                    {profile?.bio && <p className="text-xs text-slate-300">{profile.bio}</p>}
                    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                      {profile?.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-sky-400" />{profile.location}</span>}
                      {profile?.company && <span className="flex items-center gap-1"><Building className="w-3.5 h-3.5 text-sky-400" />{profile.company}</span>}
                      {profile?.createdAt && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-sky-400" />Joined {new Date(profile.createdAt).toLocaleDateString()}</span>}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-3 pt-3 border-t border-slate-700/80 font-mono text-center">
                  {[
                    [counts.public, 'Public repos'], [hasToken ? counts.private : '—', 'Private repos'],
                    [profile?.followers ?? '—', 'Followers'], [profile?.following ?? '—', 'Following'],
                  ].map(([v, l]) => (
                    <div key={l as string} className="p-3 rounded-2xl bg-white/5 border border-white/10">
                      <span className="block text-xl font-extrabold text-sky-400">{v}</span>
                      <span className="text-[10px] text-slate-400 uppercase font-sans">{l}</span>
                    </div>
                  ))}
                </div>
                {languages.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {languages.map((l) => (
                      <span key={l} className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-cyan-200 text-xs font-bold font-mono">{l}</span>
                    ))}
                  </div>
                )}
                <a href={`https://github.com/${username}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex py-2 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs items-center gap-2">
                  <Code2 className="w-4 h-4" /> Open GitHub Profile <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {!hasToken && !loading && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-900 dark:text-amber-200">
                    <strong>Private repositories are not visible yet.</strong> GitHub only allows listing private repos with the
                    student's own permission. Ask the student to open <strong>Profile → Connect GitHub (private repos)</strong> and
                    approve access — then private repos &amp; projects will appear here automatically.
                  </p>
                </div>
              )}

              {error && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200 flex gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
                </div>
              )}

              {/* Tabs + search */}
              <div className="flex flex-wrap items-center gap-2">
                {tabs.map((t) => (
                  <button key={t.key} onClick={() => setTab(t.key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer border ${tab === t.key
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}>
                    {t.label}
                  </button>
                ))}
                <div className="relative flex-1 min-w-40">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search repos…"
                    className="w-full h-9 pl-8 pr-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                </div>
              </div>

              {loading ? (
                <div className="p-10 text-center text-slate-500 text-sm flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-sky-500" /> Fetching repositories from GitHub…
                </div>
              ) : visible.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-sky-100 dark:border-slate-800 text-center text-xs text-slate-500">
                  {tab === 'private' && !hasToken
                    ? 'Private repos need the student to connect GitHub with permission (see note above).'
                    : 'No repositories in this view.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {visible.map((repo) => (
                    <div key={repo.id} className="p-4 rounded-2xl bg-white dark:bg-slate-950/80 border border-sky-100 dark:border-slate-800 hover:border-sky-300 dark:hover:border-cyan-500 shadow-2xs hover:shadow-md transition-all space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <a href={repo.htmlUrl} target="_blank" rel="noopener noreferrer"
                          className="font-heading font-extrabold text-xs text-sky-900 dark:text-cyan-300 flex items-center gap-1.5 truncate">
                          {isProjectRepo(repo) ? <FolderGit2 className="w-4 h-4 shrink-0" /> : <BookOpen className="w-4 h-4 shrink-0" />}
                          <span className="truncate">{repo.name}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                        </a>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase shrink-0 flex items-center gap-1 ${repo.isPrivate
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}>
                          {repo.isPrivate ? <><Lock className="w-2.5 h-2.5" /> Private</> : 'Public'}
                          {repo.isFork ? ' · Fork' : ''}
                        </span>
                      </div>
                      {repo.description && <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{repo.description}</p>}
                      {repo.topics.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {repo.topics.slice(0, 6).map((t) => (
                            <span key={t} className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-cyan-300 text-[9px] font-bold">{t}</span>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {repo.language && <span className="font-bold text-sky-700 dark:text-cyan-300 bg-sky-50 dark:bg-sky-950/60 px-1.5 py-0.5 rounded border border-sky-100 dark:border-sky-800">{repo.language}</span>}
                        <span className="flex items-center gap-1 text-amber-600 font-bold"><Star className="w-3 h-3 fill-current" />{repo.stars}</span>
                        <span className="flex items-center gap-1 font-bold"><GitFork className="w-3 h-3" />{repo.forks}</span>
                        <span>Updated {new Date(repo.pushedAt).toLocaleDateString()}</span>
                        {repo.homepage && (
                          <a href={repo.homepage.startsWith('http') ? repo.homepage : `https://${repo.homepage}`}
                            target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sky-600 dark:text-cyan-400 font-bold">
                            <Globe className="w-3 h-3" /> Live site
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 border-t border-sky-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500">XP: <strong className="text-sky-700 dark:text-cyan-400">{student.xp ?? 0}</strong>
            {' · '}Courses: <strong className="text-sky-700 dark:text-cyan-400">{student.courses ?? 0}</strong>
            {' · '}Status: <strong className="uppercase text-sky-700 dark:text-cyan-400">{student.status || 'pending'}</strong></span>
          <button onClick={onClose} className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer">Close</button>
        </div>
      </div>
    </div>
  );
};
