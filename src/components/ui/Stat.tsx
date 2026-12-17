import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Card } from './Card';

export interface StatProps {
  label: string;
  value: string | number;
  subline?: ReactNode;
  icon?: ReactNode;
  accent?: 'slate' | 'emerald' | 'amber' | 'orange';
  action?: ReactNode;
  className?: string;
}

const ACCENT_ICON_CLASSES: Record<NonNullable<StatProps['accent']>, string> = {
  slate: 'bg-slate-100 text-slate-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  orange: 'bg-orange-50 text-orange-700',
};

const ACCENT_VALUE_CLASSES: Record<NonNullable<StatProps['accent']>, string> = {
  slate: 'text-slate-900',
  emerald: 'text-emerald-700',
  amber: 'text-amber-700',
  orange: 'text-orange-700',
};

export function Stat({
  label,
  value,
  subline,
  icon,
  accent = 'slate',
  action,
  className,
}: StatProps) {
  return (
    <Card className={cn('p-4 md:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <span>{label}</span>
          {action}
        </div>
        {icon && (
          <div
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
              ACCENT_ICON_CLASSES[accent]
            )}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>
      <div
        className={cn(
          'mt-2 text-2xl font-semibold tracking-tight tabular-nums md:text-[28px] md:leading-8',
          ACCENT_VALUE_CLASSES[accent]
        )}
      >
        {value}
      </div>
      {subline && <div className="mt-1.5 text-xs text-slate-600 tabular-nums">{subline}</div>}
    </Card>
  );
}
