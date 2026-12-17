import { Banknote, Leaf, Scale, Utensils } from 'lucide-react';
import { formatCurrency } from '../../config/locale';
import type { ImpactMetrics } from '../../domain/types';
import { useStore } from '../../store/useStore';
import { AssumptionsPopover } from '../ui/AssumptionsPopover';
import { Stat } from '../ui/Stat';

export interface ImpactSummaryCardsProps {
  impact: ImpactMetrics;
}

export function ImpactSummaryCards({ impact }: ImpactSummaryCardsProps) {
  const settings = useStore((s) => s.settings);
  const localeConfig = {
    currency: settings.currency,
    locale: settings.locale,
    storeName: settings.storeName,
  };

  return (
    <section
      aria-label="Verified rescue impact summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Stat
        label="Meals Donated"
        value={Math.round(impact.mealsDonated).toLocaleString(settings.locale)}
        subline={`${impact.donatedCollectedUnits.toLocaleString(settings.locale)} collected units (${impact.inProgressUnits} pending)`}
        accent="emerald"
        icon={<Utensils className="h-4 w-4" />}
        action={<AssumptionsPopover highlight="meals" />}
      />

      <Stat
        label="Food Rescued"
        value={`${impact.kgRescued.toFixed(1)} kg`}
        subline={`${impact.itemsSaved.toLocaleString(settings.locale)} total items saved (markdown + NGO)`}
        accent="emerald"
        icon={<Scale className="h-4 w-4" />}
        action={<AssumptionsPopover highlight="all" />}
      />

      <Stat
        label="CO₂e Avoided"
        value={`${impact.co2eSavedKg.toFixed(1)} kg`}
        subline="Category-weighted emissions prevented"
        accent="slate"
        icon={<Leaf className="h-4 w-4" />}
        action={<AssumptionsPopover highlight="co2e" />}
      />

      <Stat
        label="Waste Avoided Value"
        value={formatCurrency(impact.wasteAvoidedValue, localeConfig)}
        subline="Recovered markdown revenue + NGO credit"
        accent="amber"
        icon={<Banknote className="h-4 w-4" />}
        action={<AssumptionsPopover highlight="pricing" />}
      />
    </section>
  );
}
