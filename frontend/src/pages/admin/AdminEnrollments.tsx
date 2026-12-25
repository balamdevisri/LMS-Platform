import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminUserEmail } from '@/utils/adminAuth';

interface EnrollmentRow {
  id: string;
  user_id?: string;
  user_name?: string;
  user_email?: string;
  course_id?: string;
  course_slug?: string;
  course_title?: string;
  status?: string;
  access_type?: string;
  amount?: number | null;
  coupon_code?: string | null;
  payment_id?: string | null;
  progress?: number;
  enrolled_at?: string;
}

const fmtDate = (v?: string) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

export const AdminEnrollments: React.FC = () => {
  const { user, userProfile } = useAuth();
  const isAdmin = isAdminUserEmail(user?.email) || userProfile?.role === 'admin';
  const [rows, setRows] = useState<EnrollmentRow[]>([]);
  const [unreadIds, setUnreadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!db || !isAdmin) { setLoading(false); return; }
    const unsubEnroll = onSnapshot(
      collection(db, 'enrollments'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as EnrollmentRow[];
        list.sort((a, b) => String(b.enrolled_at || '').localeCompare(String(a.enrolled_at || '')));
        setRows(list);
        setLoading(false);
      },
      (err) => { setError(err?.message || 'Failed to load enrollments. Check Firestore rules are published.'); setLoading(false); }
    );
    const unsubNotif = onSnapshot(
      collection(db, 'admin_notifications'),
      (snap) => setUnreadIds(snap.docs.filter((d) => (d.data() as any).read === false).map((d) => d.id)),
      () => setUnreadIds([])
    );
    return () => { unsubEnroll(); unsubNotif(); };
  }, [isAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.user_name, r.user_email, r.course_title, r.course_id, r.coupon_code]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [rows, search]);

  const totalRevenue = rows.reduce((sum, r) => sum + (typeof r.amount === 'number' ? r.amount : 0), 0);
  const paidCount = rows.filter((r) => r.access_type === 'PAID' || (r.amount ?? 0) > 0).length;
  const uniqueStudents = new Set(rows.map((r) => r.user_id || r.user_email).filter(Boolean)).size;

  const markAllRead = async () => {
    if (!db || unreadIds.length === 0) return;
    try {
      const batch = writeBatch(db);
      unreadIds.slice(0, 400).forEach((id) => batch.update(doc(db, 'admin_notifications', id), { read: true }));
      await batch.commit();
    } catch {
      await Promise.allSettled(unreadIds.map((id) => updateDoc(doc(db!, 'admin_notifications', id), { read: true })));
    }
  };

  if (!isAdmin) {
    return <div className="p-6 text-sm text-slate-600">Admin only. Sign in as admin@gmail.com to view enrolled students.</div>;
  }

  const card = (label: string, value: React.ReactNode) => (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <p className="text-[11px] font-bold uppercase text-slate-400">{label}</p>
      <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{value}</p>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6 text-slate-900 dark:text-slate-100">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Enrolled Students
            {unreadIds.length > 0 && (
              <span className="ml-3 align-middle text-xs font-black bg-rose-500 text-white px-2.5 py-1 rounded-full">
                {unreadIds.length} new
              </span>
            )}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Every student enrollment appears here live. New enrollments also show as a badge on the Enrollments menu.
          </p>
        </div>
        {unreadIds.length > 0 && (
          <button onClick={markAllRead} className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer">
            Mark all as read
          </button>
        )}
      </header>

      {error && <div className="p-4 rounded-2xl bg-rose-500/10 text-rose-600 text-sm">{error}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {card('Total Enrollments', rows.length)}
        {card('Unique Students', uniqueStudents)}
        {card('Paid Enrollments', paidCount)}
        {card('Collected (recorded)', `₹${totalRevenue.toLocaleString('en-IN')}`)}
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-extrabold">All enrollments</h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, email, course, coupon…"
            className="w-full sm:w-72 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
        </div>
        {loading ? (
          <p className="text-sm text-slate-400">Loading enrollments…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-400">No enrollments yet. When a student enrolls in a course, they will appear here automatically.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-slate-400 text-xs uppercase">
                  <th className="py-2 pr-3">Student</th><th className="pr-3">Course</th><th className="pr-3">Date</th>
                  <th className="pr-3">Amount</th><th className="pr-3">Coupon</th><th className="pr-3">Type</th><th>Progress</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const isNew = unreadIds.includes(r.id);
                  return (
                    <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800 align-top">
                      <td className="py-3 pr-3 font-semibold">
                        {r.user_name || r.user_email?.split('@')[0] || 'Student'}
                        {isNew && <span className="ml-2 text-[10px] font-black bg-rose-500 text-white px-1.5 py-0.5 rounded-full">NEW</span>}
                        <span className="block text-xs font-normal text-slate-400">{r.user_email || '—'}</span>
                      </td>
                      <td className="py-3 pr-3">{r.course_title || r.course_id || '—'}</td>
                      <td className="py-3 pr-3 text-slate-500 whitespace-nowrap">{fmtDate(r.enrolled_at)}</td>
                      <td className="py-3 pr-3 font-bold">{typeof r.amount === 'number' ? `₹${r.amount.toLocaleString('en-IN')}` : '—'}</td>
                      <td className="py-3 pr-3">{r.coupon_code ? <span className="font-mono text-xs bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">{r.coupon_code}</span> : '—'}</td>
                      <td className="py-3 pr-3">{r.access_type || ((r.amount ?? 0) > 0 ? 'PAID' : 'FREE')}</td>
                      <td className="py-3">{Math.round(Number(r.progress) || 0)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminEnrollments;
