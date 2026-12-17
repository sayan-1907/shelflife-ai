import { describe, expect, it } from 'vitest';
import { buildSeed } from '../data/seed';
import { createFixedClock } from '../domain/clock';
import { computeFefoRiskMap, findBatchConflicts } from '../domain/risk';
import type { Batch, Product } from '../domain/types';

describe('FEFO predicted waste and batch conflicts', () => {
  it('computes exact seed risk values (bananas 36 at risk, biscuits 56 at risk)', () => {
    const clock = createFixedClock('2026-12-15T10:00:00');
    const seed = buildSeed(clock.today());
    const productsBySku = Object.fromEntries(seed.products.map((p) => [p.sku, p]));
    const riskMap = computeFefoRiskMap(seed.batches, productsBySku, clock.today());

    expect(riskMap['batch-bn-52']?.atRiskQty).toBe(36);
    expect(riskMap['batch-bn-52']?.risk).toBe('medium');

    expect(riskMap['batch-bs-23']?.atRiskQty).toBe(56);
    expect(riskMap['batch-bs-23']?.risk).toBe('high');
  });

  it('allocates sales capacity across multiple batches in FEFO order', () => {
    const clock = createFixedClock('2026-12-15T09:00:00');
    const productsBySku: Record<string, Product> = {
      'SKU-1': {
        sku: 'SKU-1',
        name: 'Test Item',
        brand: 'Brand',
        category: 'dairy',
        unitWeightG: 500,
        price: 100,
        cost: 60,
        avgDailySales: 5,
      },
    };
    const batches: Batch[] = [
      {
        id: 'b-later',
        sku: 'SKU-1',
        batchCode: 'LATER',
        quantity: 30,
        expiryDate: '2026-12-20', // +5d -> total capacity 25
        zone: 'Chiller',
        frontShelf: true,
        discountPct: 0,
        receivedAt: '2026-12-14T00:00:00.000Z',
      },
      {
        id: 'b-earlier',
        sku: 'SKU-1',
        batchCode: 'EARLIER',
        quantity: 10,
        expiryDate: '2026-12-17', // +2d -> capacity 10, sellable 10
        zone: 'Chiller',
        frontShelf: false,
        discountPct: 0,
        receivedAt: '2026-12-13T00:00:00.000Z',
      },
    ];

    const riskMap = computeFefoRiskMap(batches, productsBySku, clock.today());
    expect(riskMap['b-earlier']?.sellable).toBe(10);
    expect(riskMap['b-earlier']?.atRiskQty).toBe(0);
    // Later batch: 5 * 5 - 10 = 15 sellable, 15 at risk (50% -> high)
    expect(riskMap['b-later']?.sellable).toBe(15);
    expect(riskMap['b-later']?.atRiskQty).toBe(15);
    expect(riskMap['b-later']?.risk).toBe('high');
  });

  it('detects Greek Yogurt A12 vs B04 conflict in seed data', () => {
    const clock = createFixedClock('2026-12-15T10:00:00');
    const seed = buildSeed(clock.today());
    const productsBySku = Object.fromEntries(seed.products.map((p) => [p.sku, p]));
    const conflicts = findBatchConflicts(seed.batches, productsBySku, clock.today());

    expect(conflicts.length).toBe(1);
    expect(conflicts[0]?.earlierBatch.batchCode).toBe('A12');
    expect(conflicts[0]?.laterBatch.batchCode).toBe('B04');
  });
});
