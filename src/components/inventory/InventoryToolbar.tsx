import { Search, X } from 'lucide-react';
import { CATEGORY_LIST, CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { STATUS_META } from '../../domain/status';
import type { Category, Status } from '../../domain/types';
import { cn } from '../../utils/cn';

export type SortOption = 'fefo' | 'predicted_waste' | 'value_at_risk';

export interface InventoryToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  categoryFilter: Category | 'all';
  onCategoryChange: (value: Category | 'all') => void;
  statusFilter: Status | 'all';
  onStatusChange: (value: Status | 'all') => void;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
  totalCount: number;
  filteredCount: number;
}

const STATUS_FILTERS: Array<{ value: Status | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'fresh', label: STATUS_META.fresh.shortLabel },
  { value: 'push_to_front', label: STATUS_META.push_to_front.shortLabel },
  { value: 'donate_now', label: STATUS_META.donate_now.shortLabel },
  { value: 'expired', label: STATUS_META.expired.shortLabel },
];

export function InventoryToolbar({
  search,
  onSearchChange,
  categoryFilter,
  onCategoryChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
  totalCount,
  filteredCount,
}: InventoryToolbarProps) {
  return (
    <section
      aria-label="Inventory filters"
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search product, brand, batch ID, or zone..."
            aria-label="Search inventory"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <span className="text-xs text-slate-500 tabular-nums">
            Showing <strong className="text-slate-800">{filteredCount}</strong> of {totalCount}{' '}
            batches
          </span>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span className="hidden sm:inline">Sort</span>
            <select
              aria-label="Sort inventory"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="fefo">Soonest expiry (FEFO)</option>
              <option value="predicted_waste">Highest predicted waste</option>
              <option value="value_at_risk">Highest value at risk</option>
            </select>
          </label>
        </div>
      </div>

      {/* Category chips */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Category
        </span>
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          aria-pressed={categoryFilter === 'all'}
          className={cn(
            'min-h-[44px] md:min-h-[34px] rounded-full border px-3 text-xs font-medium transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
            categoryFilter === 'all'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          )}
        >
          All
        </button>
        {CATEGORY_LIST.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              aria-pressed={active}
              className={cn(
                'min-h-[44px] md:min-h-[34px] rounded-full border px-3 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                active
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              {CATEGORY_PROFILES[cat].shortLabel}
            </button>
          );
        })}
      </div>

      {/* Status chips */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Status
        </span>
        {STATUS_FILTERS.map((opt) => {
          const active = statusFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onStatusChange(opt.value)}
              aria-pressed={active}
              className={cn(
                'min-h-[44px] md:min-h-[34px] rounded-full border px-3 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                active
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
