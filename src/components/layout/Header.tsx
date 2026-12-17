import { Plus, Settings, Store, Users } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  onOpenScanner: () => void;
  onOpenSettings: () => void;
}

export function Header({ title, subtitle, onOpenScanner, onOpenSettings }: HeaderProps) {
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const storeName = useStore((s) => s.settings.storeName);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-semibold text-slate-900 md:text-xl">{title}</h1>
            <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex">
              {storeName}
            </span>
          </div>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Demo Role Switch */}
          <div
            role="group"
            aria-label="Demo persona switch"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              onClick={() => setRole('store')}
              aria-pressed={role === 'store'}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                role === 'store'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Store Manager</span>
              <span className="sm:hidden">Store</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('ngo')}
              aria-pressed={role === 'ngo'}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                role === 'ngo'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">NGO Coordinator (demo)</span>
              <span className="sm:hidden">NGO</span>
            </button>
          </div>

          <Button
            variant="primary"
            size="md"
            onClick={onOpenScanner}
            className="min-h-[40px]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Scan / Add Food</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
