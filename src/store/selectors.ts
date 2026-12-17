import {
  computeOutcomes28Days,
  computePredictedWasteByCategory,
  computeRescueTrend,
  computeStockHealth,
  type Outcome28DaysPoint,
  type PredictedWasteCategoryPoint,
  type RescueTrendPoint,
  type StockHealthPoint,
} from '../domain/analytics';
import { getDaysLeft } from '../domain/clock';
import { computeImpactFromEvents } from '../domain/impact';
import { matchNgosToBasket, suggestSplitBasket, summarizeBasket } from '../domain/matching';
import { getCurrentPrice } from '../domain/pricing';
import { computeFefoRiskMap, findBatchConflicts } from '../domain/risk';
import { getBatchStatus } from '../domain/status';
import type {
  Batch,
  BatchConflict,
  Donation,
  DonationLine,
  EnrichedBatch,
  ImpactMetrics,
  InventoryEvent,
  Ngo,
  NgoMatchResult,
  PersistedState,
  Product,
  SplitBasketSuggestion,
} from '../domain/types';

export function selectProductsBySku(products: Product[]): Record<string, Product> {
  const map: Record<string, Product> = {};
  for (const product of products) {
    map[product.sku] = product;
  }
  return map;
}

export function selectBatchesById(batches: Batch[]): Record<string, Batch> {
  const map: Record<string, Batch> = {};
  for (const batch of batches) {
    map[batch.id] = batch;
  }
  return map;
}

export function selectEnrichedBatches(
  state: Pick<PersistedState, 'batches' | 'products'>,
  today: Date
): EnrichedBatch[] {
  const productsBySku = selectProductsBySku(state.products);
  const riskMap = computeFefoRiskMap(state.batches, productsBySku, today);
  const enriched: EnrichedBatch[] = [];

  for (const batch of state.batches) {
    if (batch.quantity <= 0) continue;
    const product = productsBySku[batch.sku];
    if (!product) continue;

    const daysLeft = getDaysLeft(batch.expiryDate, today);
    const status = getBatchStatus(product.category, daysLeft);
    const riskInfo = riskMap[batch.id] ?? {
      batchId: batch.id,
      sellable: batch.quantity,
      atRiskQty: 0,
      ratio: 0,
      risk: 'low' as const,
    };

    const currentPrice = getCurrentPrice(product.price, batch.discountPct);
    const valueAtCost = batch.quantity * product.cost;
    const valueAtRisk = riskInfo.atRiskQty * product.cost;

    enriched.push({
      batch,
      product,
      daysLeft,
      status,
      sellable: riskInfo.sellable,
      atRiskQty: riskInfo.atRiskQty,
      riskRatio: riskInfo.ratio,
      risk: riskInfo.risk,
      currentPrice,
      valueAtCost,
      valueAtRisk,
    });
  }

  return enriched;
}

export function selectBatchConflicts(
  state: Pick<PersistedState, 'batches' | 'products'>,
  today: Date
): BatchConflict[] {
  const productsBySku = selectProductsBySku(state.products);
  return findBatchConflicts(state.batches, productsBySku, today);
}

export function selectImpactMetrics(
  state: Pick<PersistedState, 'events' | 'products' | 'donations' | 'settings'>
): ImpactMetrics {
  const productsBySku = selectProductsBySku(state.products);
  return computeImpactFromEvents(
    state.events,
    productsBySku,
    state.donations,
    state.settings.assumptions
  );
}

export interface KpiSummary {
  activeUnits: number;
  activeValueAtCost: number;
  expiringSoonUnits: number;
  predictedWasteUnits: number;
  donateNowUnits: number;
  donateNowKg: number;
  donateNowMeals: number;
  urgent48hBatchCount: number;
  urgent48hUnits: number;
  impact: ImpactMetrics;
}

export function selectKpiSummary(
  state: Pick<PersistedState, 'batches' | 'products' | 'donations' | 'events' | 'settings'>,
  today: Date
): KpiSummary {
  const enriched = selectEnrichedBatches(state, today);
  const impact = selectImpactMetrics(state);

  let activeUnits = 0;
  let activeValueAtCost = 0;
  let expiringSoonUnits = 0;
  let predictedWasteUnits = 0;
  let donateNowUnits = 0;
  let donateNowKg = 0;
  let urgent48hBatchCount = 0;
  let urgent48hUnits = 0;

  for (const item of enriched) {
    if (item.status !== 'expired') {
      activeUnits += item.batch.quantity;
      activeValueAtCost += item.valueAtCost;
      predictedWasteUnits += item.atRiskQty;
    }

    if (item.status === 'push_to_front' || item.status === 'donate_now') {
      expiringSoonUnits += item.batch.quantity;
    }

    if (item.status === 'donate_now') {
      donateNowUnits += item.batch.quantity;
      donateNowKg += (item.batch.quantity * item.product.unitWeightG) / 1000;
    }

    if (item.daysLeft > 2 && item.daysLeft <= 5) {
      urgent48hBatchCount += 1;
      urgent48hUnits += item.batch.quantity;
    }
  }

  const donateNowMeals =
    state.settings.assumptions.kgPerMeal > 0
      ? donateNowKg / state.settings.assumptions.kgPerMeal
      : 0;

  return {
    activeUnits,
    activeValueAtCost,
    expiringSoonUnits,
    predictedWasteUnits,
    donateNowUnits,
    donateNowKg,
    donateNowMeals,
    urgent48hBatchCount,
    urgent48hUnits,
    impact,
  };
}

export function selectNgoMatches(
  state: Pick<PersistedState, 'basket' | 'products' | 'ngos'>,
  now: Date
): NgoMatchResult[] {
  const productsBySku = selectProductsBySku(state.products);
  return matchNgosToBasket(state.basket, productsBySku, state.ngos, now);
}

export function selectSplitBasketSuggestion(
  state: Pick<PersistedState, 'basket' | 'batches' | 'products' | 'ngos'>,
  now: Date
): SplitBasketSuggestion | null {
  const productsBySku = selectProductsBySku(state.products);
  const batchesById = selectBatchesById(state.batches);
  return suggestSplitBasket(state.basket, batchesById, productsBySku, state.ngos, now);
}

export function selectBasketSummary(
  basket: DonationLine[],
  products: Product[],
  assumptions: PersistedState['settings']['assumptions']
) {
  const productsBySku = selectProductsBySku(products);
  const summary = summarizeBasket(basket, productsBySku);
  const estimatedMeals =
    assumptions.kgPerMeal > 0 ? summary.totalKg / assumptions.kgPerMeal : 0;
  let estimatedValue = 0;
  for (const line of basket) {
    const p = productsBySku[line.sku];
    if (p) {
      estimatedValue += line.quantity * p.cost * assumptions.donationValueFactor;
    }
  }
  return {
    ...summary,
    estimatedMeals,
    estimatedValue,
  };
}

export function selectPendingDonationsForNgo(
  donations: Donation[],
  ngoId: string
): Donation[] {
  return donations.filter((d) => d.ngoId === ngoId);
}

export function selectRecentEvents(events: InventoryEvent[], limit = 25): InventoryEvent[] {
  return [...events].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, limit);
}

export function selectNgosById(ngos: Ngo[]): Record<string, Ngo> {
  const map: Record<string, Ngo> = {};
  for (const ngo of ngos) {
    map[ngo.id] = ngo;
  }
  return map;
}

export interface AnalyticsSnapshot {
  stockHealth: StockHealthPoint[];
  outcomes28Days: Outcome28DaysPoint[];
  weeklyTrend: RescueTrendPoint[];
  daily7Trend: RescueTrendPoint[];
  predictedWasteByCategory: PredictedWasteCategoryPoint[];
  impact: ImpactMetrics;
}

export function selectAnalyticsSnapshot(
  state: Pick<PersistedState, 'batches' | 'products' | 'donations' | 'events' | 'settings'>,
  today: Date
): AnalyticsSnapshot {
  const enriched = selectEnrichedBatches(state, today);
  return {
    stockHealth: computeStockHealth(enriched),
    outcomes28Days: computeOutcomes28Days(state.events, today),
    weeklyTrend: computeRescueTrend(state.events, today, 'weekly'),
    daily7Trend: computeRescueTrend(state.events, today, 'daily7'),
    predictedWasteByCategory: computePredictedWasteByCategory(enriched),
    impact: selectImpactMetrics(state),
  };
}
