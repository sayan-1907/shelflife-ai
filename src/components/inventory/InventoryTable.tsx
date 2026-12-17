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

export interface InventoryTableProps {
  items: EnrichedBatch[];
  onRecordSale: (item: EnrichedBatch) => void;
  onOpenDiscount: (item: EnrichedBatch) => void;
  onOpenDispose: (item: EnrichedBatch) => void;
}

export function InventoryTable({
  items,
  onRecordSale,
  onOpenDiscount,
  onOpenDispose,
}: InventoryTableProps) {
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <Card className="hidden overflow-hidden md:block">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3">
                Product
              </th>
              <th scope="col" className="px-3 py-3">
                Batch &amp; Zone
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Qty
              </th>
              <th scope="col" className="px-3 py-3">
                Category
              </th>
              <th scope="col" className="px-3 py-3">
                Expiry &amp; Status
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Price
              </th>
              <th scope="col" className="px-3 py-3">
                Predicted Risk
              </th>
              <th scope="col" className="px-4 py-3">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const isExpired = item.status === 'expired';
              const formattedDate = format(parseISO(item.batch.expiryDate), 'dd MMM yyyy');
              return (
                <tr
                  key={item.batch.id}
                  className={cn(
                    'transition-colors hover:bg-slate-50/70',
                    isExpired && 'expired-hatch bg-slate-50/60 text-slate-500'
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <CategoryTile
                        category={item.product.category}
                        imageUrl={item.product.imageUrl}
                        alt={item.product.name}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{item.product.name}</div>
                        <div className="text-xs text-slate-500">
                          {item.product.brand} · {item.product.unitWeightG}g
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5">
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                        {item.batch.batchCode}
                      </code>
                      {item.batch.frontShelf && !isExpired && (
                        <Badge variant="emerald" className="px-2 py-0 text-[10px]">
                          FEFO Front
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{item.batch.zone}</div>
                  </td>

                  <td className="px-3 py-3 text-right font-semibold text-slate-900 tabular-nums">
                    {item.batch.quantity}
                  </td>

                  <td className="px-3 py-3 text-xs font-medium text-slate-700">
                    {CATEGORY_PROFILES[item.product.category].shortLabel}
                  </td>

                  <td className="px-3 py-3">
                    <div className="space-y-1">
                      <StatusBadge status={item.status} daysLeft={item.daysLeft} />
                      <div className="text-xs text-slate-500 tabular-nums">{formattedDate}</div>
                    </div>
                  </td>

                  <td className="px-3 py-3 text-right tabular-nums">
                    {item.batch.discountPct > 0 ? (
                      <div>
                        <div className="font-semibold text-emerald-700">
                          {formatCurrencyPrecise(item.currentPrice, localeConfig)}
                        </div>
                        <div className="text-xs text-slate-400 line-through">
                          {formatCurrencyPrecise(item.product.price, localeConfig)}
                        </div>
                        <div className="text-[10px] font-semibold text-amber-700">
                          -{item.batch.discountPct}%
                        </div>
                      </div>
                    ) : (
                      <span className="font-medium text-slate-900">
                        {formatCurrencyPrecise(item.product.price, localeConfig)}
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-3">
                    <RiskChip
                      risk={item.risk}
                      atRiskQty={item.atRiskQty}
                      isExpired={isExpired}
                    />
                  </td>

                  <td className="px-4 py-3">
                    <BatchActions
                      item={item}
                      onRecordSale={onRecordSale}
                      onOpenDiscount={onOpenDiscount}
                      onOpenDispose={onOpenDispose}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
