import { useEffect, useMemo, useState } from 'react';
import { BatchConflictsSection } from '../components/fefo/BatchConflictsSection';
import { DiscountSimulator } from '../components/fefo/DiscountSimulator';
import { EarlyWarningSection } from '../components/fefo/EarlyWarningSection';
import { PriorityQueueSection } from '../components/fefo/PriorityQueueSection';
import { AppShell } from '../components/layout/AppShell';
import { useToday } from '../hooks/useToday';
import { selectBatchConflicts, selectEnrichedBatches } from '../store/selectors';
import { useStore } from '../store/useStore';

export function FefoPage() {
  const today = useToday();
  const batches = useStore((s) => s.batches);
  const products = useStore((s) => s.products);

  const enriched = useMemo(
    () => selectEnrichedBatches({ batches, products }, today),
    [batches, products, today]
  );

  const conflicts = useMemo(
    () => selectBatchConflicts({ batches, products }, today),
    [batches, products, today]
  );

  const priorityQueue = useMemo(
    () =>
      enriched
        .filter((item) => item.status === 'push_to_front')
        .sort((a, b) => {
          if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
          return b.atRiskQty - a.atRiskQty;
        }),
    [enriched]
  );

  const earlyWarnings = useMemo(
    () =>
      enriched
        .filter(
          (item) =>
            item.status === 'fresh' && (item.risk === 'medium' || item.risk === 'high')
        )
        .sort((a, b) => b.atRiskQty - a.atRiskQty),
    [enriched]
  );

  const selectableBatches = useMemo(
    () =>
      enriched
        .filter((item) => item.status !== 'expired')
        .sort((a, b) => a.daysLeft - b.daysLeft),
    [enriched]
  );

  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  useEffect(() => {
    const stillExists =
      selectedBatchId && selectableBatches.some((b) => b.batch.id === selectedBatchId);
    if (!stillExists) {
      const defaultBatch =
        priorityQueue[0]?.batch.id ??
        earlyWarnings[0]?.batch.id ??
        selectableBatches[0]?.batch.id ??
        null;
      setSelectedBatchId(defaultBatch);
    }
  }, [selectedBatchId, priorityQueue, earlyWarnings, selectableBatches]);

  const selectedItem =
    selectableBatches.find((b) => b.batch.id === selectedBatchId) ??
    selectableBatches[0] ??
    null;

  return (
    <AppShell
      title="FEFO Priority & Dynamic Pricing"
      subtitle="Shelf rotation conflicts, predicted-waste early warnings, and elasticity markdown simulator"
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <BatchConflictsSection conflicts={conflicts} onSelectBatch={setSelectedBatchId} />
          <PriorityQueueSection
            items={priorityQueue}
            selectedBatchId={selectedItem?.batch.id ?? null}
            onSelectBatch={setSelectedBatchId}
          />
          <EarlyWarningSection
            items={earlyWarnings}
            selectedBatchId={selectedItem?.batch.id ?? null}
            onSelectBatch={setSelectedBatchId}
          />
        </div>

        <div className="lg:col-span-5">
          <DiscountSimulator
            selectableBatches={selectableBatches}
            selectedItem={selectedItem}
            onSelectBatch={setSelectedBatchId}
          />
        </div>
      </div>
    </AppShell>
  );
}
