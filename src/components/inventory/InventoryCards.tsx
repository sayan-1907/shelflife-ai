import { format, parseISO } from 'date-fns';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { formatCurrencyPrecise } from '../../config/locale';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { CategoryTile } from '../ui/CategoryTile';
import { RiskChip } from '../ui/RiskChip';
import { StatusBadge } from '../ui/StatusBadge';
import { BatchActions } from './BatchActions';

export interface InventoryCardsProps {
  items: EnrichedBatch[];
  onRecordSale: (item: EnrichedBatch) => void;
  onOpenDiscount: (item: EnrichedBatch) => void;
  onOpenDispose: (item: EnrichedBatch) => void;
}

export function InventoryCards({
  items,
  onRecordSale,
  onOpenDiscount,
  onOpenDispose,
}: InventoryCardsProps) {
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <div className="space-y-3 md:hidden">
      {items.map((item) => {
        const isExpired = item.status === 'expired';
        const formattedDate = format(parseISO(item.batch.expiryDate), 'dd MMM yyyy');
        return (
          <Card
            key={item.batch.id}
            className={cn(
              'p-4',
              isExpired && 'expired-hatch bg-slate-50/70 text-slate-500'
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <CategoryTile
                  category={item.product.category}
                  imageUrl={item.product.imageUrl}
                  alt={item.product.name}
                />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900">{item.product.name}</div>
                  <div className="text-xs text-slate-500">
                    {item.product.brand} · {CATEGORY_PROFILES[item.product.category].shortLabel}
                  </div>
                </div>
              </div>
              <div className="text-right tabular-nums">
                {item.batch.discountPct > 0 ? (
                  <>
                    <div className="text-sm font-semibold text-emerald-700">
                      {formatCurrencyPrecise(item.currentPrice, localeConfig)}
                    </div>
                    <div className="text-xs text-slate-400 line-through">
                      {formatCurrencyPrecise(item.product.price, localeConfig)}
                    </div>
                  </>
                ) : (
                  <div className="text-sm font-semibold text-slate-900">
                    {formatCurrencyPrecise(item.product.price, localeConfig)}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={item.status} daysLeft={item.daysLeft} />
              <RiskChip risk={item.risk} atRiskQty={item.atRiskQty} isExpired={isExpired} />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs tabular-nums">
              <div>
                <div className="text-slate-500">Batch</div>
                <div className="font-mono font-medium text-slate-900">
                  {item.batch.batchCode}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Qty · Zone</div>
                <div className="font-medium text-slate-900">
                  {item.batch.quantity} · {item.batch.zone}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Expires</div>
                <div className="font-medium text-slate-900">{formattedDate}</div>
              </div>
            </div>

            {item.batch.frontShelf && !isExpired && (
              <div className="mt-2">
                <Badge variant="emerald">FEFO Front Shelf</Badge>
              </div>
            )}

            <div className="mt-3 border-t border-slate-100 pt-3">
              <BatchActions
                item={item}
                onRecordSale={onRecordSale}
                onOpenDiscount={onOpenDiscount}
                onOpenDispose={onOpenDispose}
              />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
