import { Radar, SlidersHorizontal } from 'lucide-react';
import type { EnrichedBatch } from '../../domain/types';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { CategoryTile } from '../ui/CategoryTile';
import { EmptyState } from '../ui/EmptyState';
import { RiskChip } from '../ui/RiskChip';
import { StatusBadge } from '../ui/StatusBadge';

export interface EarlyWarningSectionProps {
  items: EnrichedBatch[];
  selectedBatchId: string | null;
  onSelectBatch: (batchId: string) => void;
}

export function EarlyWarningSection({
  items,
  selectedBatchId,
  onSelectBatch,
}: EarlyWarningSectionProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Radar className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Early Warning (Fresh Stock at Predicted Risk)
          </h2>
        </div>
        <Badge variant={items.length > 0 ? 'amber' : 'emerald'} className="tabular-nums">
          {items.length} {items.length === 1 ? 'batch' : 'batches'}
        </Badge>
      </CardHeader>

      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={<Radar className="h-5 w-5" />}
            title="No early-warning overstock"
            description="All Fresh batches are projected to clear at normal daily sales velocity."
            className="py-8"
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const isSelected = selectedBatchId === item.batch.id;
              return (
                <div
                  key={item.batch.id}
                  className={cn(
                    'flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center',
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50/70'
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <CategoryTile
                      category={item.product.category}
                      imageUrl={item.product.imageUrl}
                      alt={item.product.name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{item.product.name}</span>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                          {item.batch.batchCode}
                        </code>
                      </div>
                      <div className="mt-1 text-xs text-slate-600 tabular-nums">
                        {item.batch.quantity} units on hand · Avg {item.product.avgDailySales}/day
                        sales · Projected to sell {Math.round(item.sellable)} units before expiry
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={item.status} daysLeft={item.daysLeft} compact />
                        <RiskChip risk={item.risk} atRiskQty={item.atRiskQty} />
                      </div>
                    </div>
                  </div>

                  <Button
                    variant={isSelected ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => onSelectBatch(item.batch.id)}
                    className="shrink-0"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    {isSelected ? 'Simulating' : 'Inspect curve'}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
