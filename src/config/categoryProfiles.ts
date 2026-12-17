import type { CategoryKey } from './assumptions';

export interface CategoryProfile {
  key: CategoryKey;
  label: string;
  shortLabel: string;
  pushMax: number;
  donateMax: number;
  defaultZone: string;
  coldChain: boolean;
  tileBgClass: string;
  tileTextClass: string;
}

export const CATEGORY_LIST: CategoryKey[] = [
  'dairy',
  'bakery',
  'produce',
  'packaged',
  'beverages',
  'meat_frozen',
];

export const CATEGORY_PROFILES: Record<CategoryKey, CategoryProfile> = {
  dairy: {
    key: 'dairy',
    label: 'Dairy',
    shortLabel: 'Dairy',
    pushMax: 8,
    donateMax: 5,
    defaultZone: 'Chiller',
    coldChain: true,
    tileBgClass: 'bg-sky-50',
    tileTextClass: 'text-sky-700',
  },
  bakery: {
    key: 'bakery',
    label: 'Bakery',
    shortLabel: 'Bakery',
    pushMax: 6,
    donateMax: 4,
    defaultZone: 'Bakery Aisle',
    coldChain: false,
    tileBgClass: 'bg-amber-50',
    tileTextClass: 'text-amber-700',
  },
  produce: {
    key: 'produce',
    label: 'Produce',
    shortLabel: 'Produce',
    pushMax: 5,
    donateMax: 4,
    defaultZone: 'Produce Bay',
    coldChain: false,
    tileBgClass: 'bg-emerald-50',
    tileTextClass: 'text-emerald-700',
  },
  packaged: {
    key: 'packaged',
    label: 'Packaged',
    shortLabel: 'Packaged',
    pushMax: 30,
    donateMax: 14,
    defaultZone: 'Dry Goods',
    coldChain: false,
    tileBgClass: 'bg-indigo-50',
    tileTextClass: 'text-indigo-700',
  },
  beverages: {
    key: 'beverages',
    label: 'Beverages',
    shortLabel: 'Beverages',
    pushMax: 21,
    donateMax: 10,
    defaultZone: 'Beverage Aisle',
    coldChain: false,
    tileBgClass: 'bg-cyan-50',
    tileTextClass: 'text-cyan-700',
  },
  meat_frozen: {
    key: 'meat_frozen',
    label: 'Meat & Frozen',
    shortLabel: 'Meat/Frozen',
    pushMax: 8,
    donateMax: 5,
    defaultZone: 'Freezer',
    coldChain: true,
    tileBgClass: 'bg-rose-50',
    tileTextClass: 'text-rose-700',
  },
};

export const STORAGE_ZONES = [
  'Chiller',
  'Bakery Aisle',
  'Produce Bay',
  'Dry Goods',
  'Beverage Aisle',
  'Freezer',
] as const;
