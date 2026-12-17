import { Beef, Carrot, CupSoda, Milk, Package, Wheat } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import type { Category } from '../../domain/types';
import { cn } from '../../utils/cn';

const CATEGORY_ICONS: Record<Category, typeof Package> = {
  dairy: Milk,
  bakery: Wheat,
  produce: Carrot,
  packaged: Package,
  beverages: CupSoda,
  meat_frozen: Beef,
};

export interface CategoryTileProps {
  category: Category;
  imageUrl?: string;
  alt: string;
  size?: 'sm' | 'md';
}

export function CategoryTile({ category, imageUrl, alt, size = 'md' }: CategoryTileProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);
  const profile = CATEGORY_PROFILES[category];
  const Icon = CATEGORY_ICONS[category] ?? Package;
  const dim = size === 'sm' ? 'h-9 w-9 rounded-lg' : 'h-10 w-10 rounded-xl';
  const iconDim = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        onError={() => setImgFailed(true)}
        className={cn(dim, 'shrink-0 border border-slate-200 bg-white object-cover')}
      />
    );
  }

  return (
    <div
      className={cn(
        dim,
        'flex shrink-0 items-center justify-center border border-slate-200/70',
        profile.tileBgClass,
        profile.tileTextClass
      )}
      aria-hidden="true"
    >
      <Icon className={iconDim} />
    </div>
  );
}
