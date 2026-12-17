import { formatCurrency } from '../config/locale';
import { formatDaysLeftLabel, STATUS_META } from '../domain/status';
import { useToday } from '../hooks/useToday';
import {
  selectBatchConflicts,
  selectEnrichedBatches,
  selectKpiSummary,
} from '../store/selectors';
import { useStore } from '../store/useStore';

export function DebugPage() {
  const today = useToday();
  const state = useStore();
  const enriched = selectEnrichedBatches(state, today);
  const conflicts = selectBatchConflicts(state, today);
  const kpis = selectKpiSummary(state, today);
  const localeConfig = {
    currency: state.settings.currency,
    locale: state.settings.locale,
    storeName: state.settings.storeName,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            Phase 1 · Temporary Foundation Debug View
          </span>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">
            {state.settings.storeName} — State & Domain Verifier
          </h1>
          <p className="text-sm text-slate-600 tabular-nums">
            Seed anchor: {state.seedAnchorDate} · Batches: {enriched.length} · Events:{' '}
            {state.events.length} · Donations: {state.donations.length}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => state.simulateSalesDay()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Simulate Sales Day
          </button>
          <button
            type="button"
            disabled={state.undoStack.length === 0}
            onClick={() => state.undo()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Undo ({state.undoStack.length})
          </button>
          <button
            type="button"
            onClick={() => state.resetDemoData()}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Reset Demo Data
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Active Stock (excl. expired)</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {kpis.activeUnits} units
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            Cost basis: {formatCurrency(kpis.activeValueAtCost, localeConfig)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Expiring Soon</div>
          <div className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
            {kpis.expiringSoonUnits} units
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            Predicted waste: {kpis.predictedWasteUnits} units
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Ready for NGO Donation</div>
          <div className="mt-1 text-2xl font-semibold text-orange-700 tabular-nums">
            {kpis.donateNowUnits} units
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            {kpis.donateNowKg.toFixed(1)} kg · ~{Math.round(kpis.donateNowMeals)} meals
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Waste Prevented (Events)</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            {kpis.impact.itemsSaved} items
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            {Math.round(kpis.impact.mealsDonated)} meals · {kpis.impact.co2eSavedKg.toFixed(1)} kg
            CO2e · {kpis.impact.inProgressUnits} in progress
          </div>
        </div>
      </section>

      {conflicts.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="text-sm font-semibold text-amber-900">
            FEFO Batch Conflicts ({conflicts.length})
          </h2>
          <ul className="mt-2 space-y-2">
            {conflicts.map((c) => (
              <li
                key={c.sku}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 text-sm text-slate-800 shadow-sm"
              >
                <span>
                  <strong>{c.productName}</strong>: Batch{' '}
                  <code className="font-mono">{c.earlierBatch.batchCode}</code> expires in{' '}
                  {c.earlierDaysLeft}d — pull forward ahead of{' '}
                  <code className="font-mono">{c.laterBatch.batchCode}</code> ({c.laterDaysLeft}d)
                </span>
                <button
                  type="button"
                  onClick={() => state.pullForwardBatch(c.earlierBatch.id, c.laterBatch.id)}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                >
                  Pull forward {c.earlierBatch.batchCode}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Seeded Inventory Batches (Derived Status & FEFO Risk)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Batch</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5">Expiry</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">At Risk</th>
                <th className="px-4 py-2.5">Risk</th>
                <th className="px-4 py-2.5">Front Shelf</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enriched.map((item) => (
                <tr
                  key={item.batch.id}
                  className={item.status === 'expired' ? 'expired-hatch text-slate-500' : ''}
                >
                  <td className="px-4 py-2.5 font-medium text-slate-900">{item.product.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{item.batch.batchCode}</td>
                  <td className="px-4 py-2.5">{item.product.category}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{item.batch.quantity}</td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {item.batch.expiryDate} ({formatDaysLeftLabel(item.daysLeft)})
                  </td>
                  <td className="px-4 py-2.5 font-medium">{STATUS_META[item.status].label}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{item.atRiskQty}</td>
                  <td className="px-4 py-2.5 uppercase text-xs">{item.risk}</td>
                  <td className="px-4 py-2.5">{item.batch.frontShelf ? 'Yes' : 'Back'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
