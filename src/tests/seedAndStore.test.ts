import { beforeEach, describe, expect, it } from 'vitest';
import { buildSeed, rebaseSeedState, STORE_VERSION } from '../data/seed';
import { createFixedClock, getDaysLeft, toIsoDate } from '../domain/clock';
import { computeFefoRiskMap } from '../domain/risk';
import { getBatchStatus } from '../domain/status';
import { migratePersistedState, validateOrReseedState } from '../store/persist';
import { useStore } from '../store/useStore';

describe('seed generator, re-basing, persistence, and store undo', () => {
  beforeEach(() => {
    useStore.getState().resetDemoData();
  });

  it('produces exact expected status and risk for every row in section 7 for arbitrary today', () => {
    const testDates = ['2026-01-10', '2026-12-15', '2027-06-30'];

    for (const dateStr of testDates) {
      const today = createFixedClock(`${dateStr}T09:00:00`).today();
      const seed = buildSeed(today);
      const productsBySku = Object.fromEntries(seed.products.map((p) => [p.sku, p]));
      const riskMap = computeFefoRiskMap(seed.batches, productsBySku, today);

      const byCode = Object.fromEntries(seed.batches.map((b) => [b.batchCode, b]));
      const statusOf = (code: string) => {
        const b = byCode[code]!;
        const p = productsBySku[b.sku]!;
        return getBatchStatus(p.category, getDaysLeft(b.expiryDate, today));
      };

      expect(statusOf('M-2211')).toBe('donate_now');
      expect(statusOf('A12')).toBe('push_to_front');
      expect(byCode['A12']?.frontShelf).toBe(false);
      expect(statusOf('B04')).toBe('fresh');
      expect(byCode['B04']?.frontShelf).toBe(true);
      expect(statusOf('S-88')).toBe('push_to_front');
      expect(statusOf('MG-31')).toBe('donate_now');
      expect(statusOf('SP-17')).toBe('donate_now');
      expect(statusOf('TM-09')).toBe('push_to_front');
      expect(statusOf('BN-52')).toBe('fresh');
      expect(riskMap[byCode['BN-52']!.id]?.risk).toBe('medium');
      expect(riskMap[byCode['BN-52']!.id]?.atRiskQty).toBe(36);
      expect(statusOf('PE-70')).toBe('fresh');
      expect(statusOf('PS-44')).toBe('fresh');
      expect(statusOf('BS-23')).toBe('donate_now');
      expect(riskMap[byCode['BS-23']!.id]?.risk).toBe('high');
      expect(riskMap[byCode['BS-23']!.id]?.atRiskQty).toBe(56);
      expect(statusOf('OJ-15')).toBe('push_to_front');
      expect(statusOf('CK-06')).toBe('donate_now');
      expect(statusOf('PR-02')).toBe('expired');
      expect(statusOf('CR-12')).toBe('expired');
      expect(seed.donations.some((d) => d.status === 'pending_pickup')).toBe(true);
    }
  });

  it('rebases anchor dates, batch expiries, events, and donations forward by delta', () => {
    const day1 = createFixedClock('2026-12-01T10:00:00').today();
    const day5 = createFixedClock('2026-12-05T10:00:00').today();
    const seedDay1 = buildSeed(day1);
    const rebased = rebaseSeedState(seedDay1, day5);

    expect(rebased.seedAnchorDate).toBe('2026-12-05');
    const milkDay1 = seedDay1.batches.find((b) => b.batchCode === 'M-2211')!;
    const milkRebased = rebased.batches.find((b) => b.batchCode === 'M-2211')!;
    expect(milkDay1.expiryDate).toBe('2026-12-05');
    expect(milkRebased.expiryDate).toBe('2026-12-09');
  });

  it('reseeds on invalid persisted data or mismatched version', () => {
    const today = createFixedClock('2026-12-15T10:00:00').today();
    const fallbackCorrupt = validateOrReseedState({ broken: true }, today);
    expect(fallbackCorrupt.version).toBe(STORE_VERSION);
    expect(fallbackCorrupt.batches.length).toBe(15);

    const fallbackOldVersion = migratePersistedState({ version: 1 }, 1, today);
    expect(fallbackOldVersion.version).toBe(STORE_VERSION);
    expect(fallbackOldVersion.seedAnchorDate).toBe(toIsoDate(today));
  });

  it('supports undo stack and auto-disposes returned batches that expired while pending', () => {
    const store = useStore.getState();
    const beforeFront = store.batches.find((b) => b.id === 'batch-a12')!.frontShelf;
    expect(beforeFront).toBe(false);

    store.toggleFrontShelf('batch-a12');
    expect(useStore.getState().batches.find((b) => b.id === 'batch-a12')!.frontShelf).toBe(true);
    expect(useStore.getState().undoStack.length).toBe(1);

    useStore.getState().undo();
    expect(useStore.getState().batches.find((b) => b.id === 'batch-a12')!.frontShelf).toBe(false);

    // Pending donation restoration when a batch has expired meanwhile:
    // Force batch-mg-31 expiryDate to yesterday while pending donation exists
    useStore.setState((s) => ({
      batches: s.batches.map((b) =>
        b.id === 'batch-mg-31' ? { ...b, expiryDate: '2020-01-01' } : b
      ),
    }));
    const eventsBefore = useStore.getState().events.length;
    useStore.getState().updateDonationStatus('don-pending-asha-1', 'cancelled');
    const afterState = useStore.getState();
    // Multigrain bread was expired, so its 6 units are auto-logged disposed (qty stays 18, not 24)
    expect(afterState.batches.find((b) => b.id === 'batch-mg-31')?.quantity).toBe(18);
    // Spinach is still valid, so its 8 units are restored (20 + 8 = 28)
    expect(afterState.batches.find((b) => b.id === 'batch-sp-17')?.quantity).toBe(28);
    expect(
      afterState.events
        .slice(eventsBefore)
        .some((e) => e.type === 'disposed' && e.batchId === 'batch-mg-31')
    ).toBe(true);
  });

  it('clamps basket quantities to remaining stock after simulateSalesDay', () => {
    const milk = useStore.getState().batches.find((b) => b.batchCode === 'M-2211')!;
    useStore.getState().addToBasket(milk.id, milk.quantity); // 24 units in basket
    expect(useStore.getState().basket.find((l) => l.batchId === milk.id)?.quantity).toBe(24);

    useStore.getState().simulateSalesDay();

    const updatedMilk = useStore.getState().batches.find((b) => b.id === milk.id)!;
    const updatedBasketLine = useStore.getState().basket.find((l) => l.batchId === milk.id);
    expect(updatedMilk.quantity).toBeLessThan(24);
    expect(updatedBasketLine?.quantity).toBe(updatedMilk.quantity);
  });
});
