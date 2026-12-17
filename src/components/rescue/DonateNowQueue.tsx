import { HeartHandshake, PlusCircle } from 'lucide-react';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { CategoryTile } from '../ui/CategoryTile';
import { EmptyState } from '../ui/EmptyState';
import { StatusBadge } from '../ui/StatusBadge';

export interface DonateNowQueueProps {
  items: EnrichedBatch[];
}

export function DonateNowQueue({ items }: DonateNowQueueProps) {
  const basket = useStore((s) => s.basket);
  const addToBasket = useStore((s) => s.addToBasket);

  const basketMap = new Map(basket.map((l) => [l.batchId, l.quantity]));
  const hasRemaining = items.some((item) => (basketMap.get(item.batch.id) ?? 0) < item.batch.quantity);

  const handleAddAll = () => {
    for (const item of items) {
      const inBasket = basketMap.get(item.batch.id) ?? 0;
      const remaining = item.batch.quantity - inBasket;
      if (remaining > 0) {
        addToBasket(item.batch.id, remaining);
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Donate Now Queue</h2>
          <Badge variant="orange" className="tabular-nums">
            {items.length}
          </Badge>
        </div>
        {items.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            disabled={!hasRemaining}
            onClick={handleAddAll}
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Add all
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {items.length === 0 ? (
          <EmptyState
            icon={<HeartHandshake className="h-5 w-5" />}
            title="No batches in Donate Now window"
            description="Items entering their category rescue window will appear here ready for NGO pickup."
            className="py-8"
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const inBasket = basketMap.get(item.batch.id) ?? 0;
              const remaining = Math.max(0, item.batch.quantity - inBasket);
              return (
                <div
                  key={item.batch.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CategoryTile
                      category={item.product.category}
                      imageUrl={item.product.imageUrl}
                      alt={item.product.name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900">
                        {item.product.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                        <span>{item.batch.quantity} units</span>
                        <span>·</span>
                        <span>{CATEGORY_PROFILES[item.product.category].shortLabel}</span>
                        <span>·</span>
                        <StatusBadge status={item.status} daysLeft={item.daysLeft} compact />
                      </div>
                    </div>
                  </div>

                  <Button
                    variant={remaining === 0 ? 'ghost' : 'outline'}
                    size="sm"
                    disabled={remaining === 0}
                    onClick={() => addToBasket(item.batch.id, remaining)}
                  >
                    {remaining === 0 ? `All in basket (${inBasket})` : 'Add to basket'}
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
