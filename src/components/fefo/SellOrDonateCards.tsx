import { HeartHandshake, Sparkles, Tag } from 'lucide-react';
import { formatCurrency } from '../../config/locale';
import { getSellOrDonateRecommendation } from '../../domain/pricing';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { AssumptionsPopover } from '../ui/AssumptionsPopover';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export interface SellOrDonateCardsProps {
  item: EnrichedBatch;
}

export function SellOrDonateCards({ item }: SellOrDonateCardsProps) {
  const settings = useStore((s) => s.settings);
  const addToBasket = useStore((s) => s.addToBasket);

  const isRescueWindow = item.status === 'push_to_front' || item.status === 'donate_now';
  if (!isRescueWindow) return null;

  const rec = getSellOrDonateRecommendation(
    item.batch,
    item.product,
    item.daysLeft,
    settings.assumptions
  );

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  const mealsRounded = Math.max(1, Math.round(rec.estimatedMeals));

  return (
    <div className="space-y-2.5 border-t border-slate-100 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span>Sell vs. Donate Recommendation</span>
          <AssumptionsPopover highlight="all" />
        </div>
        <Badge variant="neutral">Heuristic</Badge>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div
          className={cn(
            'rounded-xl border p-3 transition-colors',
            rec.recommended === 'sell'
              ? 'border-emerald-500 bg-emerald-50/60'
              : 'border-slate-200 bg-slate-50/60'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <Tag className="h-3 w-3" aria-hidden="true" />
              Markdown Sell
            </span>
            {rec.recommended === 'sell' && <Badge variant="emerald">Higher Value</Badge>}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-slate-900 tabular-nums">
            Sell at {rec.sellDiscountPct}% off, about{' '}
            {formatCurrency(rec.sellValue, localeConfig)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Projected markdown revenue</div>
        </div>

        <div
          className={cn(
            'rounded-xl border p-3 transition-colors',
            rec.recommended === 'donate'
              ? 'border-orange-500 bg-orange-50/70'
              : 'border-slate-200 bg-slate-50/60'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <HeartHandshake className="h-3 w-3" aria-hidden="true" />
              NGO Rescue
            </span>
            {rec.recommended === 'donate' && (
              <Badge variant="orange">
                {rec.forcedDonate ? 'Urgent Rescue' : 'Recommended'}
              </Badge>
            )}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-slate-900 tabular-nums">
            Donate, about {formatCurrency(rec.donateValue, localeConfig)} plus {mealsRounded}{' '}
            {mealsRounded === 1 ? 'meal' : 'meals'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Heuristic CSR + avoided disposal credit
          </div>
          {item.status === 'donate_now' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => addToBasket(item.batch.id, item.batch.quantity)}
              className="mt-2 w-full border-orange-200 bg-white text-orange-800 hover:bg-orange-50"
            >
              Add to NGO Basket
            </Button>
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-500">{rec.reason}</p>
    </div>
  );
}
