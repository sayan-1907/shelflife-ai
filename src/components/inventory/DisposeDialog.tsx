import { Ban, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency } from '../../config/locale';
import type { DisposalDestination, EnrichedBatch } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { cn } from '../../utils/cn';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface DisposeDialogProps {
  item: EnrichedBatch | null;
  onClose: () => void;
}

const DESTINATIONS: Array<{
  value: DisposalDestination;
  label: string;
  hint: string;
}> = [
  {
    value: 'compost',
    label: 'Organic Compost',
    hint: 'Preferred circular diversion for produce, bakery, and dairy.',
  },
  {
    value: 'biogas',
    label: 'Anaerobic Biogas',
    hint: 'Energy recovery partner for packaged or animal-protein spoilage.',
  },
  {
    value: 'general_waste',
    label: 'General Waste',
    hint: 'Use only when compost or biogas diversion is not possible.',
  },
];

export function DisposeDialog({ item, onClose }: DisposeDialogProps) {
  const disposeBatch = useStore((s) => s.disposeBatch);
  const settings = useStore((s) => s.settings);
  const [destination, setDestination] = useState<DisposalDestination>('compost');

  if (!item) return null;

  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (disposeBatch(item.batch.id, destination)) {
      onClose();
    }
  };

  return (
    <Modal
      open={Boolean(item)}
      onOpenChange={(open) => !open && onClose()}
      title="Log Expired Batch Disposal"
      description={`${item.product.name} · Batch ${item.batch.batchCode}`}
      size="sm"
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <Ban className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <div>
            Quarantined batch of <strong>{item.batch.quantity} units</strong> (cost value{' '}
            <strong className="tabular-nums">
              {formatCurrency(item.valueAtCost, localeConfig)}
            </strong>
            ). This logs a permanent disposal event and removes the batch from active stock.
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-slate-700">Disposal destination</legend>
          {DESTINATIONS.map((dest) => {
            const active = destination === dest.value;
            return (
              <label
                key={dest.value}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                  active
                    ? 'border-emerald-600 bg-emerald-50/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <input
                  type="radio"
                  name="disposal-destination"
                  value={dest.value}
                  checked={active}
                  onChange={() => setDestination(dest.value)}
                  className="mt-0.5 accent-emerald-600"
                />
                <div>
                  <div className="text-sm font-medium text-slate-900">{dest.label}</div>
                  <div className="text-xs text-slate-500">{dest.hint}</div>
                </div>
              </label>
            );
          })}
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Confirm Disposal
          </Button>
        </div>
      </form>
    </Modal>
  );
}
