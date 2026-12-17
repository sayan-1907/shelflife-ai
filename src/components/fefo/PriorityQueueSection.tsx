import { ChevronsUp, SlidersHorizontal } from 'lucide-react';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { formatCurrencyPrecise } from '../../config/locale';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { CategoryTile } from '../ui/CategoryTile';
import { EmptyState } from '../ui/EmptyState';
import { RiskChip } from '../ui/RiskChip';
import { StatusBadge } from '../ui/StatusBadge';

export interface PriorityQueueSectionProps {
  items: EnrichedBatch[];
  selectedBatchId: string | null;
  onSelectBatch: (batchId: string) => void;
}

export function PriorityQueueSection({
  items,
  selectedBatchId,
  onSelectBatch,
}: PriorityQueueSectionProps) {
  const toggleFrontShelf = useStore((s) => s.toggleFrontShelf);
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ChevronsUp className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            FEFO Priority Queue (Push to Front)
          </h2>
        </div>
        <Badge variant="amber" className="tabular-nums">
          {items.length} {items.length === 1 ? 'batch' : 'batches'}
        </Badge>
      </CardHeader>

      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={<ChevronsUp className="h-5 w-5" />}
            title="No batches in Push to Front window"
            description="Batches approaching their category push window will appear here ranked by urgency."
            className="py-8"
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((item, idx) => {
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
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 tabular-nums">
                      {idx + 1}
                    </span>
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
                        {item.batch.discountPct > 0 && (
                          <Badge variant="emerald">-{item.batch.discountPct}%</Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 tabular-nums">
                        <span>{item.batch.quantity} units</span>
                        <span>·</span>
                        <span>{item.batch.zone}</span>
                        <span>·</span>
                        <span>{CATEGORY_PROFILES[item.product.category].shortLabel}</span>
                        <span>·</span>
                        <span>{formatCurrencyPrecise(item.currentPrice, localeConfig)}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={item.status} daysLeft={item.daysLeft} compact />
                        <RiskChip risk={item.risk} atRiskQty={item.atRiskQty} />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      variant={item.batch.frontShelf ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => toggleFrontShelf(item.batch.id)}
                      aria-pressed={item.batch.frontShelf}
                    >
                      <ChevronsUp className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.batch.frontShelf ? 'On Front Shelf' : 'Move to Front'}
                    </Button>
                    <Button
                      variant={isSelected ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => onSelectBatch(item.batch.id)}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      {isSelected ? 'Simulating' : 'Simulate'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
