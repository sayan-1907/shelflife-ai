export type CategoryKey =
  | 'dairy'
  | 'bakery'
  | 'produce'
  | 'packaged'
  | 'beverages'
  | 'meat_frozen';

export interface Assumptions {
  kgPerMeal: number;
  donationValueFactor: number;
  co2ePerKg: Record<CategoryKey, number>;
  elasticity: Record<CategoryKey, number>;
  minDiscount: number;
  maxDiscount: number;
}

export const ASSUMPTIONS: Assumptions = {
  kgPerMeal: 0.544, // about 1.2 lb per meal, a commonly used conversion
  donationValueFactor: 0.35, // share of cost basis credited as donation value (avoided disposal + CSR). Heuristic.
  co2ePerKg: {
    produce: 1.0,
    bakery: 1.3,
    dairy: 3.2,
    packaged: 2.0,
    beverages: 0.9,
    meat_frozen: 9.0,
  }, // illustrative defaults
  elasticity: {
    dairy: 2.5,
    bakery: 3.0,
    produce: 2.5,
    packaged: 1.5,
    beverages: 1.5,
    meat_frozen: 2.0,
  },
  minDiscount: 0.1,
  maxDiscount: 0.5,
};

export function cloneAssumptions(source: Assumptions = ASSUMPTIONS): Assumptions {
  return {
    kgPerMeal: source.kgPerMeal,
    donationValueFactor: source.donationValueFactor,
    co2ePerKg: { ...source.co2ePerKg },
    elasticity: { ...source.elasticity },
    minDiscount: source.minDiscount,
    maxDiscount: source.maxDiscount,
  };
}
