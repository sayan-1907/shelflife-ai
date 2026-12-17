import { differenceInCalendarDays, format, startOfDay, subDays } from 'date-fns';
import { CATEGORY_LIST, CATEGORY_PROFILES } from '../config/categoryProfiles';
import type { Category, EnrichedBatch, InventoryEvent, Product, Status } from './types';

export interface StockHealthPoint {
  status: Status;
  label: string;
  units: number;
  valueAtCost: number;
  color: string;
}

export interface Outcome28DaysPoint {
  key: 'sold_discounted' | 'donation_collected' | 'disposed';
  label: string;
  units: number;
  value: number;
  color: string;
}

export interface RescueTrendPoint {
  label: string;
  soldDiscounted: number;
  donated: number;
  wasted: number;
  soldFull: number;
  wasteRatePct: number;
}

export interface PredictedWasteCategoryPoint {
  category: Category;
  label: string;
  atRiskUnits: number;
  valueAtRisk: number;
}

const STOCK_HEALTH_CONFIG: Array<{ status: Status; label: string; color: string }> = [
  { status: 'fresh', label: 'Fresh', color: '#059669' },
  { status: 'push_to_front', label: 'Push to Front', color: '#d97706' },
  { status: 'donate_now', label: 'Donate Now', color: '#ea580c' },
  { status: 'expired', label: 'Expired', color: '#64748b' },
];

export function computeStockHealth(enriched: EnrichedBatch[]): StockHealthPoint[] {
  const buckets = new Map<Status, { units: number; valueAtCost: number }>();
  for (const cfg of STOCK_HEALTH_CONFIG) {
    buckets.set(cfg.status, { units: 0, valueAtCost: 0 });
  }

  for (const item of enriched) {
    const bucket = buckets.get(item.status);
    if (!bucket) continue;
    bucket.units += item.batch.quantity;
    bucket.valueAtCost += item.valueAtCost;
  }

  return STOCK_HEALTH_CONFIG.map((cfg) => {
    const data = buckets.get(cfg.status)!;
    return {
      status: cfg.status,
      label: cfg.label,
      units: data.units,
      valueAtCost: data.valueAtCost,
      color: cfg.color,
    };
  });
}

export function computeOutcomes28Days(
  events: InventoryEvent[],
  todayInput: Date
): Outcome28DaysPoint[] {
  const today = startOfDay(todayInput);
  const totals: Record<'sold_discounted' | 'donation_collected' | 'disposed', { units: number; value: number }> = {
    sold_discounted: { units: 0, value: 0 },
    donation_collected: { units: 0, value: 0 },
    disposed: { units: 0, value: 0 },
  };

  for (const event of events) {
    if (
      event.type !== 'sold_discounted' &&
      event.type !== 'donation_collected' &&
      event.type !== 'disposed'
    ) {
      continue;
    }

    const eventDate = startOfDay(new Date(event.ts));
    const daysAgo = differenceInCalendarDays(today, eventDate);
    if (daysAgo < 0 || daysAgo > 28) continue;

    totals[event.type].units += event.qty;
    totals[event.type].value += event.value;
  }

  return [
    {
      key: 'sold_discounted',
      label: 'Sold at Markdown',
      units: totals.sold_discounted.units,
      value: totals.sold_discounted.value,
      color: '#d97706',
    },
    {
      key: 'donation_collected',
      label: 'Donated (Collected)',
      units: totals.donation_collected.units,
      value: totals.donation_collected.value,
      color: '#059669',
    },
    {
      key: 'disposed',
      label: 'Wasted (Disposed)',
      units: totals.disposed.units,
      value: totals.disposed.value,
      color: '#e11d48',
    },
  ];
}

function finalizeTrendBucket(
  label: string,
  acc: { soldDiscounted: number; donated: number; wasted: number; soldFull: number }
): RescueTrendPoint {
  const totalOutflow = acc.soldDiscounted + acc.donated + acc.wasted + acc.soldFull;
  const wasteRatePct =
    totalOutflow > 0 ? Math.round((acc.wasted / totalOutflow) * 1000) / 10 : 0;

  return {
    label,
    soldDiscounted: acc.soldDiscounted,
    donated: acc.donated,
    wasted: acc.wasted,
    soldFull: acc.soldFull,
    wasteRatePct,
  };
}

export function computeRescueTrend(
  events: InventoryEvent[],
  todayInput: Date,
  mode: 'weekly' | 'daily7'
): RescueTrendPoint[] {
  const today = startOfDay(todayInput);

  if (mode === 'weekly') {
    const weeks = [
      { label: 'Week 1', soldDiscounted: 0, donated: 0, wasted: 0, soldFull: 0 },
      { label: 'Week 2', soldDiscounted: 0, donated: 0, wasted: 0, soldFull: 0 },
      { label: 'Week 3', soldDiscounted: 0, donated: 0, wasted: 0, soldFull: 0 },
      { label: 'Week 4', soldDiscounted: 0, donated: 0, wasted: 0, soldFull: 0 },
    ];

    for (const event of events) {
      const daysAgo = differenceInCalendarDays(today, startOfDay(new Date(event.ts)));
      if (daysAgo < 0 || daysAgo > 28) continue;

      const idx = daysAgo === 0 ? 3 : Math.min(3, Math.floor((28 - daysAgo) / 7));
      const bucket = weeks[idx]!;
      if (event.type === 'sold_discounted') bucket.soldDiscounted += event.qty;
      else if (event.type === 'donation_collected') bucket.donated += event.qty;
      else if (event.type === 'disposed') bucket.wasted += event.qty;
      else if (event.type === 'sold_full') bucket.soldFull += event.qty;
    }

    return weeks.map((w) => finalizeTrendBucket(w.label, w));
  }

  // Last 7 days daily (today - 6 .. today)
  const dailyMap = new Map<
    string,
    { label: string; soldDiscounted: number; donated: number; wasted: number; soldFull: number }
  >();
  const orderedKeys: string[] = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = subDays(today, offset);
    const key = format(d, 'yyyy-MM-dd');
    orderedKeys.push(key);
    dailyMap.set(key, {
      label: offset === 0 ? 'Today' : format(d, 'dd MMM'),
      soldDiscounted: 0,
      donated: 0,
      wasted: 0,
      soldFull: 0,
    });
  }

  for (const event of events) {
    const key = format(startOfDay(new Date(event.ts)), 'yyyy-MM-dd');
    const bucket = dailyMap.get(key);
    if (!bucket) continue;
    if (event.type === 'sold_discounted') bucket.soldDiscounted += event.qty;
    else if (event.type === 'donation_collected') bucket.donated += event.qty;
    else if (event.type === 'disposed') bucket.wasted += event.qty;
    else if (event.type === 'sold_full') bucket.soldFull += event.qty;
  }

  return orderedKeys.map((key) => {
    const b = dailyMap.get(key)!;
    return finalizeTrendBucket(b.label, b);
  });
}

export function computePredictedWasteByCategory(
  enriched: EnrichedBatch[]
): PredictedWasteCategoryPoint[] {
  const map = new Map<Category, { atRiskUnits: number; valueAtRisk: number }>();
  for (const cat of CATEGORY_LIST) {
    map.set(cat, { atRiskUnits: 0, valueAtRisk: 0 });
  }

  for (const item of enriched) {
    if (item.status === 'expired') continue;
    const entry = map.get(item.product.category);
    if (!entry) continue;
    entry.atRiskUnits += item.atRiskQty;
    entry.valueAtRisk += item.valueAtRisk;
  }

  return CATEGORY_LIST.map((cat) => {
    const data = map.get(cat)!;
    return {
      category: cat,
      label: CATEGORY_PROFILES[cat].shortLabel,
      atRiskUnits: data.atRiskUnits,
      valueAtRisk: data.valueAtRisk,
    };
  });
}

function escapeCsvCell(value: string | number | undefined): string {
  if (value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function eventsToCsv(
  events: InventoryEvent[],
  productsBySku: Record<string, Product>
): string {
  const header = ['id', 'timestamp', 'type', 'sku', 'product_name', 'batch_id', 'qty', 'value', 'meta'];
  const rows = [...events]
    .sort((a, b) => a.ts.localeCompare(b.ts))
    .map((event) => {
      const productName = productsBySku[event.sku]?.name ?? '';
      const metaStr = event.meta ? JSON.stringify(event.meta) : '';
      return [
        escapeCsvCell(event.id),
        escapeCsvCell(event.ts),
        escapeCsvCell(event.type),
        escapeCsvCell(event.sku),
        escapeCsvCell(productName),
        escapeCsvCell(event.batchId),
        escapeCsvCell(event.qty),
        escapeCsvCell(event.value),
        escapeCsvCell(metaStr),
      ].join(',');
    });

  return [header.join(','), ...rows].join('\n');
}
