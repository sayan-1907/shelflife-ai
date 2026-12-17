import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { CATEGORY_LIST, CATEGORY_PROFILES, STORAGE_ZONES } from '../../config/categoryProfiles';
import type { ScannerDraftValues } from '../../data/ocrPresets';
import { getDaysLeft } from '../../domain/clock';
import { getBatchStatus } from '../../domain/status';
import type { Category } from '../../domain/types';
import { useToday } from '../../hooks/useToday';
import { useStore } from '../../store/useStore';
import { Button } from '../ui/Button';
import { CategoryTile } from '../ui/CategoryTile';
import { StatusBadge } from '../ui/StatusBadge';

const ManualProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required.'),
  brand: z.string().trim(),
  category: z.enum(['dairy', 'bakery', 'produce', 'packaged', 'beverages', 'meat_frozen']),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1.'),
  batchCode: z.string().trim().min(1, 'Batch code is required.'),
  price: z.coerce.number().gt(0, 'Price must be greater than 0.'),
  cost: z.coerce.number().gt(0, 'Cost must be greater than 0.'),
  unitWeightG: z.coerce.number().int().min(1, 'Weight (g) must be at least 1.'),
  zone: z.string().trim().min(1, 'Storage zone is required.'),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid expiry date.'),
});

export interface ProductFormProps {
  draft: ScannerDraftValues;
  modeLabel?: string;
  needsExpiryPrompt?: boolean;
  onBack?: () => void;
  onSuccess: () => void;
}

export function ProductForm({
  draft,
  modeLabel,
  needsExpiryPrompt = false,
  onBack,
  onSuccess,
}: ProductFormProps) {
  const today = useToday();
  const addManualItem = useStore((s) => s.addManualItem);

  const [name, setName] = useState(draft.name);
  const [brand, setBrand] = useState(draft.brand);
  const [category, setCategory] = useState<Category>(draft.category);
  const [quantity, setQuantity] = useState(String(draft.quantity));
  const [batchCode, setBatchCode] = useState(draft.batchCode);
  const [price, setPrice] = useState(draft.price > 0 ? String(draft.price) : '');
  const [cost, setCost] = useState(draft.cost > 0 ? String(draft.cost) : '');
  const [unitWeightG, setUnitWeightG] = useState(String(draft.unitWeightG));
  const [zone, setZone] = useState(draft.zone);
  const [expiryDate, setExpiryDate] = useState(draft.expiryDate);
  const [barcode, setBarcode] = useState(draft.barcode);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setName(draft.name);
    setBrand(draft.brand);
    setCategory(draft.category);
    setQuantity(String(draft.quantity));
    setBatchCode(draft.batchCode);
    setPrice(draft.price > 0 ? String(draft.price) : '');
    setCost(draft.cost > 0 ? String(draft.cost) : '');
    setUnitWeightG(String(draft.unitWeightG));
    setZone(draft.zone);
    setExpiryDate(draft.expiryDate);
    setBarcode(draft.barcode);
    setErrors({});
  }, [draft]);

  const numericPrice = Number(price);
  const numericCost = Number(cost);
  const costAbovePrice =
    Number.isFinite(numericPrice) &&
    Number.isFinite(numericCost) &&
    numericPrice > 0 &&
    numericCost > numericPrice;

  const hasValidDate = /^\d{4}-\d{2}-\d{2}$/.test(expiryDate);
  const daysLeft = hasValidDate ? getDaysLeft(expiryDate, today) : null;
  const derivedStatus = daysLeft !== null ? getBatchStatus(category, daysLeft) : null;
  const willQuarantine = daysLeft !== null && daysLeft <= 2;

  const handleCategoryChange = (nextCat: Category) => {
    setCategory(nextCat);
    setZone(CATEGORY_PROFILES[nextCat].defaultZone);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = ManualProductSchema.safeParse({
      name,
      brand,
      category,
      quantity,
      batchCode,
      price,
      cost,
      unitWeightG,
      zone,
      expiryDate,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    addManualItem({
      name: parsed.data.name,
      brand: parsed.data.brand || 'Store Brand',
      category: parsed.data.category,
      barcode: barcode.trim() || undefined,
      imageUrl: draft.imageUrl,
      unitWeightG: parsed.data.unitWeightG,
      price: parsed.data.price,
      cost: parsed.data.cost,
      avgDailySales: draft.avgDailySales,
      batchCode: parsed.data.batchCode,
      quantity: parsed.data.quantity,
      expiryDate: parsed.data.expiryDate,
      zone: parsed.data.zone,
    });

    onSuccess();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {(modeLabel || draft.imageUrl) && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-3">
            <CategoryTile category={category} imageUrl={draft.imageUrl} alt={name || 'Product'} />
            <div>
              {modeLabel && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{modeLabel}</span>
                </div>
              )}
              <div className="text-xs text-slate-600">
                {barcode ? `Barcode: ${barcode}` : 'Review fields before adding to inventory'}
              </div>
            </div>
          </div>
          {derivedStatus && daysLeft !== null && (
            <StatusBadge status={derivedStatus} daysLeft={daysLeft} compact />
          )}
        </div>
      )}

      {needsExpiryPrompt && !hasValidDate && (
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
          <span>
            Open Food Facts does not include expiry dates. Enter the package expiry date below
            before confirming.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="item-name" className="block text-xs font-medium text-slate-700">
            Product name *
          </label>
          <input
            id="item-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Organic Whole Milk 1L"
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="item-brand" className="block text-xs font-medium text-slate-700">
            Brand
          </label>
          <input
            id="item-brand"
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="e.g. MeadowPure"
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label htmlFor="item-category" className="block text-xs font-medium text-slate-700">
            Category *
          </label>
          <select
            id="item-category"
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value as Category)}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {CATEGORY_LIST.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_PROFILES[cat].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="item-zone" className="block text-xs font-medium text-slate-700">
            Storage zone *
          </label>
          <select
            id="item-zone"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {STORAGE_ZONES.map((zOption) => (
              <option key={zOption} value={zOption}>
                {zOption}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="item-expiry" className="block text-xs font-medium text-slate-700">
            Expiry date *
          </label>
          <input
            id="item-expiry"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          {errors.expiryDate && <p className="mt-1 text-xs text-rose-600">{errors.expiryDate}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="item-qty" className="block text-xs font-medium text-slate-700">
              Quantity *
            </label>
            <input
              id="item-qty"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {errors.quantity && <p className="mt-1 text-xs text-rose-600">{errors.quantity}</p>}
          </div>

          <div>
            <label htmlFor="item-batch-code" className="block text-xs font-medium text-slate-700">
              Batch code *
            </label>
            <input
              id="item-batch-code"
              type="text"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {errors.batchCode && <p className="mt-1 text-xs text-rose-600">{errors.batchCode}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="item-price" className="block text-xs font-medium text-slate-700">
              Selling price *
            </label>
            <input
              id="item-price"
              type="number"
              min={0.01}
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="e.g. 68"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {errors.price && <p className="mt-1 text-xs text-rose-600">{errors.price}</p>}
          </div>

          <div>
            <label htmlFor="item-cost" className="block text-xs font-medium text-slate-700">
              Unit cost *
            </label>
            <input
              id="item-cost"
              type="number"
              min={0.01}
              step="any"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="e.g. 54"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {errors.cost && <p className="mt-1 text-xs text-rose-600">{errors.cost}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="item-weight" className="block text-xs font-medium text-slate-700">
              Weight (g) *
            </label>
            <input
              id="item-weight"
              type="number"
              min={1}
              value={unitWeightG}
              onChange={(e) => setUnitWeightG(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {errors.unitWeightG && (
              <p className="mt-1 text-xs text-rose-600">{errors.unitWeightG}</p>
            )}
          </div>

          <div>
            <label htmlFor="item-barcode" className="block text-xs font-medium text-slate-700">
              Barcode (optional)
            </label>
            <input
              id="item-barcode"
              type="text"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="8–14 digits"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>
      </div>

      {costAbovePrice && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            Unit cost is above selling price. You can still add this batch, but flash markdowns
            will be disabled.
          </span>
        </div>
      )}

      {willQuarantine && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            This expiry date is within 2 days (or in the past) — the batch will be quarantined
            for disposal as <strong>Expired - Quarantined</strong> and locked from sale or
            donation.
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        {onBack ? (
          <Button type="button" variant="outline" onClick={onBack}>
            Back to Scanner
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" variant="primary">
          Confirm add
        </Button>
      </div>
    </form>
  );
}
