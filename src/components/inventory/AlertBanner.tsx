import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface AlertBannerProps {
  batchCount: number;
  totalUnits: number;
}

export function AlertBanner({ batchCount, totalUnits }: AlertBannerProps) {
  if (batchCount <= 0) return null;

  const batchWord = batchCount === 1 ? 'batch' : 'batches';
  const unitWord = totalUnits === 1 ? 'unit' : 'units';

  return (
    <div
      role="region"
      aria-label="Urgent expiry alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-orange-950 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium tabular-nums">
          <strong>
            {batchCount} {batchWord} ({totalUnits} {unitWord})
          </strong>{' '}
          expire in 3–5 days (donate or discount before the 2-day disposal cutoff)
        </p>
      </div>
      <Link
        to="/rescue"
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
      >
        <span>Review NGO Queue</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
