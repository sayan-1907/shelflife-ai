import {
  CalendarClock,
  HeartHandshake,
  Minus,
  Plus,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { formatCurrency } from '../../config/locale';
import { getEarliestExpiryDate } from '../../domain/donations';
import { formatDaysLeftLabel } from '../../domain/status';
import { getDaysLeft } from '../../domain/clock';
import { useToday } from '../../hooks/useToday';
import { selectBasketSummary, selectBatchesById, selectProductsBySku } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { AssumptionsPopover } from '../ui/AssumptionsPopover';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { CategoryTile } from '../ui/CategoryTile';
import { EmptyState } from '../ui/EmptyState';

export interface DonationBasketCardProps {
  onOpenDispatch: () => void;
}

export function DonationBasketCard({ onOpenDispatch }: DonationBasketCardProps) {
  const today = useToday();
  const basket = useStore((s) => s.basket);
  const products = useStore((s) => s.products);
  const batches = useStore((s) => s.batches);
  const settings = useStore((s) => s.settings);
  const updateBasketQty = useStore((s) => s.updateBasketQty);
  const removeFromBasket = useStore((s) => s.removeFromBasket);
  const clearBasket = useStore((s) => s.clearBasket);

  const productsBySku = selectProductsBySku(products);
  const batchesById = selectBatchesById(batches);
  const summary = selectBasketSummary(basket, products, settings.assumptions);
  const earliestExpiry = getEarliestExpiryDate(basket, batchesById);

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Active Donation Basket</h2>
        </div>
        {basket.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clearBasket}>
            Clear basket
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {basket.length === 0 ? (
          <EmptyState
            icon={<HeartHandshake className="h-5 w-5" />}
            title="Donation basket is empty"
            description="Add items from the Donate Now queue below or from the Dashboard to match an NGO."
            className="py-8"
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {basket.map((line) => {
                const product = productsBySku[line.sku];
                const batch = batchesById[line.batchId];
                if (!product || !batch) return null;

                return (
                  <li key={line.batchId} className="flex items-center justify-between gap-3 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CategoryTile
                        category={product.category}
                        imageUrl={product.imageUrl}
                        alt={product.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900">
                          {product.name}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          Batch <code className="font-mono">{batch.batchCode}</code> · Expires{' '}
                          {batch.expiryDate}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateBasketQty(line.batchId, line.quantity - 1)}
                        aria-label={`Decrease quantity of ${product.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[28px] text-center text-xs font-semibold tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={line.quantity >= batch.quantity}
                        onClick={() => updateBasketQty(line.batchId, line.quantity + 1)}
                        aria-label={`Increase quantity of ${product.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromBasket(line.batchId)}
                        aria-label={`Remove ${product.name} from basket`}
                        className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Totals */}
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs tabular-nums">
              <div>
                <div className="text-slate-500">Total weight &amp; units</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900">
                  {summary.totalUnits} units · {summary.totalKg.toFixed(1)} kg
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-slate-500">
                  <span>Estimated meals</span>
                  <AssumptionsPopover highlight="meals" />
                </div>
                <div className="mt-0.5 text-sm font-semibold text-emerald-700">
                  ~{Math.round(summary.estimatedMeals)} meals
                </div>
              </div>
              <div className="col-span-2 flex items-center justify-between border-t border-slate-200/80 pt-2">
                <span className="flex items-center gap-1 text-slate-500">
                  <span>Heuristic donation value</span>
                  <AssumptionsPopover highlight="pricing" />
                </span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(summary.estimatedValue, localeConfig)}
                </span>
              </div>
            </div>

            {/* Warnings */}
            <div className="space-y-2">
              {summary.needsCold && (
                <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                  <Snowflake className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
                  <span>
                    <strong>Cold chain needed:</strong> basket contains dairy or meat/frozen items.
                    Refrigerated NGO required.
                  </span>
                </div>
              )}
              {earliestExpiry && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 tabular-nums">
                  <CalendarClock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>
                    Earliest pickup cutoff: before <strong>{earliestExpiry}</strong> (
                    {formatDaysLeftLabel(getDaysLeft(earliestExpiry, today))})
                  </span>
                </div>
              )}
            </div>

            <Button variant="primary" className="w-full" onClick={onOpenDispatch}>
              Schedule Pickup / Dispatch
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
