import { Download, Play, RotateCcw, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { eventsToCsv } from '../../domain/analytics';
import { toIsoDate, defaultClock } from '../../domain/clock';
import { selectProductsBySku } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { AssumptionsEditor } from './AssumptionsEditor';

export interface QuickSettingsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CURRENCY_OPTIONS = [
  { currency: 'INR', locale: 'en-IN', label: 'INR (₹ · en-IN)' },
  { currency: 'USD', locale: 'en-US', label: 'USD ($ · en-US)' },
  { currency: 'EUR', locale: 'en-IE', label: 'EUR (€ · en-IE)' },
  { currency: 'GBP', locale: 'en-GB', label: 'GBP (£ · en-GB)' },
];

export function QuickSettingsDrawer({ open, onOpenChange }: QuickSettingsDrawerProps) {
  const settings = useStore((s) => s.settings);
  const ngos = useStore((s) => s.ngos);
  const events = useStore((s) => s.events);
  const products = useStore((s) => s.products);
  const activeNgoId = useStore((s) => s.activeNgoId);
  const setActiveNgoId = useStore((s) => s.setActiveNgoId);
  const updateStoreSettings = useStore((s) => s.updateStoreSettings);
  const simulateSalesDay = useStore((s) => s.simulateSalesDay);
  const simulateNgoResponse = useStore((s) => s.simulateNgoResponse);
  const resetDemoData = useStore((s) => s.resetDemoData);

  const handleExportCsv = () => {
    const csv = eventsToCsv(events, selectProductsBySku(products));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shelflife-events-${toIsoDate(defaultClock.today())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${events.length} inventory events as CSV`);
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Settings & Demo Controls"
      description="Configure store profile, edit calculation assumptions, export event logs, or run demo simulations."
    >
      <div className="space-y-6">
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Store Profile
          </h3>
          <div>
            <label htmlFor="settings-store-name" className="block text-xs font-medium text-slate-700">
              Store Name
            </label>
            <input
              id="settings-store-name"
              type="text"
              value={settings.storeName}
              onChange={(e) => updateStoreSettings({ storeName: e.target.value })}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label htmlFor="settings-currency" className="block text-xs font-medium text-slate-700">
              Currency &amp; Locale
            </label>
            <select
              id="settings-currency"
              value={settings.currency}
              onChange={(e) => {
                const chosen = CURRENCY_OPTIONS.find((c) => c.currency === e.target.value);
                if (chosen) {
                  updateStoreSettings({ currency: chosen.currency, locale: chosen.locale });
                }
              }}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.currency} value={opt.currency}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="border-t border-slate-100 pt-5">
          <AssumptionsEditor />
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active NGO Persona (Demo)
          </h3>
          <select
            aria-label="Active NGO organization"
            value={activeNgoId}
            onChange={(e) => setActiveNgoId(e.target.value)}
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {ngos.map((ngo) => (
              <option key={ngo.id} value={ngo.id}>
                {ngo.name} ({ngo.area})
              </option>
            ))}
          </select>
        </section>

        <section className="space-y-2.5 border-t border-slate-100 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Demo Simulations &amp; Export
          </h3>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => simulateSalesDay()}
          >
            <Play className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Simulate Sales Day (FEFO + Discounts)
          </Button>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => simulateNgoResponse()}
          >
            <Truck className="h-4 w-4 text-amber-600" aria-hidden="true" />
            Simulate NGO Pickup Response
          </Button>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={handleExportCsv}
          >
            <Download className="h-4 w-4 text-slate-600" aria-hidden="true" />
            Export Events as CSV ({events.length})
          </Button>
          <Button
            variant="outline"
            className="w-full justify-start text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            onClick={() => {
              resetDemoData();
              onOpenChange(false);
            }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset Demo Data
          </Button>
        </section>

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
          All data is demo data persisted locally in <code className="font-mono">localStorage</code>{' '}
          (<code className="font-mono">shelflife:v2</code>). No backend calls are made for store
          state.
        </section>
      </div>
    </Drawer>
  );
}
