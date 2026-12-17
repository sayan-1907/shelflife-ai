import { Ban, ChevronsUp, HeartHandshake, Leaf } from 'lucide-react';
import {
  formatDaysLeftLabel,
  RESCUE_WINDOW_TOOLTIP,
  STATUS_META,
} from '../../domain/status';
import type { Status } from '../../domain/types';
import { cn } from '../../utils/cn';
import { Tooltip } from './Tooltip';

export interface StatusBadgeProps {
  status: Status;
  daysLeft?: number;
  compact?: boolean;
}

const STATUS_STYLE: Record<
  Status,
  {
    bg: string;
    Icon: typeof Leaf;
  }
> = {
  fresh: {
    bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: Leaf,
  },
  push_to_front: {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: ChevronsUp,
  },
  donate_now: {
    bg: 'bg-orange-50 text-orange-800 border-orange-200',
    Icon: HeartHandshake,
  },
  expired: {
    bg: 'bg-slate-100 text-slate-700 border-slate-300',
    Icon: Ban,
  },
};

export function StatusBadge({ status, daysLeft, compact = false }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const { bg, Icon } = STATUS_STYLE[status];

  const badge = (
    <span
      tabIndex={0}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
        bg
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
      {typeof daysLeft === 'number' && (
        <span className="opacity-80 tabular-nums">· {formatDaysLeftLabel(daysLeft)}</span>
      )}
    </span>
  );

  const tooltipText =
    status === 'push_to_front' || status === 'donate_now'
      ? `${meta.tooltip} ${RESCUE_WINDOW_TOOLTIP}`
      : meta.tooltip;

  return <Tooltip content={tooltipText}>{badge}</Tooltip>;
}
