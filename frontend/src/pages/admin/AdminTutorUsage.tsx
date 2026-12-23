import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/** Phase 6: AI Tutor usage/cost view (tutorUsage + tutorCache, admin-read rules). */
export const AdminTutorUsage: React.FC = () => {
  const [usage, setUsage] = useState<any[]>([]);
  const [cache, setCache] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      if (!db) { setError('Firebase is not configured.'); setLoading(false); return; }
      const today = new Date().toISOString().slice(0, 10);
      try {
        const [u, c] = await Promise.allSettled([
          getDocs(query(collection(db, 'tutorUsage'), where('date', '==', today), limit(500))),
          getDocs(query(collection(db, 'tutorCache'), orderBy('hits', 'desc'), limit(20))),
        ]);
        if (u.status === 'fulfilled') setUsage(u.value.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
        if (c.status === 'fulfilled') setCache(c.value.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
        if (u.status === 'rejected' && c.status === 'rejected') {
          setError('Could not load tutor usage. Publish the latest Firestore rules (tutorUsage/tutorCache admin-read) and make sure the Render backend has FIREBASE_SERVICE_ACCOUNT_JSON set.');
        }
      } catch (err: any) { setError(err?.message || 'Failed to load tutor usage.'); }
      setLoading(false);
    })();
  }, []);

  const totals = useMemo(() => ({
    questions: usage.reduce((s, r) => s + (r.count || 0), 0),
    cacheHits: usage.reduce((s, r) => s + (r.cacheHits || 0), 0),
    rag: usage.reduce((s, r) => s + (r.ragAnswers || 0), 0),
    users: usage.length,
    signedIn: usage.filter(r => r.signedIn).length,
  }), [usage]);

  const card = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4';
  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">🤖 AI Tutor Usage</h1>
        <p className="text-xs text-slate-500 mt-1">Today (UTC) · daily quota + answer cache keep Gemini cost low. Cached answers cost ₹0.</p>
      </div>
      {loading && <p className="text-sm text-slate-500">Loading…</p>}
      {error && <p className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3">{error}</p>}
      {!loading && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['Questions today', totals.questions],
              ['RAG answers', totals.rag],
              ['Cache hits (free)', totals.cacheHits],
              ['Active users/IPs', totals.users],
              ['Signed-in', totals.signedIn],
            ].map(([label, value]) => (
              <div key={label as string} className={card}>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{value as number}</p>
                <p className="text-[11px] text-slate-500 font-semibold">{label as string}</p>
              </div>
            ))}
          </div>
          <div className={card}>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">⚡ Most reused cached answers</h2>
            {cache.length === 0 && <p className="text-xs text-slate-500">No cached answers yet — common questions will appear here after students ask them.</p>}
            {cache.map(c => (
              <div key={c.id} className="flex gap-3 py-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="font-bold text-cyan-600 shrink-0">{c.hits || 0} hits</span>
                <span className="text-slate-600 dark:text-slate-300 line-clamp-2">{String(c.answer || '').slice(0, 180)}…</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
