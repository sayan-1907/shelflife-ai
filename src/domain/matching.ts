import { getDay } from 'date-fns';
import { CATEGORY_PROFILES } from '../config/categoryProfiles';
import type {
  Batch,
  Category,
  DonationLine,
  Ngo,
  NgoMatchResult,
  Product,
  SplitBasketAssignment,
  SplitBasketSuggestion,
} from './types';

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

export function isCategoryAcceptedByNgo(category: Category, ngo: Ngo): boolean {
  if (!ngo.acceptedCategories.includes(category)) return false;
  if (CATEGORY_PROFILES[category].coldChain && !ngo.hasRefrigeration) return false;
  return true;
}

export function evaluateNgoHoursFit(
  ngo: Ngo,
  now: Date
): {
  hoursFit: number;
  isOpenNow: boolean;
  opensWithin4Hours: boolean;
  opensLaterToday: boolean;
} {
  const day = getDay(now);
  if (!ngo.hours.days.includes(day)) {
    return {
      hoursFit: 0,
      isOpenNow: false,
      opensWithin4Hours: false,
      opensLaterToday: false,
    };
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const openMinutes = parseTimeToMinutes(ngo.hours.open);
  const closeMinutes = parseTimeToMinutes(ngo.hours.close);

  if (nowMinutes >= openMinutes && nowMinutes < closeMinutes) {
    return {
      hoursFit: 15,
      isOpenNow: true,
      opensWithin4Hours: false,
      opensLaterToday: false,
    };
  }

  if (nowMinutes < openMinutes) {
    const minutesUntilOpen = openMinutes - nowMinutes;
    if (minutesUntilOpen <= 240) {
      return {
        hoursFit: 15,
        isOpenNow: false,
        opensWithin4Hours: true,
        opensLaterToday: true,
      };
    }
    return {
      hoursFit: 7,
      isOpenNow: false,
      opensWithin4Hours: false,
      opensLaterToday: true,
    };
  }

  return {
    hoursFit: 0,
    isOpenNow: false,
    opensWithin4Hours: false,
    opensLaterToday: false,
  };
}

export interface BasketSummary {
  totalUnits: number;
  totalKg: number;
  categories: Category[];
  needsCold: boolean;
}

export function summarizeBasket(
  basket: DonationLine[],
  productsBySku: Record<string, Product>
): BasketSummary {
  let totalUnits = 0;
  let totalKg = 0;
  const catSet = new Set<Category>();

  for (const line of basket) {
    if (line.quantity <= 0) continue;
    totalUnits += line.quantity;
    const product = productsBySku[line.sku];
    if (product) {
      totalKg += (line.quantity * product.unitWeightG) / 1000;
      catSet.add(product.category);
    }
  }

  const categories = Array.from(catSet);
  const needsCold = categories.some((c) => CATEGORY_PROFILES[c].coldChain);

  return {
    totalUnits,
    totalKg,
    categories,
    needsCold,
  };
}

export function matchNgosToBasket(
  basket: DonationLine[],
  productsBySku: Record<string, Product>,
  ngos: Ngo[],
  now: Date
): NgoMatchResult[] {
  const summary = summarizeBasket(basket, productsBySku);

  const rawResults: NgoMatchResult[] = ngos.map((ngo) => {
    let acceptedUnits = 0;
    let coldRejected = false;
    let categoryRejected = false;

    for (const line of basket) {
      if (line.quantity <= 0) continue;
      const product = productsBySku[line.sku];
      if (!product) continue;

      if (!ngo.acceptedCategories.includes(product.category)) {
        categoryRejected = true;
        continue;
      }
      if (CATEGORY_PROFILES[product.category].coldChain && !ngo.hasRefrigeration) {
        coldRejected = true;
        continue;
      }
      acceptedUnits += line.quantity;
    }

    const totalUnits = summary.totalUnits;
    const rejectedUnits = Math.max(0, totalUnits - acceptedUnits);
    const coverage = totalUnits > 0 ? 50 * (acceptedUnits / totalUnits) : 0;
    const distance = Math.max(0, 20 * (1 - ngo.distanceKm / 15));
    const hoursEval = evaluateNgoHoursFit(ngo, now);
    const capacity =
      summary.totalKg <= ngo.capacityKgPerDay || summary.totalKg <= 0
        ? 15
        : 15 * (ngo.capacityKgPerDay / summary.totalKg);

    const score = Math.round((coverage + distance + hoursEval.hoursFit + capacity) * 10) / 10;

    let unacceptedReason: string | undefined;
    if (totalUnits > 0 && acceptedUnits === 0) {
      if (coldRejected && !categoryRejected) {
        unacceptedReason = 'Requires refrigeration (no cold chain)';
      } else if (coldRejected && categoryRejected) {
        unacceptedReason = 'No cold chain & categories not accepted';
      } else {
        unacceptedReason = 'Categories in basket not accepted';
      }
    } else if (rejectedUnits > 0) {
      if (coldRejected && !categoryRejected) {
        unacceptedReason = `${rejectedUnits} cold-chain units not accepted`;
      } else {
        unacceptedReason = `${rejectedUnits} units not accepted`;
      }
    }

    return {
      ngo,
      score,
      breakdown: {
        coverage: Math.round(coverage * 10) / 10,
        distance: Math.round(distance * 10) / 10,
        hoursFit: hoursEval.hoursFit,
        capacity: Math.round(capacity * 10) / 10,
      },
      acceptedUnits,
      rejectedUnits,
      totalUnits,
      isOpenNow: hoursEval.isOpenNow,
      opensWithin4Hours: hoursEval.opensWithin4Hours,
      opensLaterToday: hoursEval.opensLaterToday,
      isBestMatch: false,
      unacceptedReason,
    };
  });

  rawResults.sort((a, b) => {
    if ((a.acceptedUnits > 0) !== (b.acceptedUnits > 0)) {
      return a.acceptedUnits > 0 ? -1 : 1;
    }
    if (b.score !== a.score) return b.score - a.score;
    return a.ngo.distanceKm - b.ngo.distanceKm;
  });

  const firstEligible = rawResults.find((r) => r.acceptedUnits > 0);
  if (firstEligible && summary.totalUnits > 0) {
    firstEligible.isBestMatch = true;
  }

  return rawResults;
}

export function suggestSplitBasket(
  basket: DonationLine[],
  _batchesById: Record<string, Batch>,
  productsBySku: Record<string, Product>,
  ngos: Ngo[],
  now: Date
): SplitBasketSuggestion | null {
  const activeLines = basket.filter((l) => l.quantity > 0);
  if (activeLines.length === 0) return null;

  const ranked = matchNgosToBasket(activeLines, productsBySku, ngos, now);
  const best = ranked[0];
  if (!best || best.acceptedUnits === 0 || best.rejectedUnits === 0) {
    return null;
  }

  const assignments: SplitBasketAssignment[] = [];
  let remainingLines = [...activeLines];

  for (const candidate of ranked) {
    if (remainingLines.length === 0) break;
    const acceptedForNgo: DonationLine[] = [];
    const nextRemaining: DonationLine[] = [];

    for (const line of remainingLines) {
      const product = productsBySku[line.sku];
      if (product && isCategoryAcceptedByNgo(product.category, candidate.ngo)) {
        acceptedForNgo.push(line);
      } else {
        nextRemaining.push(line);
      }
    }

    if (acceptedForNgo.length > 0) {
      let units = 0;
      let kg = 0;
      for (const l of acceptedForNgo) {
        units += l.quantity;
        const p = productsBySku[l.sku];
        if (p) kg += (l.quantity * p.unitWeightG) / 1000;
      }
      assignments.push({
        ngo: candidate.ngo,
        lines: acceptedForNgo,
        units,
        kg,
      });
      remainingLines = nextRemaining;
    }

    if (assignments.length >= 2) break;
  }

  if (assignments.length < 2) return null;

  const uncoveredUnits = remainingLines.reduce((sum, l) => sum + l.quantity, 0);

  return {
    assignments,
    uncoveredUnits,
  };
}
