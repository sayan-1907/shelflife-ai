import { AlertTriangle, ShieldCheck } from 'lucide-react';
import type { Risk } from '../../domain/types';
import { cn } from '../../utils/cn';

export interface RiskChipProps {
  risk: Risk;
  atRiskQty: number;
  isExpired?: boolean;
}

export function RiskChip({ risk, atRiskQty, isExpired = false }: RiskChipProps) {
  if (isExpired) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
        Quarantined
      </span>
    );
  }

  if (atRiskQty <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        On track
      </span>
    );
  }

  const tone =
    risk === 'high'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : risk === 'medium'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-slate-200 bg-slate-50 text-slate-700';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums',
        tone
      )}
    >
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      Predicted waste: {atRiskQty} {atRiskQty === 1 ? 'unit' : 'units'}
    </span>
  );
}
