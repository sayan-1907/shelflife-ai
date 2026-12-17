import type { Category } from '../domain/types';

interface CategoryRule {
  category: Category;
  keywords: string[];
}

const ORDERED_CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'dairy',
    keywords: ['dairies', 'milks', 'yogurts', 'cheeses', 'butters'],
  },
  {
    category: 'bakery',
    keywords: ['breads', 'pastries', 'viennoiseries'],
  },
  {
    category: 'produce',
    keywords: ['fruits', 'vegetables', 'salads'],
  },
  {
    category: 'beverages',
    keywords: ['beverages', 'juices', 'sodas', 'waters', 'teas', 'coffees'],
  },
  {
    category: 'meat_frozen',
    keywords: ['meats', 'poultry', 'fishes', 'frozen'],
  },
];

export function mapOffCategoriesToCategory(tags?: string[] | null): Category {
  if (!tags || tags.length === 0) return 'packaged';
  const normalized = tags.map((t) => t.toLowerCase());

  for (const rule of ORDERED_CATEGORY_RULES) {
    for (const tag of normalized) {
      if (rule.keywords.some((kw) => tag.includes(kw))) {
        return rule.category;
      }
    }
  }

  return 'packaged';
}
