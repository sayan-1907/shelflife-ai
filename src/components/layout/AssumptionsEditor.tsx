import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ASSUMPTIONS, type Assumptions, type CategoryKey } from '../../config/assumptions';
import { CATEGORY_LIST, CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { useStore } from '../../store/useStore';
import { Button } from '../ui/Button';

export function AssumptionsEditor() {
  const assumptions = useStore((s) => s.settings.assumptions);
  const updateAssumptions = useStore((s) => s.updateAssumptions);

  const [draft, setDraft] = useState<Assumptions>(() => ({
    ...assumptions,
    co2ePerKg: { ...assumptions.co2ePerKg },
    elasticity: { ...assumptions.elasticity },
  }));

  useEffect(() => {
    setDraft({
      ...assumptions,
      co2ePerKg: { ...assumptions.co2ePerKg },
      elasticity: { ...assumptions.elasticity },
    });
  }, [assumptions]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const minD = Math.min(Math.max(0.05, draft.minDiscount), 0.45);
    const maxD = Math.min(Math.max(minD + 0.05, draft.maxDiscount), 0.5);
    updateAssumptions({
      kgPerMeal: Math.max(0.1, Number(draft.kgPerMeal) || ASSUMPTIONS.kgPerMeal),
      donationValueFactor: Math.min(
        1,
        Math.max(0.05, Number(draft.donationValueFactor) || ASSUMPTIONS.donationValueFactor)
      ),
      minDiscount: minD,
      maxDiscount: maxD,
      co2ePerKg: { ...draft.co2ePerKg },
      elasticity: { ...draft.elasticity },
    });
  };

  const handleResetDefaults = () => {
    updateAssumptions({
      kgPerMeal: ASSUMPTIONS.kgPerMeal,
      donationValueFactor: ASSUMPTIONS.donationValueFactor,
      minDiscount: ASSUMPTIONS.minDiscount,
      maxDiscount: ASSUMPTIONS.maxDiscount,
      co2ePerKg: { ...ASSUMPTIONS.co2ePerKg },
      elasticity: { ...ASSUMPTIONS.elasticity },
    });
  };

  const updateCategoryField = (
    field: 'co2ePerKg' | 'elasticity',
    cat: CategoryKey,
    val: string
  ) => {
    const parsed = Number(val);
    setDraft((prev) => ({
      ...prev,
      [field]: {
        ...prev[field],
        [cat]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
      },
    }));
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Calculation Assumptions
        </h3>
        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset defaults
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="assump-kg-meal" className="block text-xs font-medium text-slate-700">
            Kg per meal
          </label>
          <input
            id="assump-kg-meal"
            type="number"
            step="0.001"
            min="0.1"
            max="5"
            value={draft.kgPerMeal}
            onChange={(e) =>
              setDraft((p) => ({ ...p, kgPerMeal: Number(e.target.value) || 0 }))
            }
            className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 px-2.5 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        <div>
          <label htmlFor="assump-don-factor" className="block text-xs font-medium text-slate-700">
            Donation value factor
          </label>
          <input
            id="assump-don-factor"
            type="number"
            step="0.05"
            min="0.05"
            max="1"
            value={draft.donationValueFactor}
            onChange={(e) =>
              setDraft((p) => ({ ...p, donationValueFactor: Number(e.target.value) || 0 }))
            }
            className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 px-2.5 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        <div>
          <label htmlFor="assump-min-disc" className="block text-xs font-medium text-slate-700">
            Min discount (%)
          </label>
          <input
            id="assump-min-disc"
            type="number"
            step="5"
            min="5"
            max="45"
            value={Math.round(draft.minDiscount * 100)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) {
                setDraft((p) => ({ ...p, minDiscount: Math.max(0, v) / 100 }));
              }
            }}
            className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 px-2.5 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        <div>
          <label htmlFor="assump-max-disc" className="block text-xs font-medium text-slate-700">
            Max discount (%)
          </label>
          <input
            id="assump-max-disc"
            type="number"
            step="5"
            min="15"
            max="50"
            value={Math.round(draft.maxDiscount * 100)}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) {
                setDraft((p) => ({ ...p, maxDiscount: Math.max(0, v) / 100 }));
              }
            }}
            className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 px-2.5 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-slate-500">
          <span className="col-span-4">Category</span>
          <span className="col-span-4">CO₂e / kg</span>
          <span className="col-span-4">Elasticity</span>
        </div>
        {CATEGORY_LIST.map((cat) => (
          <div key={cat} className="grid grid-cols-12 items-center gap-2 text-xs">
            <span className="col-span-4 truncate font-medium text-slate-700">
              {CATEGORY_PROFILES[cat].shortLabel}
            </span>
            <input
              type="number"
              step="0.1"
              min="0"
              aria-label={`${CATEGORY_PROFILES[cat].shortLabel} CO2e per kg`}
              value={draft.co2ePerKg[cat]}
              onChange={(e) => updateCategoryField('co2ePerKg', cat, e.target.value)}
              className="col-span-4 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <input
              type="number"
              step="0.1"
              min="0"
              aria-label={`${CATEGORY_PROFILES[cat].shortLabel} demand elasticity`}
              value={draft.elasticity[cat]}
              onChange={(e) => updateCategoryField('elasticity', cat, e.target.value)}
              className="col-span-4 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        ))}
      </div>

      <Button type="submit" variant="primary" size="sm" className="w-full">
        Save Assumptions
      </Button>
    </form>
  );
}
