import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mapOffCategoriesToCategory } from '../data/offCategoryMap';
import { lookupOpenFoodFacts, OFF_CACHE_PREFIX, parseUnitWeightGrams } from '../data/offClient';

describe('offCategoryMap & parseUnitWeightGrams', () => {
  it('maps ordered keyword rules to all six categories and defaults to packaged', () => {
    expect(mapOffCategoriesToCategory(['en:dairies', 'en:milks'])).toBe('dairy');
    expect(mapOffCategoriesToCategory(['en:breads', 'en:pastries'])).toBe('bakery');
    expect(mapOffCategoriesToCategory(['en:fresh-vegetables', 'en:salads'])).toBe('produce');
    expect(mapOffCategoriesToCategory(['en:fruit-juices', 'en:beverages'])).toBe('beverages');
    expect(mapOffCategoriesToCategory(['en:frozen-foods', 'en:poultry'])).toBe('meat_frozen');
    expect(mapOffCategoriesToCategory(['en:snacks', 'en:biscuits'])).toBe('packaged');
    expect(mapOffCategoriesToCategory(undefined)).toBe('packaged');
  });

  it('parses product quantity and text weights into grams', () => {
    expect(parseUnitWeightGrams(400, undefined)).toBe(400);
    expect(parseUnitWeightGrams('1000', undefined)).toBe(1000);
    expect(parseUnitWeightGrams(undefined, '1.5 kg')).toBe(1500);
    expect(parseUnitWeightGrams(undefined, '500 ml')).toBe(500);
    expect(parseUnitWeightGrams(undefined, undefined)).toBe(250);
  });
});

describe('lookupOpenFoodFacts', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('rejects invalid barcodes without calling fetch', async () => {
    const fetchMock = vi.fn();
    const res = await lookupOpenFoodFacts('abc123', fetchMock as unknown as typeof fetch);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('invalid_barcode');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches, validates, caches, and serves cached responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 1,
        code: '8901058851120',
        product: {
          code: '8901058851120',
          product_name: 'Whole Wheat Penne',
          brands: 'SunHarvest, Other',
          categories_tags: ['en:pastas', 'en:dry-goods'],
          product_quantity: 500,
          image_front_small_url: 'https://example.com/penne.jpg',
        },
      }),
    });

    const first = await lookupOpenFoodFacts('8901058851120', fetchMock as unknown as typeof fetch);
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.product.name).toBe('Whole Wheat Penne');
      expect(first.product.brand).toBe('SunHarvest');
      expect(first.product.category).toBe('packaged');
      expect(first.product.unitWeightG).toBe(500);
      expect(first.product.fromCache).toBeUndefined();
    }

    expect(window.localStorage.getItem(`${OFF_CACHE_PREFIX}8901058851120`)).not.toBeNull();

    const second = await lookupOpenFoodFacts(
      '8901058851120',
      fetchMock as unknown as typeof fetch
    );
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.product.fromCache).toBe(true);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('handles status !== 1 as not_found', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 0 }),
    });

    const res = await lookupOpenFoodFacts('8900000000001', fetchMock as unknown as typeof fetch);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('not_found');
    }
  });

  it('handles AbortError as timeout', async () => {
    const abortErr = new DOMException('Aborted', 'AbortError');
    const fetchMock = vi.fn().mockRejectedValue(abortErr);

    const res = await lookupOpenFoodFacts('8900000000002', fetchMock as unknown as typeof fetch);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('timeout');
    }
  });

  it('handles malformed responses safely', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ unexpected: 'payload' }),
    });

    const res = await lookupOpenFoodFacts('8900000000003', fetchMock as unknown as typeof fetch);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('malformed');
    }
  });
});
