import type { Assumptions } from '../config/assumptions';
import type { Donation, ImpactMetrics, InventoryEvent, Product } from './types';

export function computeImpactFromEvents(
  events: InventoryEvent[],
  productsBySku: Record<string, Product>,
  donations: Donation[],
  assumptions: Assumptions
): ImpactMetrics {
  let soldDiscountedUnits = 0;
  let donatedCollectedUnits = 0;
  let kgRescued = 0;
  let donatedKg = 0;
  let co2eSavedKg = 0;
  let wasteAvoidedValue = 0;

  for (const event of events) {
    if (event.type !== 'sold_discounted' && event.type !== 'donation_collected') {
      continue;
    }

    const product = productsBySku[event.sku];
    const unitWeightKg = product ? product.unitWeightG / 1000 : 0;
    const eventKg = event.qty * unitWeightKg;
    const co2Factor = product ? assumptions.co2ePerKg[product.category] : 0;

    if (event.type === 'sold_discounted') {
      soldDiscountedUnits += event.qty;
    } else {
      donatedCollectedUnits += event.qty;
      donatedKg += eventKg;
    }

    kgRescued += eventKg;
    co2eSavedKg += eventKg * co2Factor;
    wasteAvoidedValue += event.value;
  }

  const itemsSaved = soldDiscountedUnits + donatedCollectedUnits;
  const mealsDonated = assumptions.kgPerMeal > 0 ? donatedKg / assumptions.kgPerMeal : 0;

  let inProgressDonationsCount = 0;
  let inProgressUnits = 0;
  let inProgressKg = 0;

  for (const donation of donations) {
    if (donation.status !== 'pending_pickup') continue;
    inProgressDonationsCount += 1;
    for (const line of donation.lines) {
      inProgressUnits += line.quantity;
      const product = productsBySku[line.sku];
      if (product) {
        inProgressKg += (line.quantity * product.unitWeightG) / 1000;
      }
    }
  }

  return {
    itemsSaved,
    soldDiscountedUnits,
    donatedCollectedUnits,
    kgRescued,
    mealsDonated,
    co2eSavedKg,
    wasteAvoidedValue,
    inProgressDonationsCount,
    inProgressUnits,
    inProgressKg,
  };
}
