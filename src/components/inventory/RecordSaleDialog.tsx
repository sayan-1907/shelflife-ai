import { useEffect, useState } from 'react';
import { formatCurrencyPrecise } from '../../config/locale';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface RecordSaleDialogProps {
  item: EnrichedBatch | null;
  onClose: () => void;
}

export function RecordSaleDialog({ item, onClose }: RecordSaleDialogProps) {
  const recordSale = useStore((s) => s.recordSale);
  const settings = useStore((s) => s.settings);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (item) {
      setQty(Math.min(item.batch.quantity, Math.max(1, Math.min(3, item.batch.quantity))));
    }
  }, [item]);

  if (!item) return null;

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };
  const maxQty = item.batch.quantity;
  const safeQty = Math.min(maxQty, Math.max(1, qty));
  const totalValue = safeQty * item.currentPrice;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (recordSale(item.batch.id, safeQty)) {
      onClose();
    }
  };

  return (
    <Modal
      open={Boolean(item)}
      onOpenChange={(open) => !open && onClose()}
      title="Record Sale"
      description={`${item.product.name} · Batch ${item.batch.batchCode}`}
      size="sm"
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
          <div>
            <div className="text-xs text-slate-500">Unit selling price</div>
            <div className="font-semibold text-slate-900 tabular-nums">
              {formatCurrencyPrecise(item.currentPrice, localeConfig)}
              {item.batch.discountPct > 0 && (
                <span className="ml-2 text-xs font-normal text-slate-400 line-through">
                  {formatCurrencyPrecise(item.product.price, localeConfig)}
                </span>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Available</div>
            <div className="font-semibold text-slate-900 tabular-nums">{maxQty} units</div>
          </div>
        </div>

        <div>
          <label htmlFor="record-sale-qty" className="block text-xs font-medium text-slate-700">
            Quantity sold
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
            >
              −
            </Button>
            <input
              id="record-sale-qty"
              type="number"
              min={1}
              max={maxQty}
              value={safeQty}
              onChange={(e) => setQty(Number(e.target.value) || 1)}
              className="min-h-[40px] w-24 rounded-xl border border-slate-200 px-3 text-center text-sm font-semibold tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
              aria-label="Increase quantity"
            >
              +
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setQty(maxQty)}
              className="ml-auto"
            >
              All ({maxQty})
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
          <span className="text-slate-600">Sale total</span>
          <span className="text-base font-semibold text-emerald-700 tabular-nums">
            {formatCurrencyPrecise(totalValue, localeConfig)}
          </span>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Confirm Sale
          </Button>
        </div>
      </form>
    </Modal>
  );
}
