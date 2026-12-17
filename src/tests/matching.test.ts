import { describe, expect, it } from 'vitest';
import { SEED_NGOS } from '../data/seed';
import { matchNgosToBasket, suggestSplitBasket } from '../domain/matching';
import type { Batch, DonationLine, Product } from '../domain/types';

const productsBySku: Record<string, Product> = {
  'SKU-MILK': {
    sku: 'SKU-MILK',
    name: 'Milk',
    brand: 'Farm',
    category: 'dairy',
    unitWeightG: 1000,
    price: 68,
    cost: 54,
    avgDailySales: 10,
  },
  'SKU-CHICK': {
    sku: 'SKU-CHICK',
    name: 'Chicken',
    brand: 'Prime',
    category: 'meat_frozen',
    unitWeightG: 500,
    price: 260,
    cost: 190,
    avgDailySales: 3,
  },
  'SKU-JUICE': {
    sku: 'SKU-JUICE',
    name: 'Juice',
    brand: 'Citrus',
    category: 'beverages',
    unitWeightG: 1000,
    price: 110,
    cost: 72,
    avgDailySales: 3,
  },
};

describe('NGO matching and split basket', () => {
  it('excludes cold-chain categories for NGOs without refrigeration and ranks best match', () => {
    const now = new Date(2026, 11, 15, 11, 30, 0); // Tuesday 11:30
    const basket: DonationLine[] = [{ batchId: 'b-milk', sku: 'SKU-MILK', quantity: 10 }];

    const results = matchNgosToBasket(basket, productsBySku, SEED_NGOS, now);
    const asha = results.find((r) => r.ngo.id === 'ngo-asha')!;
    const seva = results.find((r) => r.ngo.id === 'ngo-seva')!;

    expect(asha.isBestMatch).toBe(true);
    expect(asha.acceptedUnits).toBe(10);
    expect(asha.breakdown.coverage).toBe(50);

    expect(seva.acceptedUnits).toBe(0);
    expect(seva.breakdown.coverage).toBe(0);
    expect(seva.unacceptedReason).toBeTruthy();
  });

  it('detects partial match and suggests a split basket across NGOs', () => {
    const now = new Date(2026, 11, 15, 11, 30, 0);
    const basket: DonationLine[] = [
      { batchId: 'b-milk', sku: 'SKU-MILK', quantity: 10 },
      { batchId: 'b-juice', sku: 'SKU-JUICE', quantity: 10 },
    ];
    const batchesById: Record<string, Batch> = {
      'b-milk': {
        id: 'b-milk',
        sku: 'SKU-MILK',
        batchCode: 'M-1',
        quantity: 10,
        expiryDate: '2026-12-16',
        zone: 'Chiller',
        frontShelf: true,
        discountPct: 0,
        receivedAt: '2026-12-12T00:00:00.000Z',
      },
      'b-juice': {
        id: 'b-juice',
        sku: 'SKU-JUICE',
        batchCode: 'J-1',
        quantity: 10,
        expiryDate: '2026-12-20',
        zone: 'Beverage Aisle',
        frontShelf: true,
        discountPct: 0,
        receivedAt: '2026-12-12T00:00:00.000Z',
      },
    };

    // Hope Hands accepts both dairy & beverages, so check partial with subset lacking Hope Hands:
    const partialNgos = SEED_NGOS.filter((n) => n.id === 'ngo-asha' || n.id === 'ngo-seva');
    const results = matchNgosToBasket(basket, productsBySku, partialNgos, now);
    expect(results[0]?.ngo.id).toBe('ngo-asha');
    expect(results[0]?.rejectedUnits).toBe(10);

    const split = suggestSplitBasket(basket, batchesById, productsBySku, partialNgos, now);
    expect(split).not.toBeNull();
    expect(split?.assignments.length).toBe(2);
    expect(split?.uncoveredUnits).toBe(0);
  });
});
