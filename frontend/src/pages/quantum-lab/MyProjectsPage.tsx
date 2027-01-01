import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, FolderKanban, Globe, Lock, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';
import {
  deleteLabProject,
  listLabProjects,
  saveLabProject,
  updateLabProject,
  type LabProjectRecord,
} from '@/services/labProjectService';
import { encodeCircuitParam } from '@/quantum/share';
import { SCHEMATIC_STORAGE_KEY } from '@/pages/electronics/CircuitDesignerPage';

export const MyProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<LabProjectRecord[]>([]);
  const [source, setSource] = useState<'firestore' | 'local'>('local');
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState('');

  const load = async () => {
    setLoading(true);
    const res = await listLabProjects();
    setProjects(res.items);
    setSource(res.source);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const saveCurrentSchematic = async () => {
    let data: Record<string, unknown> = { components: [], wires: [] };
    try {
      const raw = localStorage.getItem(SCHEMATIC_STORAGE_KEY);
      if (raw) data = JSON.parse(raw) as Record<string, unknown>;
    } catch {}
    try {
      await saveLabProject({ title: newTitle.trim() || `Schematic ${projects.length + 1}`, type: 'schematic', data });
      setNewTitle(''); toast.success('Current schematic saved.'); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Project save failed. Please try again.'); }
  };

  /** Run a change, then reload. Failures are shown, never swallowed. */
  const change = async (work: () => Promise<unknown>, failed: string) => {
    try {
      await work();
    } catch {
      toast.error(failed);
    }
    await load();
  };

  const handleDuplicate = (proj: LabProjectRecord) =>
    change(
      () => saveLabProject({ title: `${proj.title} (Copy)`, type: proj.type, data: proj.data }),
      'The project could not be duplicated. Please try again.'
    );

  const handleToggleShare = (proj: LabProjectRecord) =>
    change(
      () => updateLabProject(proj, { isPublic: !proj.isPublic }),
      'The sharing setting could not be changed. Please try again.'
    );

  const handleDelete = (proj: LabProjectRecord) => {
    if (!window.confirm(`Delete project "${proj.title}"? This cannot be undone.`)) return;
    void change(() => deleteLabProject(proj), 'The project could not be deleted. Please try again.');
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-5xl">
      <SEOHead title="My Lab Projects | KaizenQ" description="Manage saved Quantum and Electronics lab workspaces." />

      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-indigo-600 dark:text-cyan-400" />
            My Lab Projects
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 font-mono">
            {source === 'firestore' ? 'Saved in your account.' : 'Saved in this browser only. Sign in to keep projects in your account.'}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Link to="/quantum-lab/quantum/circuit-studio" className="ql-btn ql-btn-primary ql-focus px-3 py-2 text-xs">
          <Plus className="w-3.5 h-3.5" /> New quantum circuit
        </Link>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Schematic name"
          aria-label="Schematic name"
          className="ql-focus flex-1 min-w-[180px] max-w-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-xs"
        />
        <button type="button" onClick={saveCurrentSchematic} className="ql-btn ql-btn-surface ql-focus px-3 py-2 text-xs">
          <Plus className="w-3.5 h-3.5" /> Save open schematic
        </button>
      </div>

      {loading ? (
        <p className="text-xs font-mono text-slate-500">Loading projects…</p>
      ) : projects.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
          <p className="text-sm font-semibold">No saved projects yet</p>
          <p className="text-xs text-slate-500">Build a circuit in Circuit Studio and choose Save, or save the schematic you have open.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => {
            const qData = p.type === 'quantum' ? (p.data as { bits?: number[]; steps?: any[] }) : null;
            const openHref =
              p.type === 'quantum' && qData?.bits && qData?.steps
                ? `/quantum-lab/quantum/circuit-studio?c=${encodeURIComponent(encodeCircuitParam(qData.bits, qData.steps))}&project=${encodeURIComponent(p.id)}`
                : '/quantum-lab/electronics/circuit-designer';
            return (
              <div key={p.id} className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/55 dark:bg-slate-950/40 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-heading text-sm font-bold">{p.title}</div>
                    <div className="text-[11px] font-mono text-slate-500 capitalize">
                      {p.type} • v{p.version} • {new Date(p.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleShare(p)}
                    title={p.isPublic ? 'Public read-only' : 'Private'}
                    className="ql-btn ql-btn-surface ql-focus p-1.5 text-[10px]"
                  >
                    {p.isPublic ? <Globe className="w-3.5 h-3.5 text-emerald-500" /> : <Lock className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={openHref} className="ql-btn ql-btn-primary ql-focus px-3 py-1 text-[11px]">
                    Open
                  </Link>
                  <button type="button" onClick={() => handleDuplicate(p)} className="ql-btn ql-btn-surface ql-focus px-2.5 py-1 text-[11px]">
                    <Copy className="w-3 h-3" /> Duplicate
                  </button>
                  <button type="button" onClick={() => handleDelete(p)} className="ql-btn ql-btn-surface ql-focus px-2.5 py-1 text-[11px] text-rose-500">
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyProjectsPage;
