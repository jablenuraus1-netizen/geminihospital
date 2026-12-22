import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Bell, ChevronDown, ChevronRight, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { NAV_ITEMS } from '../../lib/constants';
import { useAuthStore } from '../../store/auth.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
import { Button, Input } from '../ui/Primitives';

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { darkMode, toggleDarkMode } = useUiStore();
  const { hasRole } = usePermission();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Scroll main pane back to top whenever route changes
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  // Auto-expand the group containing the active route
  useEffect(() => {
    const active = NAV_ITEMS.find((i) => i.to === location.pathname);
    if (active) {
      setCollapsed((prev) => ({ ...prev, [active.group]: false }));
    }
  }, [location.pathname]);

  const groups = Array.from(new Set(NAV_ITEMS.map((i) => i.group)));
  const q = navFilter.trim().toLowerCase();

  const toggleGroup = (g: string) => setCollapsed((prev) => ({ ...prev, [g]: !prev[g] }));

  const renderLinks = () => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={navFilter}
            onChange={(e) => setNavFilter(e.target.value)}
            placeholder="Filter modules..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-2">
        {groups.map((group) => {
          const visible = NAV_ITEMS.filter(
            (i) =>
              i.group === group &&
              (!i.roles || hasRole(...i.roles)) &&
              (!q || i.label.toLowerCase().includes(q) || group.toLowerCase().includes(q)),
          );
          if (visible.length === 0) return null;
          const isClosed = !q && Boolean(collapsed[group]);
          return (
            <div key={group} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <span>{group}</span>
                {isClosed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
              {!isClosed && (
                <div className="space-y-0.5 pl-1">
                  {visible.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `block rounded-lg px-3 py-1.5 text-sm font-medium transition truncate ${
                          isActive
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Fixed Independent-Scroll Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col shrink-0 h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">Evercare HMS</p>
            <p className="text-[11px] text-slate-500">All 86 Modules Live</p>
          </div>
        </div>
        <div className="flex-1 min-h-0">{renderLinks()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col h-full bg-white dark:bg-slate-900 shadow-xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4">
              <span className="font-bold">Evercare HMS</span>
              <Button variant="ghost" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></Button>
            </div>
            <div className="flex-1 min-h-0">{renderLinks()}</div>
          </aside>
        </div>
      )}

      {/* Main Scroll Pane */}
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        <header className="shrink-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 md:px-6">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <Button variant="ghost" className="md:hidden p-2" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <div className="relative hidden sm:block w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input placeholder="Quick search patients, staff, records..." className="pl-9" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={toggleDarkMode} aria-label="Toggle theme">
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" onClick={() => navigate('/notifications')} aria-label="Notifications"><Bell className="h-4 w-4" /></Button>
            <div className="hidden sm:block text-right px-2">
              <p className="text-xs font-semibold">{user?.firstName} {user?.lastName}</p>
              <p className="text-[11px] text-emerald-600">{user?.roles[0]}</p>
            </div>
            <Button variant="secondary" onClick={() => { logout(); navigate('/login'); }} title="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main ref={mainRef} className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
