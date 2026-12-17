import { describe, expect, it } from 'vitest';
import { ASSUMPTIONS } from '../config/assumptions';
import {
  getAllowedDiscountSteps,
  getCurrentPrice,
  getSellOrDonateRecommendation,
  simulateDiscount,
} from '../domain/pricing';
import type { Batch, Product } from '../domain/types';

const biscuitsProduct: Product = {
  sku: 'SKU-BISC',
  name: 'Cream Biscuits 200g',
  brand: 'GoldenOven',
  category: 'packaged',
  unitWeightG: 200,
  price: 30,
  cost: 18,
  avgDailySales: 2,
};

const biscuitsBatch: Batch = {
  id: 'b-bisc',
  sku: 'SKU-BISC',
  batchCode: 'BS-23',
  quantity: 80,
  expiryDate: '2026-12-27',
  zone: 'Dry Goods',
  frontShelf: true,
  discountPct: 0,
  receivedAt: '2026-12-01T00:00:00.000Z',
};

describe('pricing and markdown simulator', () => {
  it('clamps allowed discounts to cost floor and maxDiscount', () => {
    // Milk: price 68, cost 54 -> max margin 14/68 = 20.58% -> steps [10, 15, 20]
    const milkSteps = getAllowedDiscountSteps(68, 54, ASSUMPTIONS);
    expect(milkSteps.canDiscount).toBe(true);
    expect(milkSteps.steps).toEqual([10, 15, 20]);

    // Thin margin: price 100, cost 92 -> 8% < 10% min -> disabled
    const thinSteps = getAllowedDiscountSteps(100, 92, ASSUMPTIONS);
    expect(thinSteps.canDiscount).toBe(false);
    expect(thinSteps.steps).toEqual([]);
    expect(thinSteps.disabledReason).toBeTruthy();

    // High margin: price 140, cost 80 -> 42.85% -> capped at [10..40]
    const sourdoughSteps = getAllowedDiscountSteps(140, 80, ASSUMPTIONS);
    expect(sourdoughSteps.steps).toEqual([10, 15, 20, 25, 30, 35, 40]);
  });

  it('computes baseline d=0 and recommends revenue-maximizing allowed discount', () => {
    const sim = simulateDiscount(biscuitsBatch, biscuitsProduct, 12, ASSUMPTIONS);
    expect(sim.baseline.discountPct).toBe(0);
    expect(sim.baseline.projectedSold).toBe(24);
    expect(sim.baseline.projectedRevenue).toBe(720);
    expect(sim.recommendedDiscountPct).toBe(15);
    expect(sim.recommendedPoint.projectedRevenue).toBeCloseTo(749.7, 2);
    expect(getCurrentPrice(100, 25)).toBe(75);
  });

  it('forces donate recommendation when daysLeft <= 4 and residualAtRisk > 50%', () => {
    const slowMilkProduct: Product = {
      sku: 'SKU-SLOW',
      name: 'Slow Milk',
      brand: 'Farm',
      category: 'dairy',
      unitWeightG: 1000,
      price: 100,
      cost: 50,
      avgDailySales: 2,
    };
    const urgentBatch: Batch = {
      id: 'b-urgent',
      sku: 'SKU-SLOW',
      batchCode: 'U-1',
      quantity: 30,
      expiryDate: '2026-12-16',
      zone: 'Chiller',
      frontShelf: true,
      discountPct: 0,
      receivedAt: '2026-12-10T00:00:00.000Z',
    };

    const rec = getSellOrDonateRecommendation(urgentBatch, slowMilkProduct, 3, ASSUMPTIONS);
    expect(rec.forcedDonate).toBe(true);
    expect(rec.recommended).toBe('donate');
  });
});
