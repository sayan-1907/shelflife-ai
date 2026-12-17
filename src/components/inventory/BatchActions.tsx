import {
  Ban,
  ChevronsUp,
  HeartHandshake,
  Minus,
  Percent,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { formatCurrencyPrecise } from '../../config/locale';
import { getCurrentPrice, simulateDiscount } from '../../domain/pricing';
import { EXPIRED_ACTION_LOCK_TOOLTIP } from '../../domain/status';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';

export interface BatchActionsProps {
  item: EnrichedBatch;
  onRecordSale: (item: EnrichedBatch) => void;
  onOpenDiscount: (item: EnrichedBatch) => void;
  onOpenDispose: (item: EnrichedBatch) => void;
}

export function BatchActions({
  item,
  onRecordSale,
  onOpenDiscount,
  onOpenDispose,
}: BatchActionsProps) {
  const toggleFrontShelf = useStore((s) => s.toggleFrontShelf);
  const addToBasket = useStore((s) => s.addToBasket);
  const settings = useStore((s) => s.settings);
  const basketQty = useStore(
    (s) => s.basket.find((l) => l.batchId === item.batch.id)?.quantity ?? 0
  );

  const [donateQty, setDonateQty] = useState<number>(() => item.batch.quantity);

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  if (item.status === 'expired') {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Tooltip content={EXPIRED_ACTION_LOCK_TOOLTIP}>
          <span tabIndex={0} className="inline-flex">
            <Button variant="outline" size="sm" disabled aria-label="Sell disabled for expired batch">
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              Sell
            </Button>
          </span>
        </Tooltip>
        <Tooltip content={EXPIRED_ACTION_LOCK_TOOLTIP}>
          <span tabIndex={0} className="inline-flex">
            <Button
              variant="outline"
              size="sm"
              disabled
              aria-label="Donate disabled for expired batch"
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              Donate
            </Button>
          </span>
        </Tooltip>
        <Tooltip content={EXPIRED_ACTION_LOCK_TOOLTIP}>
          <span tabIndex={0} className="inline-flex">
            <Button
              variant="outline"
              size="sm"
              disabled
              aria-label="Discount disabled for expired batch"
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              Discount
            </Button>
          </span>
        </Tooltip>
        <Button
          variant="danger"
          size="sm"
          onClick={() => onOpenDispose(item)}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Log Disposal / Compost
        </Button>
      </div>
    );
  }

  const sim = simulateDiscount(item.batch, item.product, item.daysLeft, settings.assumptions);
  const recPct = sim.recommendedDiscountPct;
  const recPrice = getCurrentPrice(item.product.price, recPct);

  const discountButton =
    !sim.canDiscount ? (
      <Tooltip content={sim.disabledReason ?? 'Discount disabled below cost floor.'}>
        <span tabIndex={0} className="inline-flex">
          <Button variant="outline" size="sm" disabled>
            <Percent className="h-3.5 w-3.5" aria-hidden="true" />
            Discount N/A
          </Button>
        </span>
      </Tooltip>
    ) : item.batch.discountPct > 0 ? (
      <Button variant="outline" size="sm" onClick={() => onOpenDiscount(item)}>
        <Percent className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        <span>{item.batch.discountPct}% Off (Edit)</span>
      </Button>
    ) : (
      <Button variant="amber" size="sm" onClick={() => onOpenDiscount(item)}>
        <Percent className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="flex items-center gap-1.5">
          <span>Apply {recPct}% Flash Discount</span>
          <span className="hidden opacity-75 line-through xl:inline">
            {formatCurrencyPrecise(item.product.price, localeConfig)}
          </span>
          <span className="hidden font-semibold xl:inline">
            {formatCurrencyPrecise(recPrice, localeConfig)}
          </span>
        </span>
      </Button>
    );

  if (item.status === 'fresh') {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="outline" size="sm" onClick={() => onRecordSale(item)}>
          <ShoppingBag className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          Record sale
        </Button>
      </div>
    );
  }

  if (item.status === 'push_to_front') {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant={item.batch.frontShelf ? 'primary' : 'outline'}
          size="sm"
          onClick={() => toggleFrontShelf(item.batch.id)}
          aria-pressed={item.batch.frontShelf}
        >
          <ChevronsUp className="h-3.5 w-3.5" aria-hidden="true" />
          {item.batch.frontShelf ? 'On Front Shelf' : 'Move to Front Shelf'}
        </Button>
        {discountButton}
        <Button variant="outline" size="sm" onClick={() => onRecordSale(item)}>
          <ShoppingBag className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          Record sale
        </Button>
      </div>
    );
  }

  // donate_now
  const maxAddable = Math.max(1, item.batch.quantity - basketQty);
  const clampedStepQty = Math.min(maxAddable, Math.max(1, donateQty));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center rounded-lg border border-orange-200 bg-orange-50/70 p-0.5">
        <button
          type="button"
          onClick={() => setDonateQty((q) => Math.max(1, q - 1))}
          aria-label="Decrease donation quantity"
          className="flex h-10 w-10 md:h-7 md:w-7 items-center justify-center rounded-md text-orange-800 hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <Minus className="h-3 w-3" />
        </button>
        <span className="min-w-[26px] text-center text-xs font-semibold text-orange-950 tabular-nums">
          {clampedStepQty}
        </span>
        <button
          type="button"
          onClick={() => setDonateQty((q) => Math.min(maxAddable, q + 1))}
          aria-label="Increase donation quantity"
          className="flex h-10 w-10 md:h-7 md:w-7 items-center justify-center rounded-md text-orange-800 hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <Plus className="h-3 w-3" />
        </button>
        <Button
          variant="primary"
          size="sm"
          disabled={basketQty >= item.batch.quantity}
          onClick={() => addToBasket(item.batch.id, clampedStepQty)}
          className="ml-0.5 min-h-[40px] md:min-h-[28px] rounded-md bg-orange-600 px-2.5 py-1 hover:bg-orange-700"
        >
          <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{basketQty > 0 ? `In Basket (${basketQty})` : 'Add to NGO Basket'}</span>
        </Button>
      </div>
      {discountButton}
      <Button variant="outline" size="sm" onClick={() => onRecordSale(item)}>
        <ShoppingBag className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        Record sale
      </Button>
    </div>
  );
}
