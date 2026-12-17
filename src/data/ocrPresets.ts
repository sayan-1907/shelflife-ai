import { addDays } from 'date-fns';
import { CATEGORY_PROFILES } from '../config/categoryProfiles';
import { toIsoDate } from '../domain/clock';
import type { Category } from '../domain/types';

export interface ScannerPreset {
  id: string;
  label: string;
  offsetDays: number;
  name: string;
  brand: string;
  category: Category;
  price: number;
  cost: number;
  unitWeightG: number;
  quantity: number;
  batchCodePrefix: string;
  avgDailySales: number;
  barcode: string;
}

export const SCANNER_PRESETS: ScannerPreset[] = [
  {
    id: 'organic-milk',
    label: 'Organic Milk (+4 days)',
    offsetDays: 4,
    name: 'Organic Whole Milk 1L',
    brand: 'MeadowPure',
    category: 'dairy',
    price: 68,
    cost: 54,
    unitWeightG: 1000,
    quantity: 12,
    batchCodePrefix: 'MLK',
    avgDailySales: 10,
    barcode: '8901234560011',
  },
  {
    id: 'sourdough-bread',
    label: 'Sourdough Bread (+5 days)',
    offsetDays: 5,
    name: 'Sourdough Loaf',
    brand: 'HearthCraft',
    category: 'bakery',
    price: 140,
    cost: 80,
    unitWeightG: 450,
    quantity: 8,
    batchCodePrefix: 'SRD',
    avgDailySales: 4,
    barcode: '8901234560028',
  },
  {
    id: 'greek-yogurt',
    label: 'Greek Yogurt (+10 days)',
    offsetDays: 10,
    name: 'Greek Yogurt 400g',
    brand: 'MeadowPure',
    category: 'dairy',
    price: 120,
    cost: 85,
    unitWeightG: 400,
    quantity: 16,
    batchCodePrefix: 'YGT',
    avgDailySales: 5,
    barcode: '8901234560035',
  },
  {
    id: 'pasta-sauce',
    label: 'Pasta Sauce (+45 days)',
    offsetDays: 45,
    name: 'Pasta Sauce 400g',
    brand: 'PantryGold',
    category: 'packaged',
    price: 150,
    cost: 98,
    unitWeightG: 400,
    quantity: 24,
    batchCodePrefix: 'PAS',
    avgDailySales: 2,
    barcode: '8901234560042',
  },
];

export interface ScannerDraftValues {
  name: string;
  brand: string;
  category: Category;
  quantity: number;
  batchCode: string;
  price: number;
  cost: number;
  unitWeightG: number;
  zone: string;
  expiryDate: string;
  barcode: string;
  imageUrl?: string;
  avgDailySales?: number;
}

export function generateBatchCode(prefix: string): string {
  const num = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${num}`;
}

export function buildPresetDraft(preset: ScannerPreset, today: Date): ScannerDraftValues {
  return {
    name: preset.name,
    brand: preset.brand,
    category: preset.category,
    quantity: preset.quantity,
    batchCode: generateBatchCode(preset.batchCodePrefix),
    price: preset.price,
    cost: preset.cost,
    unitWeightG: preset.unitWeightG,
    zone: CATEGORY_PROFILES[preset.category].defaultZone,
    expiryDate: toIsoDate(addDays(today, preset.offsetDays)),
    barcode: preset.barcode,
    avgDailySales: preset.avgDailySales,
  };
}

export interface SimulatedOcrResult {
  expiryDate: string;
  confidence: number;
  isRealOcr: boolean;
}

export async function runExpiryOcr(today: Date): Promise<SimulatedOcrResult> {
  const realOcrEnabled = import.meta.env.VITE_ENABLE_REAL_OCR === 'true';
  if (realOcrEnabled) {
    try {
      const response = await fetch('/api/ocr-expiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ today: toIsoDate(today) }),
      });
      if (response.ok) {
        const data = (await response.json()) as { expiryDate?: string; confidence?: number };
        if (data.expiryDate && typeof data.confidence === 'number') {
          return {
            expiryDate: data.expiryDate,
            confidence: data.confidence,
            isRealOcr: true,
          };
        }
      }
    } catch {
      // Fall back to demo simulation if serverless endpoint is unavailable
    }
  }

  return {
    expiryDate: toIsoDate(addDays(today, 4)),
    confidence: 96,
    isRealOcr: false,
  };
}
