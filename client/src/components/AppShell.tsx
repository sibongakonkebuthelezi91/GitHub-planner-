import React, { useState } from 'react';
import {
  CalendarRange,
  Database,
  GitBranch,
  LayoutDashboard,
  Menu,
  Settings,
  Webhook,
  X,
} from 'lucide-react';
import type { NavKey } from '../types';

export interface NavItemConfig {
  key: NavKey;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    breadcrumb: 'Workspace / Overview',
    icon: LayoutDashboard,
  },
  {
    key: 'sprints',
    label: 'Sprint calendar',
    breadcrumb: 'Workspace / Sprint calendar',
    icon: CalendarRange,
  },
  {
    key: 'repositories',
    label: 'Repositories',
    breadcrumb: 'Workspace / Repositories & containers',
    icon: GitBranch,
  },
  {
    key: 'rag',
    label: 'RAG & vectors',
    breadcrumb: 'Workspace / RAG & vector docs',
    icon: Database,
  },
  {
    key: 'webhooks',
    label: 'Webhooks',
    breadcrumb: 'Workspace / Webhooks & integrations',
    icon: Webhook,
  },
  {
    key: 'settings',
    label: 'Settings',
    breadcrumb: 'Workspace / Settings',
    icon: Settings,
  },
];

interface AppShellProps {
  activeNav: NavKey;
  onSelectNav: (key: NavKey) => void;
  apiOnline: boolean;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeNav,
  onSelectNav,
  apiOnline,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = NAV_ITEMS.find((n) => n.key === activeNav) ?? NAV_ITEMS[0];

  const handleSelect = (key: NavKey) => {
    onSelectNav(key);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F131F]">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#232A3D] px-5">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6366F1] shadow-sm shadow-[#6366F1]/40">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4 text-white"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 6h16" />
              <path d="M4 12h10" />
              <path d="M4 18h14" />
              <circle cx="19" cy="12" r="2" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-white">
            Planner
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1 text-slate-400 hover:bg-[#232A3D] hover:text-white lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Unified 6-item Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.key === activeNav;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelect(item.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#6366F1]/15 text-white ring-1 ring-inset ring-[#6366F1]/30'
                  : 'text-slate-400 hover:bg-[#131826] hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? 'text-[#818CF8]' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom User Profile Badge */}
      <div className="shrink-0 border-t border-[#232A3D] p-3">
        <div className="flex items-center gap-3 rounded-xl border border-[#232A3D] bg-[#131826] px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/20 text-xs font-semibold text-[#A5B4FC] ring-1 ring-inset ring-[#6366F1]/35">
            SB
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">Sibongakonke B.</p>
            <p className="truncate text-xs text-slate-400">Owner</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0E17] text-slate-100">
      {/* Desktop Fixed Sidebar (240px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] border-r border-[#232A3D] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-[260px] max-w-[85vw] border-r border-[#232A3D] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex min-h-screen flex-col lg:pl-[240px]">
        {/* Top Bar / Breadcrumb Header */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[#232A3D] bg-[#0F131F]/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-[#232A3D] bg-[#131826] p-2 text-slate-300 hover:text-white lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-sm font-medium text-slate-400">
              {current.breadcrumb.split(' / ')[0]}
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-slate-100">{current.breadcrumb.split(' / ')[1]}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-full border border-[#232A3D] bg-[#131826] px-2.5 py-1 text-xs">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiOnline ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
              }`}
            />
            <span className="hidden font-mono text-slate-300 sm:inline">
              {apiOnline ? 'API live' : 'Checking API'}
            </span>
          </div>
        </header>

        {/* Active View Surface */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
};
