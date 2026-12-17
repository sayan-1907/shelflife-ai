import { useEffect, useState } from 'react';
import { formatCurrency, formatCurrencyPrecise } from '../../config/locale';
import { getCurrentPrice, simulateDiscount } from '../../domain/pricing';
import type { EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface DiscountDialogProps {
  item: EnrichedBatch | null;
  onClose: () => void;
}

export function DiscountDialog({ item, onClose }: DiscountDialogProps) {
  const applyDiscount = useStore((s) => s.applyDiscount);
  const settings = useStore((s) => s.settings);

  const sim = item
    ? simulateDiscount(item.batch, item.product, item.daysLeft, settings.assumptions)
    : null;

  const [selectedPct, setSelectedPct] = useState<number>(0);

  useEffect(() => {
    if (item && sim) {
      setSelectedPct(
        item.batch.discountPct > 0 ? item.batch.discountPct : sim.recommendedDiscountPct
      );
    }
  }, [item, sim?.recommendedDiscountPct]);

  if (!item || !sim) return null;

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  const activePoint =
    sim.points.find((p) => p.discountPct === selectedPct) ?? sim.recommendedPoint;
  const newPrice = getCurrentPrice(item.product.price, selectedPct);

  const handleApply = () => {
    if (applyDiscount(item.batch.id, selectedPct)) {
      onClose();
    }
  };

  return (
    <Modal
      open={Boolean(item)}
      onOpenChange={(open) => !open && onClose()}
      title="Apply Flash Markdown"
      description={`${item.product.name} · Batch ${item.batch.batchCode} (${item.batch.quantity} units)`}
      size="md"
    >
      {!sim.canDiscount ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {sim.disabledReason}
          </div>
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <div className="text-xs text-slate-500">Markdown price</div>
              <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                <span className="text-lg font-semibold text-emerald-700">
                  {formatCurrencyPrecise(newPrice, localeConfig)}
                </span>
                {selectedPct > 0 && (
                  <span className="text-sm text-slate-400 line-through">
                    {formatCurrencyPrecise(item.product.price, localeConfig)}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-xs text-slate-500">Cost floor</div>
              <div className="text-sm font-medium text-slate-700">
                {formatCurrencyPrecise(item.product.cost, localeConfig)} (max {sim.allowedMaxPct}%
                off)
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Select discount step</span>
              <span className="text-emerald-700">
                Recommended: {sim.recommendedDiscountPct}% off
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sim.allowedSteps.map((step) => {
                const isSelected = selectedPct === step;
                const isRec = step === sim.recommendedDiscountPct;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setSelectedPct(step)}
                    className={cn(
                      'min-h-[38px] rounded-xl border px-3 text-xs font-semibold tabular-nums transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
                      isSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    {step}%{isRec ? ' ★' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3.5 text-xs tabular-nums">
            <div>
              <div className="text-slate-500">Projected cleared</div>
              <div className="mt-0.5 text-sm font-semibold text-slate-900">
                {Math.round(activePoint.clearedPct * 100)}% ({activePoint.projectedSold.toFixed(1)}{' '}
                units)
              </div>
            </div>
            <div>
              <div className="text-slate-500">Projected revenue</div>
              <div className="mt-0.5 text-sm font-semibold text-emerald-700">
                {formatCurrency(activePoint.projectedRevenue, localeConfig)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Baseline (0% off) revenue</div>
              <div className="mt-0.5 font-medium text-slate-700">
                {formatCurrency(sim.baseline.projectedRevenue, localeConfig)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Projected residual at risk</div>
              <div className="mt-0.5 font-medium text-slate-700">
                {activePoint.residualAtRisk.toFixed(1)} units
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            {item.batch.discountPct > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  applyDiscount(item.batch.id, 0);
                  onClose();
                }}
              >
                Remove discount
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" variant="primary" onClick={handleApply}>
                Apply {selectedPct}% Discount
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
