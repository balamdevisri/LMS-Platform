import React, { useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  Atom,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Maximize2,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { LAB_BREADCRUMB_LABELS, LAB_NAV_SECTIONS } from '@/quantum/labRoutes';
import '@/quantum/tokens.css';

export const QuantumLabLayout: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    return parts.map((segment, idx) => ({
      segment,
      label: LAB_BREADCRUMB_LABELS[segment] || segment,
      to: '/' + parts.slice(0, idx + 1).join('/'),
    }));
  }, [location.pathname]);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return LAB_NAV_SECTIONS;
    return LAB_NAV_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          section.title.toLowerCase().includes(q)
      ),
    })).filter((s) => s.items.length > 0);
  }, [search]);

  const isActive = (to: string) => {
    if (to === '/quantum-lab') return location.pathname === '/quantum-lab';
    if (to === '/quantum-lab/quantum') return location.pathname === '/quantum-lab/quantum';
    if (to === '/quantum-lab/electronics') return location.pathname === '/quantum-lab/electronics';
    return location.pathname === to || location.pathname.startsWith(to + '/');
  };

  const renderNav = (onSelect?: () => void, isCollapsed = false) => (
    <div className="flex flex-col h-full">
      {/* Lab Brand Row */}
      <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-slate-200/60 dark:border-slate-800/70">
        <Link
          to="/quantum-lab"
          onClick={onSelect}
          className="ql-focus flex items-center gap-2 min-w-0"
        >
          <span className="p-1.5 rounded-lg bg-indigo-500/10 dark:bg-cyan-500/15 text-indigo-600 dark:text-cyan-300 border border-indigo-400/25 dark:border-cyan-400/25 shrink-0">
            <Atom className="w-4 h-4" />
          </span>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="font-heading text-xs font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                Quantum &amp; Electronics
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                KaizenQ Lab Suite
              </div>
            </div>
          )}
        </Link>
        {onSelect ? (
          <button
            type="button"
            onClick={onSelect}
            aria-label="Close lab menu"
            className="ql-focus p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="ql-focus p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Quick Filter */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-1">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Jump to lab or tool…"
              aria-label="Search Quantum & Electronics Lab pages"
              className="ql-focus w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
            />
          </div>
        </div>
      )}

      {/* Navigation Sections */}
      <nav aria-label="Quantum & Electronics Lab Navigation" className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
        {filteredSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isCollapsed && (
              <div className="px-2.5 text-[10px] font-heading font-bold uppercase tracking-[0.09em] text-slate-500 dark:text-slate-400">
                {section.title}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onSelect}
                    title={isCollapsed ? item.label : undefined}
                    className={`ql-focus flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-indigo-600/12 dark:bg-cyan-500/15 text-indigo-700 dark:text-cyan-300 font-semibold border border-indigo-400/30 dark:border-cyan-400/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5 border border-transparent'
                    } ${isCollapsed ? 'justify-center px-1.5' : ''}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}
                    {!isCollapsed && item.badge && (
                      <span className="px-1.5 py-0 rounded-full text-[9px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/30">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Dashboard Shortcut */}
      {user && (
        <div className="p-2 border-t border-slate-200/60 dark:border-slate-800/70">
          <Link
            to="/dashboard"
            onClick={onSelect}
            title={isCollapsed ? 'Student Dashboard' : undefined}
            className={`ql-focus flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5 ${
              isCollapsed ? 'justify-center' : ''
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
            {!isCollapsed && <span>Back to Dashboard</span>}
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <div className="ql-root ql-stage-bg w-full min-h-screen flex font-sans antialiased overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200/60 dark:border-slate-800/70 bg-white/50 dark:bg-[#050816]/60 transition-[width] duration-200 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNav(undefined, collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white dark:bg-[#070b1a] border-r border-slate-200 dark:border-slate-800 shadow-2xl z-10">
            {renderNav(() => setMobileOpen(false), false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Sub-Header */}
        <div className="px-3 sm:px-6 lg:px-8 py-2.5 border-b border-slate-200/60 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open Quantum & Electronics Lab menu"
              className="lg:hidden ql-btn ql-btn-surface ql-focus p-1.5"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs overflow-x-auto whitespace-nowrap">
              {breadcrumbs.map((bc, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={bc.to}>
                    {idx > 0 && <span className="text-slate-400">/</span>}
                    {isLast ? (
                      <span className="font-heading font-bold text-slate-900 dark:text-white">
                        {bc.label}
                      </span>
                    ) : (
                      <Link
                        to={bc.to}
                        className="ql-focus text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-300"
                      >
                        {bc.label}
                      </Link>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/quantum-lab/3d"
              className="ql-btn ql-btn-surface ql-focus px-2.5 py-1 text-[11px]"
            >
              <Maximize2 className="w-3 h-3" />
              <span className="hidden sm:inline">Full 3D</span>
            </Link>
          </div>
        </div>

        {/* Route Content */}
        <div className="flex-1 min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default QuantumLabLayout;
