import React, { useEffect, useMemo, useState } from 'react';
import { GlobalTutor } from '@/components/tutor/GlobalTutor';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  EDITOR_ROUTE_SEGMENTS,
  LAB_NAV_BY_DOMAIN,
  type LabDomain,
} from '@/quantum/labRoutes';
import { useProgressOwner } from '@/quantum/progress';
import '@/quantum/tokens.css';

export const QuantumLabLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, loading } = useAuth();
  useProgressOwner(user?.uid, loading);

  const domain: LabDomain = location.pathname.includes('/electronics')
    ? 'electronics'
    : 'quantum';

  const isEditorPage = useMemo(
    () => EDITOR_ROUTE_SEGMENTS.some((seg) => location.pathname.includes(`/${seg}`)),
    [location.pathname]
  );

  // Editor pages collapse sidebar by default (64px); standard pages show 240px.
  const [collapsed, setCollapsed] = useState(isEditorPage);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setCollapsed(isEditorPage);
  }, [isEditorPage]);

  const sections = useMemo(() => {
    const base = LAB_NAV_BY_DOMAIN[domain];
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base
      .map((s) => ({
        ...s,
        items: s.items.filter((item) => item.label.toLowerCase().includes(q)),
      }))
      .filter((s) => s.items.length > 0);
  }, [domain, search]);

  const isActive = (to: string) =>
    location.pathname === to || location.pathname.startsWith(`${to}/`);

  const switchDomain = (next: LabDomain) => {
    if (next === domain) return;
    navigate(next === 'quantum' ? '/quantum-lab/quantum' : '/quantum-lab/electronics');
  };

  const renderSidebarContent = (onSelect?: () => void, isCollapsed = false) => (
    <div className="flex flex-col h-full font-sans">
      <nav aria-label={`${domain} lab navigation`} className="flex-1 overflow-y-auto p-2 space-y-4">
        {sections.length === 0 && !isCollapsed && (
          <p className="px-2 text-sm text-slate-600 dark:text-slate-400">No page with that name.</p>
        )}
        {sections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isCollapsed && (
              <div className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {section.title}
              </div>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onSelect}
                    title={isCollapsed ? item.label : undefined}
                    className={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isCollapsed ? 'justify-center' : ''
                    } ${
                      active
                        ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!onSelect && (
        <div className="p-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-full flex items-center justify-center gap-2 p-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  const initials = (userProfile?.name || user?.displayName || '').trim().slice(0, 1).toUpperCase();

  return (
    <div className="ql-root w-full min-h-screen flex flex-col bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100 font-sans">
      {/* One slim top bar (56px): logo, Quantum/Electronics switch, search, profile */}
      <header className="h-14 shrink-0 sticky top-0 z-40 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#050816] flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation drawer"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link
            to="/quantum-lab"
            className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            Kaizen<span className="text-cyan-600 dark:text-cyan-400">Q</span> Lab
          </Link>

          <div
            role="tablist"
            aria-label="Lab switcher"
            className="hidden sm:inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            {(['quantum', 'electronics'] as const).map((tab) => (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={domain === tab}
                onClick={() => switchDomain(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                  domain === tab
                    ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <div className="relative hidden md:block w-56">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                const first = sections[0]?.items[0];
                if (e.key === 'Enter' && search.trim() && first) {
                  navigate(first.to);
                  setSearch('');
                }
              }}
              placeholder="Search pages…"
              aria-label="Search current lab pages"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {user && (
            <Link
              to="/dashboard?tab=quantum-lab"
              className="hidden sm:inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Dashboard
            </Link>
          )}
          <Link
            to={user ? '/dashboard?tab=quantum-lab' : '/auth/login'}
            aria-label={user ? 'Open student dashboard' : 'Sign in'}
            className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-500"
          >
            {initials || <User className="w-4 h-4" />}
          </Link>
        </div>
      </header>

      {/* Body: Left sidebar (240px / 64px) + Main canvas */}
      <div className="flex flex-1 min-h-0">
        <aside
          className={`hidden lg:block shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#050816] transition-[width] duration-150 ${
            collapsed ? 'w-16' : 'w-60'
          }`}
        >
          <div className="sticky top-14 h-[calc(100vh-56px)]">
            {renderSidebarContent(undefined, collapsed)}
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-60 max-w-[80vw] h-full bg-white dark:bg-[#050816] border-r border-slate-200 dark:border-slate-800 flex flex-col">
              <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-sm font-semibold">
                  Kaizen<span className="text-cyan-600 dark:text-cyan-400">Q</span> Lab
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation drawer"
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-2 border-b border-slate-200 dark:border-slate-800 flex gap-2">
                {(['quantum', 'electronics'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      switchDomain(tab);
                      setMobileOpen(false);
                    }}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                      domain === tab
                        ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              {renderSidebarContent(() => setMobileOpen(false), false)}
            </aside>
          </div>
        )}

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
      <GlobalTutor />
    </div>
  );
};

export default QuantumLabLayout;
