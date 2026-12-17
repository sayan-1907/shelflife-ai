import { AlertTriangle, ArrowRightLeft, CheckCircle2 } from 'lucide-react';
import type { BatchConflict } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';

export interface BatchConflictsSectionProps {
  conflicts: BatchConflict[];
  onSelectBatch: (batchId: string) => void;
}

export function BatchConflictsSection({
  conflicts,
  onSelectBatch,
}: BatchConflictsSectionProps) {
  const pullForwardBatch = useStore((s) => s.pullForwardBatch);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">FEFO Batch Conflicts</h2>
        </div>
        <Badge variant={conflicts.length > 0 ? 'amber' : 'emerald'} className="tabular-nums">
          {conflicts.length} {conflicts.length === 1 ? 'conflict' : 'conflicts'}
        </Badge>
      </CardHeader>

      <CardContent>
        {conflicts.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>All multi-batch SKUs follow FEFO front-shelf order.</span>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {conflicts.map((c) => {
              const earlierDayWord = c.earlierDaysLeft === 1 ? 'day' : 'days';
              const laterDayWord = c.laterDaysLeft === 1 ? 'day' : 'days';
              return (
                <li
                  key={c.sku}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <div className="text-sm">
                      <div className="font-semibold text-slate-900">{c.productName}</div>
                      <p className="mt-0.5 text-xs text-slate-700 tabular-nums">
                        Batch <code className="font-mono font-semibold">{c.earlierBatch.batchCode}</code>{' '}
                        expires in {c.earlierDaysLeft} {earlierDayWord}: pull forward ahead of Batch{' '}
                        <code className="font-mono font-semibold">{c.laterBatch.batchCode}</code>{' '}
                        expiring in {c.laterDaysLeft} {laterDayWord}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSelectBatch(c.earlierBatch.id)}
                    >
                      Simulate
                    </Button>
                    <Button
                      variant="amber"
                      size="sm"
                      onClick={() => pullForwardBatch(c.earlierBatch.id, c.laterBatch.id)}
                    >
                      Pull forward {c.earlierBatch.batchCode}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
