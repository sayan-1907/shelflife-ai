import { describe, expect, it } from 'vitest';
import { SEED_NGOS } from '../data/seed';
import { validateDispatch } from '../domain/donations';
import type { Batch, Product } from '../domain/types';

describe('donation dispatch validation', () => {
  const now = new Date(2026, 11, 15, 11, 0, 0); // 2026-12-15 11:00
  const asha = SEED_NGOS.find((n) => n.id === 'ngo-asha')!; // 10:00-19:00 daily
  const productsBySku: Record<string, Product> = {
    'SKU-1': {
      sku: 'SKU-1',
      name: 'Milk 1L',
      brand: 'Farm',
      category: 'dairy',
      unitWeightG: 1000,
      price: 68,
      cost: 54,
      avgDailySales: 10,
    },
  };
  const batchesById: Record<string, Batch> = {
    'b-1': {
      id: 'b-1',
      sku: 'SKU-1',
      batchCode: 'M-1',
      quantity: 10,
      expiryDate: '2026-12-19',
      zone: 'Chiller',
      frontShelf: true,
      discountPct: 0,
      receivedAt: '2026-12-12T00:00:00.000Z',
    },
  };
  const basket = [{ batchId: 'b-1', sku: 'SKU-1', quantity: 5 }];

  it('rejects pickup in the past', () => {
    const res = validateDispatch({
      basket,
      batchesById,
      productsBySku,
      ngo: asha,
      pickupStart: new Date(2026, 11, 15, 10, 0, 0),
      pickupEnd: new Date(2026, 11, 15, 11, 0, 0),
      now,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.toLowerCase().includes('future'))).toBe(true);
  });

  it('rejects pickup on or after expiry date', () => {
    const res = validateDispatch({
      basket,
      batchesById,
      productsBySku,
      ngo: asha,
      pickupStart: new Date(2026, 11, 19, 11, 0, 0),
      pickupEnd: new Date(2026, 11, 19, 12, 0, 0),
      now,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.toLowerCase().includes('before 2026-12-19'))).toBe(true);
  });

  it('rejects batches within 2 days of expiry (disposal cutoff)', () => {
    const nearExpiryBatches: Record<string, Batch> = {
      'b-1': {
        ...batchesById['b-1']!,
        expiryDate: '2026-12-17', // +2 days -> disposal cutoff
      },
    };
    const res = validateDispatch({
      basket,
      batchesById: nearExpiryBatches,
      productsBySku,
      ngo: asha,
      pickupStart: new Date(2026, 11, 15, 14, 0, 0),
      pickupEnd: new Date(2026, 11, 15, 15, 0, 0),
      now,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.toLowerCase().includes('within 2 days'))).toBe(true);
  });

  it('rejects pickup outside NGO hours', () => {
    const res = validateDispatch({
      basket,
      batchesById,
      productsBySku,
      ngo: asha,
      pickupStart: new Date(2026, 11, 15, 20, 0, 0),
      pickupEnd: new Date(2026, 11, 15, 21, 0, 0),
      now,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.toLowerCase().includes('hours'))).toBe(true);
  });

  it('accepts valid future pickup within NGO hours and before expiry', () => {
    const res = validateDispatch({
      basket,
      batchesById,
      productsBySku,
      ngo: asha,
      pickupStart: new Date(2026, 11, 15, 14, 0, 0),
      pickupEnd: new Date(2026, 11, 15, 15, 0, 0),
      now,
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });
});
