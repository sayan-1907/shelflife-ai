import { useMemo, useState } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { DispatchModal } from '../components/rescue/DispatchModal';
import { DonateNowQueue } from '../components/rescue/DonateNowQueue';
import { DonationBasketCard } from '../components/rescue/DonationBasketCard';
import { DonationHistory } from '../components/rescue/DonationHistory';
import { NgoDirectory } from '../components/rescue/NgoDirectory';
import { defaultClock } from '../domain/clock';
import { useToday } from '../hooks/useToday';
import {
  selectEnrichedBatches,
  selectNgoMatches,
  selectSplitBasketSuggestion,
} from '../store/selectors';
import { useStore } from '../store/useStore';

export function RescuePage() {
  const today = useToday();
  const batches = useStore((s) => s.batches);
  const products = useStore((s) => s.products);
  const basket = useStore((s) => s.basket);
  const ngos = useStore((s) => s.ngos);

  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [selectedNgoId, setSelectedNgoId] = useState<string | null>(null);

  const todayKey = today.getTime();
  const now = useMemo(() => defaultClock.now(), [todayKey, basket, ngos]);

  const donateNowItems = useMemo(() => {
    const enriched = selectEnrichedBatches({ batches, products }, today);
    return enriched
      .filter((item) => item.status === 'donate_now')
      .sort((a, b) => {
        if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
        return b.atRiskQty - a.atRiskQty;
      });
  }, [batches, products, today]);

  const matches = useMemo(
    () => selectNgoMatches({ basket, products, ngos }, now),
    [basket, products, ngos, now]
  );

  const splitSuggestion = useMemo(
    () => selectSplitBasketSuggestion({ basket, batches, products, ngos }, now),
    [basket, batches, products, ngos, now]
  );

  const handleOpenDispatch = (ngoId?: string) => {
    setSelectedNgoId(ngoId ?? null);
    setDispatchOpen(true);
  };

  return (
    <AppShell
      title="NGO Rescue & Donation Hub"
      subtitle="Match surplus batches with verified local food rescue partners"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <DonationBasketCard onOpenDispatch={() => handleOpenDispatch()} />
            <DonateNowQueue items={donateNowItems} />
          </div>

          <div className="lg:col-span-7">
            <NgoDirectory
              matches={matches}
              splitSuggestion={splitSuggestion}
              hasBasketItems={basket.length > 0}
              onSelectNgoForDispatch={(ngoId) => handleOpenDispatch(ngoId)}
            />
          </div>
        </div>

        <DonationHistory />
      </div>

      <DispatchModal
        open={dispatchOpen}
        onOpenChange={setDispatchOpen}
        initialNgoId={selectedNgoId}
        matches={matches}
      />
    </AppShell>
  );
}
