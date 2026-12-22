import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface Attempt { id: string; name?: string; email?: string; courseSlug?: string; courseTitle?: string; moduleTitle?: string; score?: number; total?: number; answered?: number; createdAt?: string; }
interface Follower { id: string; courseSlug?: string; courseTitle?: string; email?: string; name?: string; }
interface XpClaim { id: string; uid?: string; user_id?: string; name?: string; email?: string; courseSlug?: string; courseId?: string; courseTitle?: string; moduleTitle?: string; points?: number; xp?: number; timestamp?: string; }

export const AdminAssessments: React.FC = () => {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [followers, setFollowers] = useState<Follower[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [xpClaims, setXpClaims] = useState<XpClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      if (!db) { setError('Firebase is not configured.'); setLoading(false); return; }
      try {
        const [a, f, e, x] = await Promise.allSettled([
          getDocs(query(collection(db, 'quizAttempts'), orderBy('created_at', 'desc'), limit(500))),
          getDocs(collection(db, 'courseFollowers')),
          getDocs(collection(db, 'enrollments')),
          getDocs(query(collection(db, 'xpClaims'), orderBy('created_at', 'desc'), limit(1000))),
        ]);
        if (a.status === 'fulfilled') setAttempts(a.value.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
        if (f.status === 'fulfilled') setFollowers(f.value.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
        if (e.status === 'fulfilled') setEnrollments(e.value.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
        if (x.status === 'fulfilled') setXpClaims(x.value.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
      } catch (err: any) { setError(err?.message || 'Failed to load tracking data.'); }
      setLoading(false);
    })();
  }, []);

  const perCourse = useMemo(() => {
    const map = new Map<string, { course: string; followers: number; attempts: number; answered: number; xp: number }>();
    const get = (k: string) => { if (!map.has(k)) map.set(k, { course: k, followers: 0, attempts: 0, answered: 0, xp: 0 }); return map.get(k)!; };
    followers.forEach(f => { get(f.courseTitle || f.courseSlug || 'Unknown').followers++; });
    enrollments.forEach((e: any) => { get(e.course_title || e.courseTitle || e.course_id || e.courseId || 'Unknown').followers++; });
    attempts.forEach(a => { const r = get(a.courseTitle || a.courseSlug || 'Unknown'); r.attempts++; r.answered += a.answered || a.total || 0; });
    xpClaims.forEach(c => { get(c.courseTitle || c.courseSlug || c.courseId || 'Unknown').xp += c.points ?? c.xp ?? 0; });
    return [...map.values()].sort((x, y) => y.followers - x.followers);
  }, [attempts, followers, enrollments, xpClaims]);

  const xpByStudent = useMemo(() => {
    const map = new Map<string, { name: string; email: string; xp: number; claims: number; last: string }>();
    xpClaims.forEach(c => {
      const key = c.email || c.uid || c.user_id || c.name || 'Student';
      const r = map.get(key) || { name: c.name || 'Student', email: c.email || '', xp: 0, claims: 0, last: '' };
      r.xp += c.points ?? c.xp ?? 0; r.claims += 1;
      if (c.timestamp && c.timestamp > r.last) r.last = c.timestamp;
      map.set(key, r);
    });
    return [...map.values()].sort((a, b) => b.xp - a.xp);
  }, [xpClaims]);
  const totalXp = xpClaims.reduce((sum, c) => sum + (c.points ?? c.xp ?? 0), 0);

  const totalAnswered = attempts.reduce((s, a) => s + (a.answered || a.total || 0), 0);
  const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + ((a.score || 0) / Math.max(a.total || 1, 1)) * 100, 0) / attempts.length) : 0;
  const students = new Set(attempts.map(a => a.email || a.name)).size;

  const card = (label: string, value: React.ReactNode) => (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <p className="text-[11px] font-bold uppercase text-slate-400">{label}</p>
      <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{value}</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6 text-slate-900 dark:text-slate-100">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Assessments & Tracking</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Who answered how many quiz questions, scores, and how many students follow each course.</p>
      </header>
      {error && <div className="p-4 rounded-2xl bg-rose-500/10 text-rose-600 text-sm">{error}</div>}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {card('Quiz Attempts', attempts.length)}
        {card('Questions Answered', totalAnswered)}
        {card('Students Attempted', students)}
        {card('Average Score', `${avg}%`)}
        {card('Course Followers', followers.length + enrollments.length)}
        {card('Total XP Claimed', totalXp.toLocaleString('en-IN'))}
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-extrabold mb-3">Students following each course</h2>
        {loading ? <p className="text-sm text-slate-400">Loading…</p> : perCourse.length === 0 ? (
          <p className="text-sm text-slate-400">No tracking data yet. Data appears here as students open courses and attempt topic quizzes.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-slate-400 text-xs uppercase"><th className="py-2">Course</th><th>Followers</th><th>Quiz Attempts</th><th>Questions Answered</th><th>XP Claimed</th></tr></thead>
            <tbody>{perCourse.map(r => (
              <tr key={r.course} className="border-t border-slate-100 dark:border-slate-800"><td className="py-2 font-semibold">{r.course}</td><td>{r.followers}</td><td>{r.attempts}</td><td>{r.answered}</td><td>{r.xp.toLocaleString('en-IN')}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-extrabold mb-3">Student XP points</h2>
        {loading ? <p className="text-sm text-slate-400">Loading…</p> : xpByStudent.length === 0 ? (
          <p className="text-sm text-slate-400">No XP claims yet. When a signed-in student claims XP while learning, their total shows here.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-slate-400 text-xs uppercase"><th className="py-2">Student</th><th>Total XP</th><th>Claims</th><th>Last Claim</th></tr></thead>
            <tbody>{xpByStudent.map(r => (
              <tr key={r.email || r.name} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2 font-semibold">{r.name}<span className="block text-xs font-normal text-slate-400">{r.email}</span></td>
                <td className="font-bold">{r.xp.toLocaleString('en-IN')} XP</td><td>{r.claims}</td>
                <td className="text-slate-400">{r.last ? new Date(r.last).toLocaleDateString() : ''}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-extrabold mb-3">Recent quiz attempts</h2>
        {loading ? <p className="text-sm text-slate-400">Loading…</p> : attempts.length === 0 ? (
          <p className="text-sm text-slate-400">No quiz attempts yet. When a student submits a topic assessment, their name, course, topic, questions answered and score will show here.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-slate-400 text-xs uppercase"><th className="py-2">Student</th><th>Course</th><th>Topic</th><th>Answered</th><th>Score</th><th>Date</th></tr></thead>
            <tbody>{attempts.slice(0, 100).map(a => (
              <tr key={a.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2 font-semibold">{a.name || a.email || 'Student'}<span className="block text-xs font-normal text-slate-400">{a.email || ''}</span></td>
                <td>{a.courseTitle || a.courseSlug}</td><td>{a.moduleTitle}</td>
                <td>{a.answered ?? a.total}/{a.total}</td>
                <td>{a.score}/{a.total} ({Math.round(((a.score || 0) / Math.max(a.total || 1, 1)) * 100)}%)</td>
                <td className="text-slate-400">{a.createdAt ? new Date(a.createdAt).toLocaleDateString() : ''}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
};
export default AdminAssessments;
