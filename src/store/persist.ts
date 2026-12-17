import { z } from 'zod';
import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import { DEMO_MODE } from '../config/locale';
import { buildSeed, rebaseSeedState, STORE_VERSION } from '../data/seed';
import { defaultClock } from '../domain/clock';
import type { PersistedState } from '../domain/types';

export const PERSIST_KEY = 'shelflife:v2';

const categorySchema = z.enum([
  'dairy',
  'bakery',
  'produce',
  'packaged',
  'beverages',
  'meat_frozen',
]);

const productSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  brand: z.string(),
  category: categorySchema,
  barcode: z.string().optional(),
  imageUrl: z.string().optional(),
  unitWeightG: z.number().positive(),
  price: z.number().positive(),
  cost: z.number().positive(),
  avgDailySales: z.number().nonnegative(),
});

const batchSchema = z.object({
  id: z.string().min(1),
  sku: z.string().min(1),
  batchCode: z.string().min(1),
  quantity: z.number().nonnegative(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  zone: z.string().min(1),
  frontShelf: z.boolean(),
  discountPct: z.number().min(0).max(100),
  receivedAt: z.string(),
});

const ngoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  area: z.string(),
  distanceKm: z.number().nonnegative(),
  acceptedCategories: z.array(categorySchema),
  hours: z.object({
    days: z.array(z.number().int().min(0).max(6)),
    open: z.string(),
    close: z.string(),
  }),
  rating: z.number(),
  verified: z.boolean(),
  phone: z.string(),
  hasRefrigeration: z.boolean(),
  capacityKgPerDay: z.number().positive(),
});

const donationLineSchema = z.object({
  batchId: z.string().min(1),
  sku: z.string().min(1),
  quantity: z.number().positive(),
});

const donationSchema = z.object({
  id: z.string().min(1),
  ngoId: z.string().min(1),
  lines: z.array(donationLineSchema),
  pickupStart: z.string(),
  pickupEnd: z.string(),
  status: z.enum(['pending_pickup', 'collected', 'rejected', 'missed', 'cancelled']),
  createdAt: z.string(),
  updatedAt: z.string(),
  message: z.string(),
  note: z.string().optional(),
});

const eventSchema = z.object({
  id: z.string().min(1),
  ts: z.string(),
  type: z.enum([
    'received',
    'sold_full',
    'sold_discounted',
    'markdown_applied',
    'moved_front',
    'donation_dispatched',
    'donation_collected',
    'donation_returned',
    'disposed',
  ]),
  sku: z.string().min(1),
  batchId: z.string().optional(),
  qty: z.number().nonnegative(),
  value: z.number().nonnegative(),
  meta: z.record(z.union([z.string(), z.number()])).optional(),
});

const categoryRecordSchema = z.object({
  dairy: z.number(),
  bakery: z.number(),
  produce: z.number(),
  packaged: z.number(),
  beverages: z.number(),
  meat_frozen: z.number(),
});

export const persistedStateSchema = z.object({
  version: z.number(),
  seedAnchorDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  products: z.array(productSchema),
  batches: z.array(batchSchema),
  ngos: z.array(ngoSchema),
  donations: z.array(donationSchema),
  events: z.array(eventSchema),
  basket: z.array(donationLineSchema),
  role: z.enum(['store', 'ngo']),
  activeNgoId: z.string().min(1),
  settings: z.object({
    storeName: z.string().min(1),
    currency: z.string().min(1),
    locale: z.string().min(1),
    assumptions: z.object({
      kgPerMeal: z.number().positive(),
      donationValueFactor: z.number().min(0).max(1),
      co2ePerKg: categoryRecordSchema,
      elasticity: categoryRecordSchema,
      minDiscount: z.number().min(0).max(1),
      maxDiscount: z.number().min(0).max(1),
    }),
  }),
});

const memoryFallback = new Map<string, string>();

export const safeWebStorage: StateStorage = {
  getItem: (name: string): string | null => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(name);
      }
    } catch {
      // Fall back to in-memory storage when localStorage is blocked or unavailable
    }
    return memoryFallback.get(name) ?? null;
  },
  setItem: (name: string, value: string): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(name, value);
        return;
      }
    } catch {
      // Fall back to in-memory storage when quota is exceeded or blocked
    }
    memoryFallback.set(name, value);
  },
  removeItem: (name: string): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(name);
      }
    } catch {
      // Ignore storage removal errors
    }
    memoryFallback.delete(name);
  },
};

export const safePersistStorage = createJSONStorage<PersistedState>(() => safeWebStorage);

export function validateOrReseedState(
  raw: unknown,
  today: Date = defaultClock.today()
): PersistedState {
  const parsed = persistedStateSchema.safeParse(raw);
  if (!parsed.success) {
    return buildSeed(today);
  }
  const valid = parsed.data as PersistedState;
  const normalized: PersistedState = {
    ...valid,
    version: STORE_VERSION,
  };
  return DEMO_MODE ? rebaseSeedState(normalized, today) : normalized;
}

export function migratePersistedState(
  persistedState: unknown,
  version: number,
  today: Date = defaultClock.today()
): PersistedState {
  if (version !== STORE_VERSION || !persistedState || typeof persistedState !== 'object') {
    return buildSeed(today);
  }
  return validateOrReseedState(persistedState, today);
}
