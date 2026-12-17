import { describe, expect, it } from 'vitest';
import { ASSUMPTIONS } from '../config/assumptions';
import { computeImpactFromEvents } from '../domain/impact';
import type { Donation, InventoryEvent, Product } from '../domain/types';

describe('impact calculation from events', () => {
  const productsBySku: Record<string, Product> = {
    'SKU-1': {
      sku: 'SKU-1',
      name: 'Milk 1L',
      brand: 'Farm',
      category: 'dairy',
      unitWeightG: 1000,
      price: 68,
      cost: 54,
      avgDailySales: 5,
    },
    'SKU-2': {
      sku: 'SKU-2',
      name: 'Bread 400g',
      brand: 'Bake',
      category: 'bakery',
      unitWeightG: 500,
      price: 55,
      cost: 38,
      avgDailySales: 5,
    },
  };

  it('counts sold_discounted and donation_collected only, excluding pending donations', () => {
    const events: InventoryEvent[] = [
      {
        id: 'e1',
        ts: '2026-12-14T10:00:00.000Z',
        type: 'sold_full',
        sku: 'SKU-1',
        qty: 10,
        value: 680,
      },
      {
        id: 'e2',
        ts: '2026-12-14T12:00:00.000Z',
        type: 'sold_discounted',
        sku: 'SKU-1',
        qty: 4,
        value: 218,
      },
      {
        id: 'e3',
        ts: '2026-12-14T15:00:00.000Z',
        type: 'donation_dispatched',
        sku: 'SKU-2',
        qty: 10,
        value: 133,
      },
      {
        id: 'e4',
        ts: '2026-12-14T16:00:00.000Z',
        type: 'donation_collected',
        sku: 'SKU-2',
        qty: 6,
        value: 80,
      },
    ];

    const donations: Donation[] = [
      {
        id: 'don-pending',
        ngoId: 'ngo-asha',
        lines: [{ batchId: 'b2', sku: 'SKU-2', quantity: 10 }],
        pickupStart: '2026-12-15T17:00:00.000Z',
        pickupEnd: '2026-12-15T18:00:00.000Z',
        status: 'pending_pickup',
        createdAt: '2026-12-15T09:00:00.000Z',
        updatedAt: '2026-12-15T09:00:00.000Z',
        message: 'pending',
      },
    ];

    const impact = computeImpactFromEvents(events, productsBySku, donations, ASSUMPTIONS);
    expect(impact.itemsSaved).toBe(10); // 4 + 6
    expect(impact.soldDiscountedUnits).toBe(4);
    expect(impact.donatedCollectedUnits).toBe(6);
    // kgRescued: 4 * 1kg + 6 * 0.5kg = 7 kg
    expect(impact.kgRescued).toBeCloseTo(7, 5);
    // mealsDonated: 3kg / 0.544
    expect(impact.mealsDonated).toBeCloseTo(3 / 0.544, 4);
    // co2e: 4*3.2 + 3*1.3 = 12.8 + 3.9 = 16.7
    expect(impact.co2eSavedKg).toBeCloseTo(16.7, 4);
    expect(impact.inProgressDonationsCount).toBe(1);
    expect(impact.inProgressUnits).toBe(10);
    expect(impact.inProgressKg).toBeCloseTo(5, 5);
  });
});
