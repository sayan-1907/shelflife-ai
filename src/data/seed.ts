import { addDays, format, startOfDay, subDays } from 'date-fns';
import { cloneAssumptions } from '../config/assumptions';
import { CATEGORY_PROFILES } from '../config/categoryProfiles';
import { DEFAULT_LOCALE_CONFIG } from '../config/locale';
import { shiftIsoDate, shiftIsoTimestamp, toIsoDate } from '../domain/clock';
import { buildDispatchMessage } from '../domain/donations';
import type {
  Batch,
  Category,
  Donation,
  InventoryEvent,
  Ngo,
  PersistedState,
  Product,
} from '../domain/types';

export const STORE_VERSION = 3;

export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SeedRow {
  sku: string;
  name: string;
  brand: string;
  category: Category;
  batchId: string;
  batchCode: string;
  quantity: number;
  expiryOffsetDays: number;
  price: number;
  cost: number;
  avgDailySales: number;
  unitWeightG: number;
  zone: string;
  frontShelf: boolean;
  discountPct: number;
  receivedOffsetDays: number;
}

const SEED_ROWS: SeedRow[] = [
  {
    sku: 'SKU-MILK-01',
    name: 'Organic Whole Milk 1L',
    brand: 'MeadowPure Farms',
    category: 'dairy',
    batchId: 'batch-m-2211',
    batchCode: 'M-2211',
    quantity: 24,
    expiryOffsetDays: 4,
    price: 68,
    cost: 54,
    avgDailySales: 10,
    unitWeightG: 1000,
    zone: 'Chiller',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -4,
  },
  {
    sku: 'SKU-YOG-01',
    name: 'Greek Yogurt 400g',
    brand: 'CremaCraft Dairy',
    category: 'dairy',
    batchId: 'batch-a12',
    batchCode: 'A12',
    quantity: 14,
    expiryOffsetDays: 6,
    price: 120,
    cost: 85,
    avgDailySales: 5,
    unitWeightG: 400,
    zone: 'Chiller',
    frontShelf: false,
    discountPct: 0,
    receivedOffsetDays: -10,
  },
  {
    sku: 'SKU-YOG-01',
    name: 'Greek Yogurt 400g',
    brand: 'CremaCraft Dairy',
    category: 'dairy',
    batchId: 'batch-b04',
    batchCode: 'B04',
    quantity: 60,
    expiryOffsetDays: 14,
    price: 120,
    cost: 85,
    avgDailySales: 5,
    unitWeightG: 400,
    zone: 'Chiller',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -1,
  },
  {
    sku: 'SKU-SOUR-01',
    name: 'Sourdough Loaf',
    brand: 'Hearth & Crumb',
    category: 'bakery',
    batchId: 'batch-s-88',
    batchCode: 'S-88',
    quantity: 12,
    expiryOffsetDays: 5,
    price: 140,
    cost: 80,
    avgDailySales: 4,
    unitWeightG: 450,
    zone: 'Bakery Aisle',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -1,
  },
  {
    sku: 'SKU-BREAD-01',
    name: 'Multigrain Bread 400g',
    brand: 'Hearth & Crumb',
    category: 'bakery',
    batchId: 'batch-mg-31',
    batchCode: 'MG-31',
    quantity: 18,
    expiryOffsetDays: 4,
    price: 55,
    cost: 38,
    avgDailySales: 6,
    unitWeightG: 400,
    zone: 'Bakery Aisle',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -3,
  },
  {
    sku: 'SKU-SPIN-01',
    name: 'Fresh Spinach 250g',
    brand: 'Verdant Harvest',
    category: 'produce',
    batchId: 'batch-sp-17',
    batchCode: 'SP-17',
    quantity: 20,
    expiryOffsetDays: 4,
    price: 40,
    cost: 24,
    avgDailySales: 5,
    unitWeightG: 250,
    zone: 'Produce Bay',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -2,
  },
  {
    sku: 'SKU-TOM-01',
    name: 'Tomatoes 1kg',
    brand: 'Verdant Harvest',
    category: 'produce',
    batchId: 'batch-tm-09',
    batchCode: 'TM-09',
    quantity: 35,
    expiryOffsetDays: 5,
    price: 60,
    cost: 38,
    avgDailySales: 8,
    unitWeightG: 1000,
    zone: 'Produce Bay',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -2,
  },
  {
    sku: 'SKU-BAN-01',
    name: 'Bananas 6pc',
    brand: 'SunValley Farms',
    category: 'produce',
    batchId: 'batch-bn-52',
    batchCode: 'BN-52',
    quantity: 90,
    expiryOffsetDays: 6,
    price: 50,
    cost: 32,
    avgDailySales: 9,
    unitWeightG: 700,
    zone: 'Produce Bay',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -1,
  },
  {
    sku: 'SKU-PASTA-01',
    name: 'Penne Pasta 500g',
    brand: 'Trattoria Pantry',
    category: 'packaged',
    batchId: 'batch-pe-70',
    batchCode: 'PE-70',
    quantity: 60,
    expiryOffsetDays: 120,
    price: 95,
    cost: 62,
    avgDailySales: 3,
    unitWeightG: 500,
    zone: 'Dry Goods',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -15,
  },
  {
    sku: 'SKU-SAUCE-01',
    name: 'Pasta Sauce 400g',
    brand: 'Trattoria Pantry',
    category: 'packaged',
    batchId: 'batch-ps-44',
    batchCode: 'PS-44',
    quantity: 36,
    expiryOffsetDays: 45,
    price: 150,
    cost: 98,
    avgDailySales: 2,
    unitWeightG: 400,
    zone: 'Dry Goods',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -20,
  },
  {
    sku: 'SKU-BISC-01',
    name: 'Cream Biscuits 200g',
    brand: 'GoldenOven Bakes',
    category: 'packaged',
    batchId: 'batch-bs-23',
    batchCode: 'BS-23',
    quantity: 80,
    expiryOffsetDays: 12,
    price: 30,
    cost: 18,
    avgDailySales: 2,
    unitWeightG: 200,
    zone: 'Dry Goods',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -25,
  },
  {
    sku: 'SKU-JUICE-01',
    name: 'Orange Juice 1L',
    brand: 'CitrusPress Co.',
    category: 'beverages',
    batchId: 'batch-oj-15',
    batchCode: 'OJ-15',
    quantity: 24,
    expiryOffsetDays: 18,
    price: 110,
    cost: 72,
    avgDailySales: 3,
    unitWeightG: 1000,
    zone: 'Beverage Aisle',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -10,
  },
  {
    sku: 'SKU-CHICK-01',
    name: 'Chicken Breast 500g',
    brand: 'PrimeCut ColdChain',
    category: 'meat_frozen',
    batchId: 'batch-ck-06',
    batchCode: 'CK-06',
    quantity: 10,
    expiryOffsetDays: 4,
    price: 260,
    cost: 190,
    avgDailySales: 3,
    unitWeightG: 500,
    zone: 'Freezer',
    frontShelf: true,
    discountPct: 0,
    receivedOffsetDays: -3,
  },
  {
    sku: 'SKU-PAN-01',
    name: 'Paneer 200g',
    brand: 'MeadowPure Farms',
    category: 'dairy',
    batchId: 'batch-pr-02',
    batchCode: 'PR-02',
    quantity: 16,
    expiryOffsetDays: -1,
    price: 95,
    cost: 70,
    avgDailySales: 4,
    unitWeightG: 200,
    zone: 'Chiller',
    frontShelf: false,
    discountPct: 0,
    receivedOffsetDays: -6,
  },
  {
    sku: 'SKU-CROIS-01',
    name: 'Butter Croissant 4pc',
    brand: 'Hearth & Crumb',
    category: 'bakery',
    batchId: 'batch-cr-12',
    batchCode: 'CR-12',
    quantity: 8,
    expiryOffsetDays: 2,
    price: 120,
    cost: 70,
    avgDailySales: 3,
    unitWeightG: 240,
    zone: 'Bakery Aisle',
    frontShelf: false,
    discountPct: 0,
    receivedOffsetDays: -3,
  },
];

export const SEED_NGOS: Ngo[] = [
  {
    id: 'ngo-asha',
    name: 'Asha Meals Collective',
    area: 'Indiranagar',
    distanceKm: 1.8,
    acceptedCategories: ['dairy', 'bakery', 'produce', 'packaged'],
    hours: { days: [0, 1, 2, 3, 4, 5, 6], open: '10:00', close: '19:00' },
    rating: 4.8,
    verified: true,
    phone: '+91 00000 00001',
    hasRefrigeration: true,
    capacityKgPerDay: 120,
  },
  {
    id: 'ngo-seva',
    name: 'Seva Basket Food Bank',
    area: 'Koramangala',
    distanceKm: 3.4,
    acceptedCategories: ['packaged', 'beverages', 'produce', 'bakery'],
    hours: { days: [1, 2, 3, 4, 5, 6], open: '09:00', close: '17:00' },
    rating: 4.6,
    verified: true,
    phone: '+91 00000 00002',
    hasRefrigeration: false,
    capacityKgPerDay: 150,
  },
  {
    id: 'ngo-hope',
    name: 'Hope Hands Shelter',
    area: 'Domlur',
    distanceKm: 4.9,
    acceptedCategories: ['dairy', 'bakery', 'produce', 'packaged', 'beverages', 'meat_frozen'],
    hours: { days: [0, 1, 2, 3, 4, 5, 6], open: '07:00', close: '21:00' },
    rating: 4.5,
    verified: true,
    phone: '+91 00000 00003',
    hasRefrigeration: true,
    capacityKgPerDay: 60,
  },
  {
    id: 'ngo-greenplate',
    name: 'GreenPlate Community Kitchen',
    area: 'HSR Layout',
    distanceKm: 6.2,
    acceptedCategories: ['produce', 'dairy', 'meat_frozen', 'packaged'],
    hours: { days: [0, 1, 2, 3, 4, 5, 6], open: '11:00', close: '20:00' },
    rating: 4.9,
    verified: true,
    phone: '+91 00000 00004',
    hasRefrigeration: true,
    capacityKgPerDay: 80,
  },
  {
    id: 'ngo-littlestars',
    name: "Little Stars Children's Home Trust",
    area: 'Ulsoor',
    distanceKm: 7.5,
    acceptedCategories: ['packaged', 'bakery', 'beverages', 'dairy'],
    hours: { days: [0, 1, 2, 3, 4, 5, 6], open: '08:00', close: '18:00' },
    rating: 4.4,
    verified: true,
    phone: '+91 00000 00005',
    hasRefrigeration: true,
    capacityKgPerDay: 40,
  },
  {
    id: 'ngo-roti',
    name: 'Roti Rescue Volunteers',
    area: 'Whitefield',
    distanceKm: 9.1,
    acceptedCategories: ['bakery', 'produce', 'packaged'],
    hours: { days: [0, 1, 2, 3, 4, 5, 6], open: '17:00', close: '22:00' },
    rating: 4.2,
    verified: true,
    phone: '+91 00000 00006',
    hasRefrigeration: false,
    capacityKgPerDay: 50,
  },
];

export function buildSeed(todayInput: Date): PersistedState {
  const today = startOfDay(todayInput);
  const seedAnchorDate = toIsoDate(today);
  const assumptions = cloneAssumptions();
  const rand = createMulberry32(20261215);

  const productMap = new Map<string, Product>();
  const batches: Batch[] = [];

  for (const row of SEED_ROWS) {
    if (!productMap.has(row.sku)) {
      productMap.set(row.sku, {
        sku: row.sku,
        name: row.name,
        brand: row.brand,
        category: row.category,
        unitWeightG: row.unitWeightG,
        price: row.price,
        cost: row.cost,
        avgDailySales: row.avgDailySales,
      });
    }

    batches.push({
      id: row.batchId,
      sku: row.sku,
      batchCode: row.batchCode,
      quantity: row.quantity,
      expiryDate: toIsoDate(addDays(today, row.expiryOffsetDays)),
      zone: row.zone || CATEGORY_PROFILES[row.category].defaultZone,
      frontShelf: row.frontShelf,
      discountPct: row.discountPct,
      receivedAt: addDays(today, row.receivedOffsetDays).toISOString(),
    });
  }

  const products = Array.from(productMap.values());
  const productsBySku = Object.fromEntries(products.map((p) => [p.sku, p]));
  const batchesById = Object.fromEntries(batches.map((b) => [b.id, b]));

  const events: InventoryEvent[] = [];
  const donations: Donation[] = [];
  let eventSeq = 1;

  // 28 days of deterministic historical events (day -28 to day -1)
  for (let daysAgo = 28; daysAgo >= 1; daysAgo--) {
    const dayDate = subDays(today, daysAgo);
    const weekIndex = Math.floor((28 - daysAgo) / 7); // 0 = oldest week, 3 = most recent week

    // Daily full-price sales (2-3 SKUs per day)
    const fullCount = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < fullCount; i++) {
      const product = products[Math.floor(rand() * products.length)]!;
      const qty = Math.max(1, Math.round(product.avgDailySales * (0.4 + rand() * 0.6)));
      const ts = new Date(dayDate);
      ts.setHours(11 + Math.floor(rand() * 8), Math.floor(rand() * 55), 0, 0);
      events.push({
        id: `evt-hist-${eventSeq++}`,
        ts: ts.toISOString(),
        type: 'sold_full',
        sku: product.sku,
        qty,
        value: Math.round(qty * product.price),
      });
    }

    // Daily discounted sales (1-2 SKUs per day, improving over weeks)
    const discCount = 1 + (rand() > 0.45 ? 1 : 0);
    for (let i = 0; i < discCount; i++) {
      const candidates = products.filter(
        (p) => p.category === 'dairy' || p.category === 'bakery' || p.category === 'produce'
      );
      const product = candidates[Math.floor(rand() * candidates.length)]!;
      const qty = Math.max(1, Math.round(2 + rand() * (3 + weekIndex)));
      const discPct = [15, 20, 25, 30][Math.floor(rand() * 4)]!;
      const ts = new Date(dayDate);
      ts.setHours(16 + Math.floor(rand() * 4), Math.floor(rand() * 55), 0, 0);
      events.push({
        id: `evt-hist-${eventSeq++}`,
        ts: ts.toISOString(),
        type: 'sold_discounted',
        sku: product.sku,
        qty,
        value: Math.round(qty * product.price * (1 - discPct / 100)),
        meta: { discountPct: discPct },
      });
    }

    // Collected NGO donations: ~2-3 per week (daysAgo % 3 === 1 or specific cadence -> ~10 total over 28 days)
    if (daysAgo % 3 === 1) {
      const ngo = SEED_NGOS[Math.floor(rand() * SEED_NGOS.length)]!;
      const eligibleProducts = products.filter((p) => {
        if (!ngo.acceptedCategories.includes(p.category)) return false;
        if (CATEGORY_PROFILES[p.category].coldChain && !ngo.hasRefrigeration) return false;
        return true;
      });
      const chosen = eligibleProducts[Math.floor(rand() * eligibleProducts.length)] ?? products[0]!;
      const qty = 6 + Math.floor(rand() * 9) + weekIndex;
      const pickupStart = new Date(dayDate);
      pickupStart.setHours(14, 0, 0, 0);
      const pickupEnd = new Date(dayDate);
      pickupEnd.setHours(15, 0, 0, 0);
      const donationId = `don-hist-${daysAgo}`;
      const value = Math.round(qty * chosen.cost * assumptions.donationValueFactor);

      donations.push({
        id: donationId,
        ngoId: ngo.id,
        lines: [{ batchId: `hist-batch-${daysAgo}`, sku: chosen.sku, quantity: qty }],
        pickupStart: pickupStart.toISOString(),
        pickupEnd: pickupEnd.toISOString(),
        status: 'collected',
        createdAt: new Date(pickupStart.getTime() - 2 * 3600 * 1000).toISOString(),
        updatedAt: pickupEnd.toISOString(),
        message: `Surplus Food Pickup - ${DEFAULT_LOCALE_CONFIG.storeName} (${qty} x ${chosen.name})`,
      });

      events.push({
        id: `evt-hist-${eventSeq++}`,
        ts: new Date(pickupStart.getTime() - 2 * 3600 * 1000).toISOString(),
        type: 'donation_dispatched',
        sku: chosen.sku,
        qty,
        value,
        meta: { donationId, ngoId: ngo.id },
      });

      events.push({
        id: `evt-hist-${eventSeq++}`,
        ts: pickupEnd.toISOString(),
        type: 'donation_collected',
        sku: chosen.sku,
        qty,
        value,
        meta: { donationId, ngoId: ngo.id },
      });
    }

    // Disposed events declining week over week:
    // week 0: 5 days/wk ~5-8 units; week 1: 4 days/wk ~4-6; week 2: 2 days/wk ~2-4; week 3: 1 day/wk ~1-2
    const wasteProbByWeek = [0.7, 0.5, 0.3, 0.16];
    const maxWasteQtyByWeek = [8, 6, 4, 2];
    if (rand() < (wasteProbByWeek[weekIndex] ?? 0.2)) {
      const wastePool = products.filter(
        (p) => p.category === 'produce' || p.category === 'bakery' || p.category === 'dairy'
      );
      const product = wastePool[Math.floor(rand() * wastePool.length)]!;
      const maxQ = maxWasteQtyByWeek[weekIndex] ?? 2;
      const qty = 1 + Math.floor(rand() * maxQ);
      const ts = new Date(dayDate);
      ts.setHours(20, 15, 0, 0);
      events.push({
        id: `evt-hist-${eventSeq++}`,
        ts: ts.toISOString(),
        type: 'disposed',
        sku: product.sku,
        qty,
        value: Math.round(qty * product.cost),
        meta: { destination: 'compost' },
      });
    }
  }

  // Pending pickup donation to Asha Meals: 6 Multigrain Bread + 8 Spinach (already deducted from stock above)
  const pendingPickupStart = new Date(today);
  pendingPickupStart.setHours(17, 0, 0, 0);
  const pendingPickupEnd = new Date(today);
  pendingPickupEnd.setHours(18, 0, 0, 0);
  const pendingCreated = new Date(today);
  pendingCreated.setHours(9, 30, 0, 0);

  const pendingLines = [
    { batchId: 'batch-mg-31', sku: 'SKU-BREAD-01', quantity: 6 },
    { batchId: 'batch-sp-17', sku: 'SKU-SPIN-01', quantity: 8 },
  ];

  const pendingId = 'don-pending-asha-1';
  const pendingMessage = buildDispatchMessage({
    id: pendingId,
    storeName: DEFAULT_LOCALE_CONFIG.storeName,
    lines: pendingLines,
    productsBySku,
    batchesById,
    pickupStart: pendingPickupStart,
    pickupEnd: pendingPickupEnd,
    kgPerMeal: assumptions.kgPerMeal,
    today,
  });

  donations.unshift({
    id: pendingId,
    ngoId: 'ngo-asha',
    lines: pendingLines,
    pickupStart: pendingPickupStart.toISOString(),
    pickupEnd: pendingPickupEnd.toISOString(),
    status: 'pending_pickup',
    createdAt: pendingCreated.toISOString(),
    updatedAt: pendingCreated.toISOString(),
    message: pendingMessage,
    note: 'Side receiving dock; ask for Ramesh.',
  });

  for (const line of pendingLines) {
    const prod = productsBySku[line.sku]!;
    events.push({
      id: `evt-hist-${eventSeq++}`,
      ts: pendingCreated.toISOString(),
      type: 'donation_dispatched',
      sku: line.sku,
      batchId: line.batchId,
      qty: line.quantity,
      value: Math.round(line.quantity * prod.cost * assumptions.donationValueFactor),
      meta: { donationId: pendingId, ngoId: 'ngo-asha' },
    });
  }

  // Sort events ascending by timestamp
  events.sort((a, b) => a.ts.localeCompare(b.ts));

  return {
    version: STORE_VERSION,
    seedAnchorDate,
    products,
    batches,
    ngos: SEED_NGOS,
    donations,
    events,
    basket: [],
    role: 'store',
    activeNgoId: 'ngo-asha',
    settings: {
      storeName: DEFAULT_LOCALE_CONFIG.storeName,
      currency: DEFAULT_LOCALE_CONFIG.currency,
      locale: DEFAULT_LOCALE_CONFIG.locale,
      assumptions,
    },
  };
}

export function rebaseSeedState(state: PersistedState, todayInput: Date): PersistedState {
  const today = startOfDay(todayInput);
  const todayIso = toIsoDate(today);
  if (!state.seedAnchorDate || state.seedAnchorDate >= todayIso) {
    return state;
  }

  const anchorDate = startOfDay(new Date(`${state.seedAnchorDate}T00:00:00`));
  const deltaDays = Math.round((today.getTime() - anchorDate.getTime()) / (24 * 60 * 60 * 1000));
  if (deltaDays <= 0) return state;

  return {
    ...state,
    seedAnchorDate: todayIso,
    batches: state.batches.map((b) => ({
      ...b,
      expiryDate: shiftIsoDate(b.expiryDate, deltaDays),
      receivedAt: shiftIsoTimestamp(b.receivedAt, deltaDays),
    })),
    donations: state.donations.map((d) => ({
      ...d,
      pickupStart: shiftIsoTimestamp(d.pickupStart, deltaDays),
      pickupEnd: shiftIsoTimestamp(d.pickupEnd, deltaDays),
      createdAt: shiftIsoTimestamp(d.createdAt, deltaDays),
      updatedAt: shiftIsoTimestamp(d.updatedAt, deltaDays),
    })),
    events: state.events.map((e) => ({
      ...e,
      ts: shiftIsoTimestamp(e.ts, deltaDays),
    })),
  };
}

export function formatSeedDateForDisplay(iso: string): string {
  return format(new Date(`${iso}T00:00:00`), 'dd MMM yyyy');
}
