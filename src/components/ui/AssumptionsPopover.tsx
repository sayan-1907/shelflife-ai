import * as Popover from '@radix-ui/react-popover';
import { Info } from 'lucide-react';
import { CATEGORY_LIST, CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { useStore } from '../../store/useStore';

export interface AssumptionsPopoverProps {
  highlight?: 'meals' | 'co2e' | 'pricing' | 'all';
}

export function AssumptionsPopover({ highlight = 'all' }: AssumptionsPopoverProps) {
  const assumptions = useStore((s) => s.settings.assumptions);

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="View calculation assumptions"
          className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          className="z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700 shadow-xl"
        >
          <div className="font-semibold text-slate-900">Calculation Assumptions</div>
          <p className="mt-1 text-[11px] text-slate-500">
            Every metric traces back to the event log or these visible factors (editable in Settings).
          </p>

          <dl className="mt-3 space-y-2 tabular-nums">
            {(highlight === 'all' || highlight === 'meals') && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-600">Kg per meal</dt>
                <dd className="font-medium text-slate-900">{assumptions.kgPerMeal} kg</dd>
              </div>
            )}
            {(highlight === 'all' || highlight === 'pricing') && (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-600">Donation value factor</dt>
                  <dd className="font-medium text-slate-900">
                    {Math.round(assumptions.donationValueFactor * 100)}% of cost
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-600">Markdown bounds</dt>
                  <dd className="font-medium text-slate-900">
                    {Math.round(assumptions.minDiscount * 100)}%–
                    {Math.round(assumptions.maxDiscount * 100)}%
                  </dd>
                </div>
              </>
            )}
          </dl>

          {(highlight === 'all' || highlight === 'co2e') && (
            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <div className="mb-1.5 font-medium text-slate-800">CO₂e factors (kg CO₂e / kg)</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                {CATEGORY_LIST.map((cat) => (
                  <div key={cat} className="flex justify-between">
                    <span className="text-slate-500">{CATEGORY_PROFILES[cat].shortLabel}</span>
                    <span className="font-medium text-slate-900">
                      {assumptions.co2ePerKg[cat].toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {highlight === 'pricing' && (
            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <div className="mb-1.5 font-medium text-slate-800">Demand elasticity</div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                {CATEGORY_LIST.map((cat) => (
                  <div key={cat} className="flex justify-between">
                    <span className="text-slate-500">{CATEGORY_PROFILES[cat].shortLabel}</span>
                    <span className="font-medium text-slate-900">
                      {assumptions.elasticity[cat].toFixed(1)}×
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Popover.Arrow className="fill-white" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
