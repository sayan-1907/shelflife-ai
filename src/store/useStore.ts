import { nanoid } from 'nanoid';
import { toast } from 'sonner';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Assumptions } from '../config/assumptions';
import { CATEGORY_PROFILES } from '../config/categoryProfiles';
import { buildSeed, STORE_VERSION } from '../data/seed';
import { defaultClock, getDaysLeft } from '../domain/clock';
import { buildDispatchMessage, validateDispatch } from '../domain/donations';
import { getAllowedDiscountSteps, getCurrentPrice } from '../domain/pricing';
import { getBatchStatus, isActionAllowed } from '../domain/status';
import type {
  Batch,
  Category,
  DisposalDestination,
  Donation,
  DonationLine,
  DonationStatus,
  InventoryEvent,
  PersistedState,
  Product,
  Role,
} from '../domain/types';
import {
  migratePersistedState,
  PERSIST_KEY,
  safePersistStorage,
  validateOrReseedState,
} from './persist';
import { selectBatchesById, selectProductsBySku } from './selectors';
import {
  createSnapshot,
  popUndoSnapshot,
  pushUndoSnapshot,
  type UndoSnapshot,
} from './undo';

export interface AddBatchInput {
  sku: string;
  batchCode: string;
  quantity: number;
  expiryDate: string;
  zone: string;
  frontShelf?: boolean;
}

export interface AddManualItemInput {
  name: string;
  brand: string;
  category: Category;
  barcode?: string;
  imageUrl?: string;
  unitWeightG: number;
  price: number;
  cost: number;
  avgDailySales?: number;
  batchCode: string;
  quantity: number;
  expiryDate: string;
  zone: string;
  frontShelf?: boolean;
}

export interface DispatchDonationInput {
  ngoId: string;
  pickupStart: string;
  pickupEnd: string;
  note?: string;
}

export interface DispatchDonationResult {
  ok: boolean;
  errors?: string[];
  donation?: Donation;
}

export interface SplitDispatchResult {
  ok: boolean;
  errors?: string[];
  donations?: Donation[];
}

export interface StoreActions {
  addBatch: (input: AddBatchInput) => Batch | null;
  addManualItem: (input: AddManualItemInput) => { product: Product; batch: Batch };
  recordSale: (batchId: string, qty: number) => boolean;
  toggleFrontShelf: (batchId: string) => boolean;
  pullForwardBatch: (earlierBatchId: string, laterBatchId: string) => boolean;
  applyDiscount: (batchId: string, pct: number) => boolean;
  disposeBatch: (batchId: string, destination: DisposalDestination) => boolean;
  addToBasket: (batchId: string, qty: number) => boolean;
  updateBasketQty: (batchId: string, qty: number) => void;
  removeFromBasket: (batchId: string) => void;
  clearBasket: () => void;
  dispatchDonation: (input: DispatchDonationInput) => DispatchDonationResult;
  dispatchSplitDonation: (legs: DispatchDonationInput[], linesPerLeg: DonationLine[][]) => SplitDispatchResult;
  updateDonationStatus: (id: string, status: DonationStatus) => boolean;
  simulateSalesDay: () => number;
  simulateNgoResponse: () => boolean;
  resetDemoData: () => void;
  setRole: (role: Role) => void;
  setActiveNgoId: (ngoId: string) => void;
  updateAssumptions: (partial: Partial<Assumptions>) => void;
  updateStoreSettings: (partial: { storeName?: string; currency?: string; locale?: string }) => void;
  undo: () => boolean;
}

export type ShelfLifeStore = PersistedState & {
  undoStack: UndoSnapshot[];
} & StoreActions;

function safeToastSuccess(message: string, undoAction?: () => void) {
  try {
    if (undoAction) {
      toast.success(message, {
        action: {
          label: 'Undo',
          onClick: undoAction,
        },
      });
    } else {
      toast.success(message);
    }
  } catch {
    // Ignore toast errors outside DOM
  }
}

function safeToastError(message: string) {
  try {
    toast.error(message);
  } catch {
    // Ignore toast errors outside DOM
  }
}

function safeToastInfo(message: string) {
  try {
    toast(message);
  } catch {
    // Ignore toast errors outside DOM
  }
}

const initialSeed = buildSeed(defaultClock.today());

export const useStore = create<ShelfLifeStore>()(
  persist(
    (set, get) => ({
      ...initialSeed,
      undoStack: [],

      addBatch: (input) => {
        const state = get();
        const productsBySku = selectProductsBySku(state.products);
        const product = productsBySku[input.sku];
        if (!product) {
          safeToastError(`Product SKU ${input.sku} not found.`);
          return null;
        }
        const now = defaultClock.now();
        const batch: Batch = {
          id: `batch-${nanoid(6)}`,
          sku: input.sku,
          batchCode: input.batchCode,
          quantity: Math.max(1, Math.round(input.quantity)),
          expiryDate: input.expiryDate,
          zone: input.zone || CATEGORY_PROFILES[product.category].defaultZone,
          frontShelf: input.frontShelf ?? true,
          discountPct: 0,
          receivedAt: now.toISOString(),
        };
        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: now.toISOString(),
          type: 'received',
          sku: product.sku,
          batchId: batch.id,
          qty: batch.quantity,
          value: Math.round(batch.quantity * product.cost),
          meta: { batchCode: batch.batchCode },
        };
        set((s) => ({
          batches: [batch, ...s.batches],
          events: [...s.events, event],
        }));
        safeToastSuccess(`Added ${batch.quantity} × ${product.name} (${batch.batchCode})`);
        return batch;
      },

      addManualItem: (input) => {
        const state = get();
        const now = defaultClock.now();
        const normalizedName = input.name.trim().toLowerCase();
        const existingProduct = state.products.find(
          (p) =>
            (input.barcode && p.barcode && p.barcode === input.barcode) ||
            (p.name.trim().toLowerCase() === normalizedName &&
              p.category === input.category)
        );

        const product: Product = existingProduct ?? {
          sku: `SKU-${nanoid(6).toUpperCase()}`,
          name: input.name.trim(),
          brand: input.brand.trim() || 'Store Brand',
          category: input.category,
          barcode: input.barcode?.trim() || undefined,
          imageUrl: input.imageUrl?.trim() || undefined,
          unitWeightG: Math.max(1, Math.round(input.unitWeightG)),
          price: Math.max(1, Number(input.price)),
          cost: Math.max(1, Number(input.cost)),
          avgDailySales: input.avgDailySales ?? 3,
        };

        const batch: Batch = {
          id: `batch-${nanoid(6)}`,
          sku: product.sku,
          batchCode: input.batchCode.trim() || `B-${nanoid(4).toUpperCase()}`,
          quantity: Math.max(1, Math.round(input.quantity)),
          expiryDate: input.expiryDate,
          zone: input.zone || CATEGORY_PROFILES[product.category].defaultZone,
          frontShelf: input.frontShelf ?? true,
          discountPct: 0,
          receivedAt: now.toISOString(),
        };

        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: now.toISOString(),
          type: 'received',
          sku: product.sku,
          batchId: batch.id,
          qty: batch.quantity,
          value: Math.round(batch.quantity * product.cost),
          meta: { batchCode: batch.batchCode },
        };

        set((s) => ({
          products: existingProduct ? s.products : [product, ...s.products],
          batches: [batch, ...s.batches],
          events: [...s.events, event],
        }));

        safeToastSuccess(`Added ${batch.quantity} × ${product.name} (${batch.batchCode})`);
        return { product, batch };
      },

      recordSale: (batchId, qty) => {
        const state = get();
        const batch = state.batches.find((b) => b.id === batchId);
        if (!batch) return false;
        const product = state.products.find((p) => p.sku === batch.sku);
        if (!product) return false;

        const today = defaultClock.today();
        const daysLeft = getDaysLeft(batch.expiryDate, today);
        const status = getBatchStatus(product.category, daysLeft);
        if (!isActionAllowed(status, 'sell')) {
          safeToastError('Expired food cannot be sold or donated (food safety).');
          return false;
        }

        const soldQty = Math.min(batch.quantity, Math.max(1, Math.round(qty)));
        if (soldQty <= 0) return false;

        const now = defaultClock.now();
        const unitPrice = getCurrentPrice(product.price, batch.discountPct);
        const eventType = batch.discountPct > 0 ? 'sold_discounted' : 'sold_full';
        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: now.toISOString(),
          type: eventType,
          sku: product.sku,
          batchId: batch.id,
          qty: soldQty,
          value: Math.round(soldQty * unitPrice),
          meta: batch.discountPct > 0 ? { discountPct: batch.discountPct } : undefined,
        };

        const snapshot = createSnapshot(`Sale of ${product.name}`, state);

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) =>
            b.id === batchId ? { ...b, quantity: Math.max(0, b.quantity - soldQty) } : b
          ),
          basket: s.basket
            .map((line) =>
              line.batchId === batchId
                ? { ...line, quantity: Math.min(line.quantity, Math.max(0, batch.quantity - soldQty)) }
                : line
            )
            .filter((line) => line.quantity > 0),
          events: [...s.events, event],
        }));

        safeToastSuccess(`Recorded sale: ${soldQty} × ${product.name}`, () => get().undo());
        return true;
      },

      toggleFrontShelf: (batchId) => {
        const state = get();
        const batch = state.batches.find((b) => b.id === batchId);
        if (!batch) return false;
        const product = state.products.find((p) => p.sku === batch.sku);
        if (!product) return false;

        const daysLeft = getDaysLeft(batch.expiryDate, defaultClock.today());
        const status = getBatchStatus(product.category, daysLeft);
        if (status === 'expired') {
          safeToastError('Expired food cannot be moved to front shelf (food safety).');
          return false;
        }

        const nextFront = !batch.frontShelf;
        const snapshot = createSnapshot(`Front shelf toggle (${batch.batchCode})`, state);
        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: defaultClock.now().toISOString(),
          type: 'moved_front',
          sku: product.sku,
          batchId: batch.id,
          qty: batch.quantity,
          value: 0,
          meta: { frontShelf: nextFront ? 1 : 0 },
        };

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) =>
            b.id === batchId ? { ...b, frontShelf: nextFront } : b
          ),
          events: [...s.events, event],
        }));

        safeToastSuccess(
          nextFront
            ? `Moved ${batch.batchCode} to front shelf (FEFO)`
            : `Moved ${batch.batchCode} to standard shelf`,
          () => get().undo()
        );
        return true;
      },

      pullForwardBatch: (earlierBatchId, laterBatchId) => {
        const state = get();
        const earlier = state.batches.find((b) => b.id === earlierBatchId);
        const later = state.batches.find((b) => b.id === laterBatchId);
        if (!earlier || !later) return false;
        const product = state.products.find((p) => p.sku === earlier.sku);
        if (!product) return false;

        const daysLeft = getDaysLeft(earlier.expiryDate, defaultClock.today());
        if (getBatchStatus(product.category, daysLeft) === 'expired') {
          safeToastError('Expired food cannot be pulled to front shelf.');
          return false;
        }

        const snapshot = createSnapshot(`Pull forward ${earlier.batchCode}`, state);
        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: defaultClock.now().toISOString(),
          type: 'moved_front',
          sku: earlier.sku,
          batchId: earlier.id,
          qty: earlier.quantity,
          value: 0,
          meta: { replacedBatch: later.batchCode },
        };

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) => {
            if (b.id === earlierBatchId) return { ...b, frontShelf: true };
            if (b.id === laterBatchId) return { ...b, frontShelf: false };
            return b;
          }),
          events: [...s.events, event],
        }));

        safeToastSuccess(
          `Pulled ${earlier.batchCode} to front shelf ahead of ${later.batchCode}`,
          () => get().undo()
        );
        return true;
      },

      applyDiscount: (batchId, pct) => {
        const state = get();
        const batch = state.batches.find((b) => b.id === batchId);
        if (!batch) return false;
        const product = state.products.find((p) => p.sku === batch.sku);
        if (!product) return false;

        const daysLeft = getDaysLeft(batch.expiryDate, defaultClock.today());
        const status = getBatchStatus(product.category, daysLeft);
        if (!isActionAllowed(status, 'discount')) {
          safeToastError(
            status === 'expired'
              ? 'Expired food cannot be discounted (food safety).'
              : 'Markdowns are enabled for Push to Front and Donate Now batches.'
          );
          return false;
        }

        const stepInfo = getAllowedDiscountSteps(
          product.price,
          product.cost,
          state.settings.assumptions
        );
        if (pct > 0 && !stepInfo.canDiscount) {
          safeToastError(stepInfo.disabledReason ?? 'Margin too thin for discount.');
          return false;
        }

        const clampedPct =
          pct <= 0 ? 0 : Math.min(stepInfo.allowedMaxPct, Math.max(0, Math.round(pct)));

        const snapshot = createSnapshot(`Markdown ${clampedPct}% (${batch.batchCode})`, state);
        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: defaultClock.now().toISOString(),
          type: 'markdown_applied',
          sku: product.sku,
          batchId: batch.id,
          qty: batch.quantity,
          value: Math.round(batch.quantity * getCurrentPrice(product.price, clampedPct)),
          meta: { discountPct: clampedPct },
        };

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) =>
            b.id === batchId ? { ...b, discountPct: clampedPct } : b
          ),
          events: [...s.events, event],
        }));

        safeToastSuccess(
          clampedPct > 0
            ? `Applied ${clampedPct}% markdown to ${product.name} (${batch.batchCode})`
            : `Cleared markdown on ${product.name} (${batch.batchCode})`,
          () => get().undo()
        );
        return true;
      },

      disposeBatch: (batchId, destination) => {
        const state = get();
        const batch = state.batches.find((b) => b.id === batchId);
        if (!batch || batch.quantity <= 0) return false;
        const product = state.products.find((p) => p.sku === batch.sku);
        if (!product) return false;

        const snapshot = createSnapshot(`Dispose ${batch.batchCode}`, state);
        const event: InventoryEvent = {
          id: `evt-${nanoid(8)}`,
          ts: defaultClock.now().toISOString(),
          type: 'disposed',
          sku: product.sku,
          batchId: batch.id,
          qty: batch.quantity,
          value: Math.round(batch.quantity * product.cost),
          meta: { destination },
        };

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) =>
            b.id === batchId ? { ...b, quantity: 0 } : b
          ),
          basket: s.basket.filter((l) => l.batchId !== batchId),
          events: [...s.events, event],
        }));

        safeToastSuccess(
          `Logged disposal (${destination.replace('_', ' ')}) for ${batch.quantity} × ${product.name}`,
          () => get().undo()
        );
        return true;
      },

      addToBasket: (batchId, qty) => {
        const state = get();
        const batch = state.batches.find((b) => b.id === batchId);
        if (!batch || batch.quantity <= 0) return false;
        const product = state.products.find((p) => p.sku === batch.sku);
        if (!product) return false;

        const daysLeft = getDaysLeft(batch.expiryDate, defaultClock.today());
        const status = getBatchStatus(product.category, daysLeft);
        if (status === 'expired') {
          safeToastError('Expired food cannot be sold or donated (food safety).');
          return false;
        }

        const existing = state.basket.find((l) => l.batchId === batchId);
        const requestedTotal = Math.min(
          batch.quantity,
          Math.max(1, (existing?.quantity ?? 0) + Math.round(qty))
        );

        const snapshot = createSnapshot(`Add ${batch.batchCode} to basket`, state);
        const nextBasket: DonationLine[] = existing
          ? state.basket.map((l) =>
              l.batchId === batchId ? { ...l, quantity: requestedTotal } : l
            )
          : [...state.basket, { batchId, sku: batch.sku, quantity: requestedTotal }];

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          basket: nextBasket,
        }));

        safeToastSuccess(`Added ${product.name} (${requestedTotal} units) to NGO basket`, () =>
          get().undo()
        );
        return true;
      },

      updateBasketQty: (batchId, qty) => {
        const state = get();
        const batch = state.batches.find((b) => b.id === batchId);
        const maxQty = batch ? batch.quantity : 0;
        const clamped = Math.round(qty);
        const snapshot = createSnapshot('Update basket quantity', state);

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          basket:
            clamped <= 0 || maxQty <= 0
              ? s.basket.filter((l) => l.batchId !== batchId)
              : s.basket.map((l) =>
                  l.batchId === batchId ? { ...l, quantity: Math.min(maxQty, clamped) } : l
                ),
        }));
      },

      removeFromBasket: (batchId) => {
        const state = get();
        if (!state.basket.some((l) => l.batchId === batchId)) return;
        const snapshot = createSnapshot('Remove from basket', state);
        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          basket: s.basket.filter((l) => l.batchId !== batchId),
        }));
        safeToastInfo('Removed item from donation basket');
      },

      clearBasket: () => {
        const state = get();
        if (state.basket.length === 0) return;
        const snapshot = createSnapshot('Clear donation basket', state);
        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          basket: [],
        }));
        safeToastInfo('Cleared donation basket');
      },

      dispatchDonation: ({ ngoId, pickupStart, pickupEnd, note }) => {
        const state = get();
        const productsBySku = selectProductsBySku(state.products);
        const batchesById = selectBatchesById(state.batches);
        const ngo = state.ngos.find((n) => n.id === ngoId);
        const now = defaultClock.now();
        const startDate = new Date(pickupStart);
        const endDate = new Date(pickupEnd);

        const validation = validateDispatch({
          basket: state.basket,
          batchesById,
          productsBySku,
          ngo,
          pickupStart: startDate,
          pickupEnd: endDate,
          now,
        });

        if (!validation.valid || !ngo) {
          const msg = validation.errors[0] ?? 'Cannot dispatch donation.';
          safeToastError(msg);
          return { ok: false, errors: validation.errors };
        }

        const lines = state.basket
          .filter((l) => l.quantity > 0)
          .map((l) => ({ ...l }));

        const donationId = `don-${nanoid(6)}`;
        const message = buildDispatchMessage({
          id: donationId,
          storeName: state.settings.storeName,
          lines,
          productsBySku,
          batchesById,
          pickupStart: startDate,
          pickupEnd: endDate,
          kgPerMeal: state.settings.assumptions.kgPerMeal,
          today: defaultClock.today(),
        });

        const donation: Donation = {
          id: donationId,
          ngoId: ngo.id,
          lines,
          pickupStart: startDate.toISOString(),
          pickupEnd: endDate.toISOString(),
          status: 'pending_pickup',
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
          message,
          note: note?.trim() || undefined,
        };

        const dispatchEvents: InventoryEvent[] = lines.map((line) => {
          const prod = productsBySku[line.sku];
          const value = prod
            ? Math.round(line.quantity * prod.cost * state.settings.assumptions.donationValueFactor)
            : 0;
          return {
            id: `evt-${nanoid(8)}`,
            ts: now.toISOString(),
            type: 'donation_dispatched',
            sku: line.sku,
            batchId: line.batchId,
            qty: line.quantity,
            value,
            meta: { donationId, ngoId: ngo.id },
          };
        });

        const deductedByBatch = new Map<string, number>();
        for (const l of lines) {
          deductedByBatch.set(l.batchId, (deductedByBatch.get(l.batchId) ?? 0) + l.quantity);
        }

        const snapshot = createSnapshot(`Dispatch to ${ngo.name}`, state);

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) => {
            const deduct = deductedByBatch.get(b.id) ?? 0;
            return deduct > 0 ? { ...b, quantity: Math.max(0, b.quantity - deduct) } : b;
          }),
          donations: [donation, ...s.donations],
          events: [...s.events, ...dispatchEvents],
          basket: [],
        }));

        safeToastSuccess(`Dispatched donation ${donationId} to ${ngo.name}`, () => get().undo());
        return { ok: true, donation };
      },

      dispatchSplitDonation: (legs, linesPerLeg) => {
        const state = get();
        const productsBySku = selectProductsBySku(state.products);
        const batchesById = selectBatchesById(state.batches);
        const now = defaultClock.now();
        const today = defaultClock.today();

        if (legs.length === 0 || legs.length !== linesPerLeg.length) {
          return { ok: false, errors: ['Invalid split donation legs.'] };
        }

        const createdDonations: Donation[] = [];
        const createdEvents: InventoryEvent[] = [];
        const deductedByBatch = new Map<string, number>();

        for (let i = 0; i < legs.length; i++) {
          const leg = legs[i]!;
          const rawLines = linesPerLeg[i] ?? [];
          const lines = rawLines.filter((l) => l.quantity > 0).map((l) => ({ ...l }));
          const ngo = state.ngos.find((n) => n.id === leg.ngoId);
          const startDate = new Date(leg.pickupStart);
          const endDate = new Date(leg.pickupEnd);

          const validation = validateDispatch({
            basket: lines,
            batchesById,
            productsBySku,
            ngo,
            pickupStart: startDate,
            pickupEnd: endDate,
            now,
          });

          if (!validation.valid || !ngo) {
            const msg = validation.errors[0] ?? 'Cannot dispatch split donation.';
            safeToastError(msg);
            return { ok: false, errors: validation.errors };
          }

          const donationId = `don-${nanoid(6)}`;
          const message = buildDispatchMessage({
            id: donationId,
            storeName: state.settings.storeName,
            lines,
            productsBySku,
            batchesById,
            pickupStart: startDate,
            pickupEnd: endDate,
            kgPerMeal: state.settings.assumptions.kgPerMeal,
            today,
          });

          createdDonations.push({
            id: donationId,
            ngoId: ngo.id,
            lines,
            pickupStart: startDate.toISOString(),
            pickupEnd: endDate.toISOString(),
            status: 'pending_pickup',
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
            message,
            note: leg.note?.trim() || undefined,
          });

          for (const line of lines) {
            const prod = productsBySku[line.sku];
            const value = prod
              ? Math.round(
                  line.quantity * prod.cost * state.settings.assumptions.donationValueFactor
                )
              : 0;
            createdEvents.push({
              id: `evt-${nanoid(8)}`,
              ts: now.toISOString(),
              type: 'donation_dispatched',
              sku: line.sku,
              batchId: line.batchId,
              qty: line.quantity,
              value,
              meta: { donationId, ngoId: ngo.id },
            });
            deductedByBatch.set(line.batchId, (deductedByBatch.get(line.batchId) ?? 0) + line.quantity);
          }
        }

        const dispatchedSet = new Set(linesPerLeg.flat().map((l) => l.batchId));
        const snapshot = createSnapshot('Split basket dispatch', state);

        set((s) => ({
          undoStack: pushUndoSnapshot(s.undoStack, snapshot),
          batches: s.batches.map((b) => {
            const deduct = deductedByBatch.get(b.id) ?? 0;
            return deduct > 0 ? { ...b, quantity: Math.max(0, b.quantity - deduct) } : b;
          }),
          donations: [...createdDonations, ...s.donations],
          events: [...s.events, ...createdEvents],
          basket: s.basket.filter((l) => !dispatchedSet.has(l.batchId)),
        }));

        safeToastSuccess(
          `Dispatched ${createdDonations.length} split donations`,
          () => get().undo()
        );
        return { ok: true, donations: createdDonations };
      },

      updateDonationStatus: (id, nextStatus) => {
        const state = get();
        const donation = state.donations.find((d) => d.id === id);
        if (!donation || donation.status !== 'pending_pickup') {
          return false;
        }
        if (nextStatus === 'pending_pickup') return false;

        const now = defaultClock.now();
        const today = defaultClock.today();
        const productsBySku = selectProductsBySku(state.products);
        const batchesById = selectBatchesById(state.batches);

        const newEvents: InventoryEvent[] = [];

        if (nextStatus === 'collected') {
          for (const line of donation.lines) {
            const prod = productsBySku[line.sku];
            const value = prod
              ? Math.round(
                  line.quantity * prod.cost * state.settings.assumptions.donationValueFactor
                )
              : 0;
            newEvents.push({
              id: `evt-${nanoid(8)}`,
              ts: now.toISOString(),
              type: 'donation_collected',
              sku: line.sku,
              batchId: line.batchId,
              qty: line.quantity,
              value,
              meta: { donationId: donation.id, ngoId: donation.ngoId },
            });
          }

          set((s) => ({
            donations: s.donations.map((d) =>
              d.id === id ? { ...d, status: 'collected', updatedAt: now.toISOString() } : d
            ),
            events: [...s.events, ...newEvents],
          }));

          safeToastSuccess(`Donation ${donation.id} marked collected — impact updated!`);
          return true;
        }

        // Rejected, missed, or cancelled: return stock, and auto-dispose if meanwhile expired
        const restoreByBatch = new Map<string, number>();
        for (const line of donation.lines) {
          const batch = batchesById[line.batchId];
          const prod = productsBySku[line.sku];
          const returnValue = prod
            ? Math.round(line.quantity * prod.cost * state.settings.assumptions.donationValueFactor)
            : 0;

          newEvents.push({
            id: `evt-${nanoid(8)}`,
            ts: now.toISOString(),
            type: 'donation_returned',
            sku: line.sku,
            batchId: line.batchId,
            qty: line.quantity,
            value: returnValue,
            meta: { donationId: donation.id, reason: nextStatus },
          });

          if (batch) {
            const daysLeft = getDaysLeft(batch.expiryDate, today);
            if (daysLeft <= 2) {
              newEvents.push({
                id: `evt-${nanoid(8)}`,
                ts: now.toISOString(),
                type: 'disposed',
                sku: line.sku,
                batchId: line.batchId,
                qty: line.quantity,
                value: prod ? Math.round(line.quantity * prod.cost) : 0,
                meta: { destination: 'compost', reason: 'expired_while_pending' },
              });
            } else {
              restoreByBatch.set(
                line.batchId,
                (restoreByBatch.get(line.batchId) ?? 0) + line.quantity
              );
            }
          }
        }

        set((s) => ({
          batches: s.batches.map((b) => {
            const addBack = restoreByBatch.get(b.id) ?? 0;
            return addBack > 0 ? { ...b, quantity: b.quantity + addBack } : b;
          }),
          donations: s.donations.map((d) =>
            d.id === id ? { ...d, status: nextStatus, updatedAt: now.toISOString() } : d
          ),
          events: [...s.events, ...newEvents],
        }));

        safeToastInfo(`Donation ${donation.id} marked ${nextStatus}; stock reconciled.`);
        return true;
      },

      simulateSalesDay: () => {
        const state = get();
        const today = defaultClock.today();
        const now = defaultClock.now();
        const productsBySku = selectProductsBySku(state.products);
        const newEvents: InventoryEvent[] = [];
        let totalUnitsSold = 0;

        // Walk FEFO order per SKU
        const remainingBySku = new Map<string, number>();
        for (const p of state.products) {
          remainingBySku.set(p.sku, p.avgDailySales);
        }

        const sortedBatches = [...state.batches]
          .filter((b) => b.quantity > 0)
          .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

        const soldByBatch = new Map<string, number>();

        for (const batch of sortedBatches) {
          const product = productsBySku[batch.sku];
          if (!product) continue;
          const daysLeft = getDaysLeft(batch.expiryDate, today);
          if (getBatchStatus(product.category, daysLeft) === 'expired') continue;

          const baseRemaining = remainingBySku.get(batch.sku) ?? 0;
          if (baseRemaining <= 0) continue;

          const d = batch.discountPct / 100;
          const elasticity = state.settings.assumptions.elasticity[product.category];
          const boosted = baseRemaining * (1 + elasticity * d);
          const unitsToSell = Math.min(batch.quantity, Math.max(1, Math.round(boosted)));

          if (unitsToSell > 0) {
            soldByBatch.set(batch.id, unitsToSell);
            totalUnitsSold += unitsToSell;
            remainingBySku.set(batch.sku, Math.max(0, baseRemaining - unitsToSell));

            const unitPrice = getCurrentPrice(product.price, batch.discountPct);
            newEvents.push({
              id: `evt-${nanoid(8)}`,
              ts: now.toISOString(),
              type: batch.discountPct > 0 ? 'sold_discounted' : 'sold_full',
              sku: product.sku,
              batchId: batch.id,
              qty: unitsToSell,
              value: Math.round(unitsToSell * unitPrice),
              meta: batch.discountPct > 0 ? { discountPct: batch.discountPct } : undefined,
            });
          }
        }

        set((s) => {
          const nextBatches = s.batches.map((b) => {
            const sold = soldByBatch.get(b.id) ?? 0;
            return sold > 0 ? { ...b, quantity: Math.max(0, b.quantity - sold) } : b;
          });
          const remainingByBatch = new Map(nextBatches.map((b) => [b.id, b.quantity]));
          return {
            batches: nextBatches,
            basket: s.basket
              .map((line) => {
                const avail = remainingByBatch.get(line.batchId) ?? 0;
                return { ...line, quantity: Math.min(line.quantity, avail) };
              })
              .filter((line) => line.quantity > 0),
            events: [...s.events, ...newEvents],
          };
        });

        safeToastSuccess(`Simulated sales day: ${totalUnitsSold} units sold across store`);
        return totalUnitsSold;
      },

      simulateNgoResponse: () => {
        const state = get();
        const pending = state.donations.find((d) => d.status === 'pending_pickup');
        if (!pending) {
          safeToastInfo('No pending NGO pickups to simulate.');
          return false;
        }
        return get().updateDonationStatus(pending.id, 'collected');
      },

      resetDemoData: () => {
        const fresh = buildSeed(defaultClock.today());
        set({
          ...fresh,
          undoStack: [],
        });
        safeToastSuccess('Demo data reset to fresh baseline');
      },

      setRole: (role) => {
        set({ role });
      },

      setActiveNgoId: (activeNgoId) => {
        set({ activeNgoId });
      },

      updateAssumptions: (partial) => {
        set((s) => ({
          settings: {
            ...s.settings,
            assumptions: {
              ...s.settings.assumptions,
              ...partial,
              co2ePerKg: {
                ...s.settings.assumptions.co2ePerKg,
                ...(partial.co2ePerKg ?? {}),
              },
              elasticity: {
                ...s.settings.assumptions.elasticity,
                ...(partial.elasticity ?? {}),
              },
            },
          },
        }));
        safeToastSuccess('Updated calculation assumptions');
      },

      updateStoreSettings: (partial) => {
        set((s) => ({
          settings: {
            ...s.settings,
            ...partial,
          },
        }));
        safeToastSuccess('Updated store settings');
      },

      undo: () => {
        const state = get();
        const { snapshot, rest } = popUndoSnapshot(state.undoStack);
        if (!snapshot) return false;

        set({
          batches: snapshot.batches,
          donations: snapshot.donations,
          events: snapshot.events,
          basket: snapshot.basket,
          undoStack: rest,
        });

        safeToastInfo(`Undid: ${snapshot.label}`);
        return true;
      },
    }),
    {
      name: PERSIST_KEY,
      version: STORE_VERSION,
      storage: safePersistStorage,
      partialize: (state): PersistedState => ({
        version: state.version,
        seedAnchorDate: state.seedAnchorDate,
        products: state.products,
        batches: state.batches,
        ngos: state.ngos,
        donations: state.donations,
        events: state.events,
        basket: state.basket,
        role: state.role,
        activeNgoId: state.activeNgoId,
        settings: state.settings,
      }),
      migrate: (persisted, version) => migratePersistedState(persisted, version),
      merge: (persisted, current) => {
        const validated = validateOrReseedState(persisted);
        return {
          ...current,
          ...validated,
        };
      },
    }
  )
);
