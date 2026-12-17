import type { Assumptions, CategoryKey } from '../config/assumptions';

export type Category = CategoryKey;
export type Status = 'fresh' | 'push_to_front' | 'donate_now' | 'expired';
export type Risk = 'low' | 'medium' | 'high';
export type DonationStatus = 'pending_pickup' | 'collected' | 'rejected' | 'missed' | 'cancelled';
export type Role = 'store' | 'ngo';
export type DisposalDestination = 'compost' | 'biogas' | 'general_waste';

export interface Product {
  sku: string;
  name: string;
  brand: string;
  category: Category;
  barcode?: string;
  imageUrl?: string;
  unitWeightG: number;
  price: number;
  cost: number;
  avgDailySales: number;
}

export interface Batch {
  id: string;
  sku: string;
  batchCode: string;
  quantity: number;
  expiryDate: string; // yyyy-MM-dd
  zone: string;
  frontShelf: boolean;
  discountPct: number; // 0..50
  receivedAt: string;
}

export interface NgoHours {
  days: number[]; // 0 (Sun) .. 6 (Sat)
  open: string; // HH:mm
  close: string; // HH:mm
}

export interface Ngo {
  id: string;
  name: string;
  area: string;
  distanceKm: number;
  acceptedCategories: Category[];
  hours: NgoHours;
  rating: number;
  verified: boolean;
  phone: string;
  hasRefrigeration: boolean;
  capacityKgPerDay: number;
}

export interface DonationLine {
  batchId: string;
  sku: string;
  quantity: number;
}

export interface Donation {
  id: string;
  ngoId: string;
  lines: DonationLine[];
  pickupStart: string;
  pickupEnd: string;
  status: DonationStatus;
  createdAt: string;
  updatedAt: string;
  message: string;
  note?: string;
}

export type EventType =
  | 'received'
  | 'sold_full'
  | 'sold_discounted'
  | 'markdown_applied'
  | 'moved_front'
  | 'donation_dispatched'
  | 'donation_collected'
  | 'donation_returned'
  | 'disposed';

export interface InventoryEvent {
  id: string;
  ts: string;
  type: EventType;
  sku: string;
  batchId?: string;
  qty: number;
  value: number;
  meta?: Record<string, string | number>;
}

export interface AppSettings {
  storeName: string;
  currency: string;
  locale: string;
  assumptions: Assumptions;
}

export interface PersistedState {
  version: number;
  seedAnchorDate: string; // yyyy-MM-dd
  products: Product[];
  batches: Batch[];
  ngos: Ngo[];
  donations: Donation[];
  events: InventoryEvent[];
  basket: DonationLine[];
  role: Role;
  activeNgoId: string;
  settings: AppSettings;
}

export interface BatchRiskInfo {
  batchId: string;
  sellable: number;
  atRiskQty: number;
  ratio: number;
  risk: Risk;
}

export interface EnrichedBatch {
  batch: Batch;
  product: Product;
  daysLeft: number;
  status: Status;
  sellable: number;
  atRiskQty: number;
  riskRatio: number;
  risk: Risk;
  currentPrice: number;
  valueAtCost: number;
  valueAtRisk: number;
}

export interface BatchConflict {
  sku: string;
  productName: string;
  earlierBatch: Batch;
  laterBatch: Batch;
  earlierDaysLeft: number;
  laterDaysLeft: number;
  gapDays: number;
}

export interface DiscountPoint {
  discountPct: number;
  discountFraction: number;
  velocity: number;
  projectedSold: number;
  projectedRevenue: number;
  clearedPct: number;
  residualAtRisk: number;
  lossIfWasted: number;
  marginTotal: number;
  marginPerUnit: number;
  isRecommended: boolean;
}

export interface DiscountSimulation {
  batchId: string;
  canDiscount: boolean;
  disabledReason?: string;
  allowedMaxPct: number;
  allowedSteps: number[];
  baseline: DiscountPoint;
  points: DiscountPoint[];
  recommendedDiscountPct: number;
  recommendedPoint: DiscountPoint;
}

export interface SellOrDonateRecommendation {
  recommended: 'sell' | 'donate';
  forcedDonate: boolean;
  sellDiscountPct: number;
  sellValue: number;
  donateValue: number;
  estimatedMeals: number;
  reason: string;
}

export interface ImpactMetrics {
  itemsSaved: number;
  soldDiscountedUnits: number;
  donatedCollectedUnits: number;
  kgRescued: number;
  mealsDonated: number;
  co2eSavedKg: number;
  wasteAvoidedValue: number;
  inProgressDonationsCount: number;
  inProgressUnits: number;
  inProgressKg: number;
}

export interface NgoScoreBreakdown {
  coverage: number; // 0..50
  distance: number; // 0..20
  hoursFit: number; // 0..15
  capacity: number; // 0..15
}

export interface NgoMatchResult {
  ngo: Ngo;
  score: number;
  breakdown: NgoScoreBreakdown;
  acceptedUnits: number;
  rejectedUnits: number;
  totalUnits: number;
  isOpenNow: boolean;
  opensWithin4Hours: boolean;
  opensLaterToday: boolean;
  isBestMatch: boolean;
  unacceptedReason?: string;
}

export interface SplitBasketAssignment {
  ngo: Ngo;
  lines: DonationLine[];
  units: number;
  kg: number;
}

export interface SplitBasketSuggestion {
  assignments: SplitBasketAssignment[];
  uncoveredUnits: number;
}

export interface DispatchValidationResult {
  valid: boolean;
  errors: string[];
}
