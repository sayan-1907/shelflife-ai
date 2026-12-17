import { useMemo } from 'react';
import { ImpactSummaryCards } from '../components/analytics/ImpactSummaryCards';
import { Outcomes28DaysCard } from '../components/analytics/Outcomes28DaysCard';
import { PredictedWasteCard } from '../components/analytics/PredictedWasteCard';
import { RescueTrendCard } from '../components/analytics/RescueTrendCard';
import { StockHealthCard } from '../components/analytics/StockHealthCard';
import { AppShell } from '../components/layout/AppShell';
import { useToday } from '../hooks/useToday';
import { selectAnalyticsSnapshot } from '../store/selectors';
import { useStore } from '../store/useStore';

export function AnalyticsPage() {
  const today = useToday();
  const batches = useStore((s) => s.batches);
  const products = useStore((s) => s.products);
  const donations = useStore((s) => s.donations);
  const events = useStore((s) => s.events);
  const settings = useStore((s) => s.settings);

  const snapshot = useMemo(
    () =>
      selectAnalyticsSnapshot(
        { batches, products, donations, events, settings },
        today
      ),
    [batches, products, donations, events, settings, today]
  );

  return (
    <AppShell
      title="Waste & Rescue Analytics"
      subtitle="Event-sourced outcomes, weekly rescue trends, and CO₂e impact"
    >
      <div className="space-y-5">
        <ImpactSummaryCards impact={snapshot.impact} />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <StockHealthCard data={snapshot.stockHealth} />
          <Outcomes28DaysCard data={snapshot.outcomes28Days} />
          <RescueTrendCard
            weeklyData={snapshot.weeklyTrend}
            daily7Data={snapshot.daily7Trend}
          />
          <PredictedWasteCard data={snapshot.predictedWasteByCategory} />
        </div>
      </div>
    </AppShell>
  );
}
