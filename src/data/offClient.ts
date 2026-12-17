import { z } from 'zod';
import type { Category } from '../domain/types';
import { mapOffCategoriesToCategory } from './offCategoryMap';

export const OFF_CACHE_PREFIX = 'shelflife:off:';
export const OFF_TIMEOUT_MS = 6000;

const OffResponseSchema = z.object({
  status: z.number(),
  code: z.string().optional(),
  product: z
    .object({
      code: z.string().optional(),
      product_name: z.string().optional(),
      brands: z.string().optional(),
      categories_tags: z.array(z.string()).optional(),
      quantity: z.string().optional(),
      product_quantity: z.union([z.number(), z.string()]).optional(),
      image_front_small_url: z.string().optional(),
    })
    .optional(),
});

export interface OffProductMatch {
  barcode: string;
  name: string;
  brand: string;
  category: Category;
  unitWeightG: number;
  imageUrl?: string;
  fromCache?: boolean;
}

export type OffLookupErrorCode =
  | 'invalid_barcode'
  | 'not_found'
  | 'timeout'
  | 'offline'
  | 'malformed'
  | 'network';

export type OffLookupResult =
  | { ok: true; product: OffProductMatch }
  | { ok: false; code: OffLookupErrorCode; message: string };

export function isValidBarcode(barcode: string): boolean {
  return /^\d{8,14}$/.test(barcode.trim());
}

export function parseUnitWeightGrams(
  productQuantity?: number | string,
  quantityText?: string
): number {
  if (typeof productQuantity === 'number' && Number.isFinite(productQuantity) && productQuantity > 0) {
    return Math.round(productQuantity);
  }
  if (typeof productQuantity === 'string') {
    const num = Number(productQuantity);
    if (Number.isFinite(num) && num > 0) {
      return Math.round(num);
    }
  }
  if (quantityText) {
    const match = quantityText.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml)/);
    if (match) {
      const value = Number(match[1]);
      const unit = match[2];
      if (Number.isFinite(value) && value > 0) {
        if (unit === 'kg' || unit === 'l') return Math.round(value * 1000);
        return Math.round(value);
      }
    }
  }
  return 250;
}

function readCachedOffProduct(barcode: string): OffProductMatch | null {
  try {
    const raw = window.localStorage.getItem(`${OFF_CACHE_PREFIX}${barcode}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OffProductMatch;
    if (parsed && typeof parsed.name === 'string' && typeof parsed.barcode === 'string') {
      return { ...parsed, fromCache: true };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedOffProduct(barcode: string, product: OffProductMatch): void {
  try {
    window.localStorage.setItem(`${OFF_CACHE_PREFIX}${barcode}`, JSON.stringify(product));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export async function lookupOpenFoodFacts(
  rawBarcode: string,
  fetchImpl: typeof fetch = fetch
): Promise<OffLookupResult> {
  const barcode = rawBarcode.trim();
  if (!isValidBarcode(barcode)) {
    return {
      ok: false,
      code: 'invalid_barcode',
      message: 'Barcode must be 8 to 14 digits only.',
    };
  }

  const cached = readCachedOffProduct(barcode);
  if (cached) {
    return { ok: true, product: cached };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      code: 'offline',
      message: 'You appear to be offline. Enter product details manually below.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), OFF_TIMEOUT_MS);

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
    barcode
  )}.json?fields=code,product_name,brands,categories_tags,quantity,product_quantity,image_front_small_url`;

  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) {
      return {
        ok: false,
        code: res.status === 404 ? 'not_found' : 'network',
        message:
          res.status === 404
            ? `Barcode ${barcode} was not found in Open Food Facts. Complete details manually.`
            : `Open Food Facts returned status ${res.status}. Switched to Manual Entry.`,
      };
    }

    const json: unknown = await res.json();
    const parsed = OffResponseSchema.safeParse(json);
    if (!parsed.success) {
      return {
        ok: false,
        code: 'malformed',
        message: 'Unexpected response from Open Food Facts. Switched to Manual Entry.',
      };
    }

    if (parsed.data.status !== 1 || !parsed.data.product) {
      return {
        ok: false,
        code: 'not_found',
        message: `Barcode ${barcode} not found in Open Food Facts. Switched to Manual Entry.`,
      };
    }

    const p = parsed.data.product;
    const name = p.product_name?.trim() || `Packaged Item ${barcode}`;
    const brand = p.brands?.split(',')[0]?.trim() || 'Store Brand';
    const category = mapOffCategoriesToCategory(p.categories_tags);
    const unitWeightG = parseUnitWeightGrams(p.product_quantity, p.quantity);
    const imageUrl = p.image_front_small_url?.trim() || undefined;

    const match: OffProductMatch = {
      barcode,
      name,
      brand,
      category,
      unitWeightG,
      imageUrl,
    };

    writeCachedOffProduct(barcode, match);
    return { ok: true, product: match };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        code: 'timeout',
        message: 'Open Food Facts lookup timed out after 6 seconds. Switched to Manual Entry.',
      };
    }
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        code: 'timeout',
        message: 'Open Food Facts lookup timed out after 6 seconds. Switched to Manual Entry.',
      };
    }
    return {
      ok: false,
      code: 'network',
      message: 'Could not reach Open Food Facts. Switched to Manual Entry.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
