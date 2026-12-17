import type { Assumptions } from '../config/assumptions';
import type {
  Batch,
  DiscountPoint,
  DiscountSimulation,
  Product,
  SellOrDonateRecommendation,
} from './types';

export function getCurrentPrice(price: number, discountPct: number): number {
  const clamped = Math.max(0, Math.min(100, discountPct));
  return Math.round(price * (1 - clamped / 100) * 100) / 100;
}

export function getAllowedMaxDiscountFraction(
  price: number,
  cost: number,
  maxDiscount: number
): number {
  if (price <= 0) return 0;
  const costFloorMargin = Math.max(0, 1 - cost / price);
  return Math.max(0, Math.min(maxDiscount, costFloorMargin));
}

export function getAllowedDiscountSteps(
  price: number,
  cost: number,
  assumptions: Pick<Assumptions, 'minDiscount' | 'maxDiscount'>
): {
  canDiscount: boolean;
  allowedMaxFraction: number;
  allowedMaxPct: number;
  steps: number[];
  disabledReason?: string;
} {
  const allowedMaxFraction = getAllowedMaxDiscountFraction(price, cost, assumptions.maxDiscount);
  const minPct = Math.round(assumptions.minDiscount * 100);
  const allowedMaxPct = Math.floor((allowedMaxFraction + 1e-9) * 100);

  if (allowedMaxFraction + 1e-9 < assumptions.minDiscount) {
    return {
      canDiscount: false,
      allowedMaxFraction,
      allowedMaxPct,
      steps: [],
      disabledReason: `Margin (${Math.round(allowedMaxFraction * 100)}%) is below the ${minPct}% minimum discount without selling below cost.`,
    };
  }

  const steps: number[] = [];
  for (let pct = minPct; pct <= allowedMaxPct; pct += 5) {
    steps.push(pct);
  }

  if (steps.length === 0) {
    return {
      canDiscount: false,
      allowedMaxFraction,
      allowedMaxPct,
      steps: [],
      disabledReason: `Margin is too thin for a ${minPct}% discount without selling below cost.`,
    };
  }

  return {
    canDiscount: true,
    allowedMaxFraction,
    allowedMaxPct,
    steps,
  };
}

function buildPoint(
  discountPct: number,
  batch: Batch,
  product: Product,
  daysLeft: number,
  assumptions: Assumptions,
  isRecommended: boolean
): DiscountPoint {
  const d = discountPct / 100;
  const effectiveDays = Math.max(0, daysLeft);
  const elasticity = assumptions.elasticity[product.category];
  const velocity = product.avgDailySales * (1 + elasticity * d);
  const projectedSold = Math.min(batch.quantity, velocity * effectiveDays);
  const unitDiscountedPrice = product.price * (1 - d);
  const projectedRevenue = projectedSold * unitDiscountedPrice;
  const clearedPct = batch.quantity > 0 ? projectedSold / batch.quantity : 0;
  const residualAtRisk = Math.max(0, batch.quantity - projectedSold);
  const lossIfWasted = batch.quantity * product.cost;
  const marginTotal = projectedRevenue - projectedSold * product.cost;
  const marginPerUnit = unitDiscountedPrice - product.cost;

  return {
    discountPct,
    discountFraction: d,
    velocity,
    projectedSold,
    projectedRevenue,
    clearedPct,
    residualAtRisk,
    lossIfWasted,
    marginTotal,
    marginPerUnit,
    isRecommended,
  };
}

export function simulateDiscount(
  batch: Batch,
  product: Product,
  daysLeft: number,
  assumptions: Assumptions
): DiscountSimulation {
  const stepInfo = getAllowedDiscountSteps(product.price, product.cost, assumptions);
  const baseline = buildPoint(0, batch, product, daysLeft, assumptions, false);

  if (!stepInfo.canDiscount) {
    return {
      batchId: batch.id,
      canDiscount: false,
      disabledReason: stepInfo.disabledReason,
      allowedMaxPct: stepInfo.allowedMaxPct,
      allowedSteps: [],
      baseline,
      points: [baseline],
      recommendedDiscountPct: 0,
      recommendedPoint: baseline,
    };
  }

  const candidatePoints = stepInfo.steps.map((pct) =>
    buildPoint(pct, batch, product, daysLeft, assumptions, false)
  );

  let bestPoint = candidatePoints[0]!;
  for (const pt of candidatePoints) {
    if (pt.projectedRevenue > bestPoint.projectedRevenue + 1e-9) {
      bestPoint = pt;
    }
  }

  const recommendedDiscountPct = bestPoint.discountPct;
  const points = [
    baseline,
    ...candidatePoints.map((pt) =>
      pt.discountPct === recommendedDiscountPct ? { ...pt, isRecommended: true } : pt
    ),
  ];
  const recommendedPoint =
    points.find((pt) => pt.discountPct === recommendedDiscountPct) ?? baseline;

  return {
    batchId: batch.id,
    canDiscount: true,
    allowedMaxPct: stepInfo.allowedMaxPct,
    allowedSteps: stepInfo.steps,
    baseline,
    points,
    recommendedDiscountPct,
    recommendedPoint,
  };
}

export function getSellOrDonateRecommendation(
  batch: Batch,
  product: Product,
  daysLeft: number,
  assumptions: Assumptions
): SellOrDonateRecommendation {
  const sim = simulateDiscount(batch, product, daysLeft, assumptions);
  const sellValue = sim.recommendedPoint.projectedRevenue;
  const donateValue = batch.quantity * product.cost * assumptions.donationValueFactor;
  const estimatedMeals = (batch.quantity * product.unitWeightG) / 1000 / assumptions.kgPerMeal;
  const residualRatio =
    batch.quantity > 0 ? sim.recommendedPoint.residualAtRisk / batch.quantity : 0;
  const forcedDonate = daysLeft <= 4 && residualRatio > 0.5;

  let recommended: 'sell' | 'donate';
  let reason: string;

  if (forcedDonate) {
    recommended = 'donate';
    reason =
      'Forced donate heuristic: 4 days or less remaining (near 2-day disposal cutoff) with over 50% projected unsold stock.';
  } else if (donateValue > sellValue) {
    recommended = 'donate';
    reason = 'Heuristic donation recovery value exceeds projected markdown sales revenue.';
  } else {
    recommended = 'sell';
    reason = 'Projected markdown sales revenue exceeds heuristic donation recovery value.';
  }

  return {
    recommended,
    forcedDonate,
    sellDiscountPct: sim.recommendedDiscountPct,
    sellValue,
    donateValue,
    estimatedMeals,
    reason,
  };
}
