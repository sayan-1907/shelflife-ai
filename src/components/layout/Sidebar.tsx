import {
  BarChart3,
  ChevronsUp,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  Leaf,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Tooltip } from '../ui/Tooltip';

export interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  badgeCount?: number;
}

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function useNavItems(): NavItem[] {
  const role = useStore((s) => s.role);
  const basketCount = useStore((s) => s.basket.length);
  const activeNgoId = useStore((s) => s.activeNgoId);
  const pendingNgoCount = useStore(
    (s) => s.donations.filter((d) => d.ngoId === activeNgoId && d.status === 'pending_pickup').length
  );

  const items: NavItem[] = [
    { to: '/', label: 'Dashboard', shortLabel: 'Stock', icon: LayoutDashboard },
    { to: '/fefo', label: 'FEFO Priority', shortLabel: 'FEFO', icon: ChevronsUp },
    {
      to: '/rescue',
      label: 'NGO Rescue Hub',
      shortLabel: 'Rescue',
      icon: HeartHandshake,
      badgeCount: basketCount > 0 ? basketCount : undefined,
    },
    { to: '/analytics', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  ];

  if (role === 'ngo') {
    items.push({
      to: '/ngo-inbox',
      label: 'NGO Inbox',
      shortLabel: 'Inbox',
      icon: Inbox,
      badgeCount: pendingNgoCount > 0 ? pendingNgoCount : undefined,
    });
  }

  return items;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const navItems = useNavItems();
  const storeName = useStore((s) => s.settings.storeName);
  const resetDemoData = useStore((s) => s.resetDemoData);

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'hidden md:flex md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white md:transition-[width] md:duration-150',
          collapsed ? 'md:w-[72px]' : 'md:w-[240px]'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-3.5">
          <div className={cn('flex items-center gap-2.5 overflow-hidden', collapsed && 'justify-center')}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Leaf className="h-5 w-5" aria-hidden="true" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900">ShelfLife AI</div>
                <div className="truncate text-[11px] text-slate-500">{storeName}</div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-slate-100 py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-1 p-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const link = (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                    collapsed && 'justify-center px-0',
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  )
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!collapsed && item.badgeCount !== undefined && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
              </NavLink>
            );

            return collapsed ? (
              <Tooltip key={item.to} content={item.label} side="right">
                {link}
              </Tooltip>
            ) : (
              link
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          {!collapsed ? (
            <div className="space-y-2.5 rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] leading-relaxed text-slate-600">
                Pre-seeded browser demo data. Persisted locally in your browser.
              </p>
              <button
                type="button"
                onClick={resetDemoData}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Demo Data
              </button>
            </div>
          ) : (
            <Tooltip content="Reset Demo Data" side="right">
              <button
                type="button"
                onClick={resetDemoData}
                aria-label="Reset Demo Data"
                className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </Tooltip>
          )}
        </div>
      </aside>

      {/* Mobile bottom tab bar (<768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-900'
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
              {item.badgeCount !== undefined && (
                <span className="absolute right-2 top-1.5 rounded-full bg-emerald-600 px-1.5 text-[10px] font-semibold text-white tabular-nums">
                  {item.badgeCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
