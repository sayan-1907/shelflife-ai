import { format } from 'date-fns';
import { AlertCircle, Check, Copy, ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { defaultClock } from '../../domain/clock';
import {
  buildDispatchMessage,
  getAvailablePickupSlots,
  validateDispatch,
} from '../../domain/donations';
import type { NgoMatchResult } from '../../domain/types';
import { selectBatchesById, selectProductsBySku } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export interface DispatchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialNgoId?: string | null;
  matches: NgoMatchResult[];
}

export function DispatchModal({
  open,
  onOpenChange,
  initialNgoId,
  matches,
}: DispatchModalProps) {
  const basket = useStore((s) => s.basket);
  const batches = useStore((s) => s.batches);
  const products = useStore((s) => s.products);
  const ngos = useStore((s) => s.ngos);
  const settings = useStore((s) => s.settings);
  const dispatchDonation = useStore((s) => s.dispatchDonation);

  const productsBySku = useMemo(() => selectProductsBySku(products), [products]);
  const batchesById = useMemo(() => selectBatchesById(batches), [batches]);

  const [selectedNgoId, setSelectedNgoId] = useState<string>('');
  const [pickupDate, setPickupDate] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('11:00');
  const [endTime, setEndTime] = useState<string>('12:00');
  const [note, setNote] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const [now, setNow] = useState<Date>(() => defaultClock.now());

  useEffect(() => {
    if (!open) return;
    setNow(defaultClock.now());
  }, [open]);

  const today = useMemo(() => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [now]);

  useEffect(() => {
    if (!open) return;
    const best = matches.find((m) => m.isBestMatch)?.ngo.id ?? ngos[0]?.id ?? '';
    setSelectedNgoId(initialNgoId || best);
    setNote('');
    setCopied(false);
  }, [open, initialNgoId, matches, ngos]);

  const selectedNgo = ngos.find((n) => n.id === selectedNgoId);

  const slots = useMemo(
    () =>
      getAvailablePickupSlots({
        ngo: selectedNgo,
        basket,
        batchesById,
        productsBySku,
        now,
      }),
    [selectedNgo, basket, batchesById, productsBySku, now]
  );

  const firstSlotStart = slots[0]?.startIso ?? '';
  const firstSlotEnd = slots[0]?.endIso ?? '';

  useEffect(() => {
    if (!open) return;
    if (firstSlotStart && firstSlotEnd) {
      const s = new Date(firstSlotStart);
      const e = new Date(firstSlotEnd);
      setPickupDate(format(s, 'yyyy-MM-dd'));
      setStartTime(format(s, 'HH:mm'));
      setEndTime(format(e, 'HH:mm'));
    } else {
      setPickupDate(format(now, 'yyyy-MM-dd'));
      setStartTime('10:00');
      setEndTime('11:00');
    }
  }, [open, selectedNgoId, firstSlotStart, firstSlotEnd, now]);

  const pickupStartDate = useMemo(
    () => new Date(`${pickupDate}T${startTime}:00`),
    [pickupDate, startTime]
  );
  const pickupEndDate = useMemo(
    () => new Date(`${pickupDate}T${endTime}:00`),
    [pickupDate, endTime]
  );

  const validation = useMemo(
    () =>
      validateDispatch({
        basket,
        batchesById,
        productsBySku,
        ngo: selectedNgo,
        pickupStart: pickupStartDate,
        pickupEnd: pickupEndDate,
        now,
      }),
    [basket, batchesById, productsBySku, selectedNgo, pickupStartDate, pickupEndDate, now]
  );

  const previewMessage = useMemo(() => {
    if (Number.isNaN(pickupStartDate.getTime()) || Number.isNaN(pickupEndDate.getTime())) {
      return '';
    }
    return buildDispatchMessage({
      id: 'NEW-PICKUP',
      storeName: settings.storeName,
      lines: basket,
      productsBySku,
      batchesById,
      pickupStart: pickupStartDate,
      pickupEnd: pickupEndDate,
      kgPerMeal: settings.assumptions.kgPerMeal,
      today,
    });
  }, [
    settings.storeName,
    settings.assumptions.kgPerMeal,
    basket,
    productsBySku,
    batchesById,
    pickupStartDate,
    pickupEndDate,
    today,
  ]);

  const handleCopy = async () => {
    if (!previewMessage) return;
    try {
      await navigator.clipboard.writeText(previewMessage);
      setCopied(true);
      toast.success('Dispatch message copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not access clipboard.');
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.valid || !selectedNgo) return;
    const result = dispatchDonation({
      ngoId: selectedNgo.id,
      pickupStart: pickupStartDate.toISOString(),
      pickupEnd: pickupEndDate.toISOString(),
      note,
    });
    if (result.ok) {
      onOpenChange(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Schedule Pickup / Dispatch"
      description="Confirm NGO partner, valid pickup window, and dispatch message."
      size="lg"
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div>
          <label htmlFor="dispatch-ngo" className="block text-xs font-medium text-slate-700">
            Recipient NGO
          </label>
          <select
            id="dispatch-ngo"
            value={selectedNgoId}
            onChange={(e) => setSelectedNgoId(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {matches.map((m) => (
              <option key={m.ngo.id} value={m.ngo.id}>
                {m.ngo.name} ({m.ngo.hours.open}–{m.ngo.hours.close})
                {m.isBestMatch ? ' ★ Best Match' : ''}
              </option>
            ))}
          </select>
        </div>

        {slots.length > 0 && (() => {
          const hasValidRange =
            !Number.isNaN(pickupStartDate.getTime()) && !Number.isNaN(pickupEndDate.getTime());
          const currentPair = hasValidRange
            ? `${pickupStartDate.toISOString()}|${pickupEndDate.toISOString()}`
            : '';
          const matchedSlotValue = slots.some((s) => `${s.startIso}|${s.endIso}` === currentPair)
            ? currentPair
            : '';

          return (
            <div>
              <label htmlFor="dispatch-slot" className="block text-xs font-medium text-slate-700">
                Available 1-hour slots
              </label>
              <select
                id="dispatch-slot"
                value={matchedSlotValue}
                onChange={(e) => {
                  const [sIso, eIso] = e.target.value.split('|');
                  if (sIso && eIso) {
                    const s = new Date(sIso);
                    const end = new Date(eIso);
                    setPickupDate(format(s, 'yyyy-MM-dd'));
                    setStartTime(format(s, 'HH:mm'));
                    setEndTime(format(end, 'HH:mm'));
                  }
                }}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {matchedSlotValue === '' && (
                  <option value="" disabled>
                    Custom date / time
                  </option>
                )}
                {slots.map((slot) => (
                  <option key={slot.startIso} value={`${slot.startIso}|${slot.endIso}`}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="dispatch-date" className="block text-xs font-medium text-slate-700">
              Pickup date
            </label>
            <input
              id="dispatch-date"
              type="date"
              value={pickupDate}
              onChange={(e) => setPickupDate(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <div>
            <label htmlFor="dispatch-start" className="block text-xs font-medium text-slate-700">
              Start time
            </label>
            <input
              id="dispatch-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <div>
            <label htmlFor="dispatch-end" className="block text-xs font-medium text-slate-700">
              End time
            </label>
            <input
              id="dispatch-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        {!validation.valid && (
          <div
            role="alert"
            className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            {validation.errors.map((err) => (
              <div key={err} className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}

        <div>
          <label htmlFor="dispatch-note" className="block text-xs font-medium text-slate-700">
            Pickup note (optional)
          </label>
          <input
            id="dispatch-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Loading dock B, ask for shift supervisor"
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Dispatch message</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy()}>
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(previewMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open in WhatsApp</span>
              </a>
            </div>
          </div>
          <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
            {previewMessage}
          </pre>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!validation.valid}>
            Confirm Dispatch
          </Button>
        </div>
      </form>
    </Modal>
  );
}
