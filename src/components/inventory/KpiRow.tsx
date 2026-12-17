import { Clock, HeartHandshake, PackageCheck, Sparkles } from 'lucide-react';
import { formatCurrency } from '../../config/locale';
import type { KpiSummary } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { AssumptionsPopover } from '../ui/AssumptionsPopover';
import { Stat } from '../ui/Stat';

export interface KpiRowProps {
  kpis: KpiSummary;
}

export function KpiRow({ kpis }: KpiRowProps) {
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Stat
        label="Total Active Stock"
        value={`${kpis.activeUnits.toLocaleString(settings.locale)} units`}
        subline={`Cost value: ${formatCurrency(kpis.activeValueAtCost, localeConfig)} (excl. expired)`}
        accent="slate"
        icon={<PackageCheck className="h-4 w-4" />}
      />

      <Stat
        label="Expiring Soon"
        value={`${kpis.expiringSoonUnits.toLocaleString(settings.locale)} units`}
        subline={`Predicted waste: ${kpis.predictedWasteUnits.toLocaleString(settings.locale)} units`}
        accent="amber"
        icon={<Clock className="h-4 w-4" />}
      />

      <Stat
        label="Ready for NGO Donation"
        value={`${kpis.donateNowUnits.toLocaleString(settings.locale)} units`}
        subline={`${kpis.donateNowKg.toFixed(1)} kg · ~${Math.round(kpis.donateNowMeals)} meals`}
        accent="orange"
        icon={<HeartHandshake className="h-4 w-4" />}
        action={<AssumptionsPopover highlight="meals" />}
      />

      <Stat
        label="Waste Prevented"
        value={`${kpis.impact.itemsSaved.toLocaleString(settings.locale)} items`}
        subline={
          <span>
            {Math.round(kpis.impact.mealsDonated)} meals · {kpis.impact.co2eSavedKg.toFixed(1)} kg
            CO₂e ·{' '}
            <span className="font-medium text-emerald-700">
              {kpis.impact.inProgressUnits} in progress
            </span>
          </span>
        }
        accent="emerald"
        icon={<Sparkles className="h-4 w-4" />}
        action={<AssumptionsPopover highlight="all" />}
      />
    </section>
  );
}
