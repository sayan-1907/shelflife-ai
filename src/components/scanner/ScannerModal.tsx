import * as Tabs from '@radix-ui/react-tabs';
import { AlertCircle, ClipboardEdit, ScanBarcode } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { generateBatchCode, type ScannerDraftValues } from '../../data/ocrPresets';
import { cn } from '../../utils/cn';
import { Modal } from '../ui/Modal';
import { ProductForm } from './ProductForm';
import { ScannerTab } from './ScannerTab';

export interface ScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function createEmptyManualDraft(barcode = ''): ScannerDraftValues {
  return {
    name: '',
    brand: '',
    category: 'packaged',
    quantity: 10,
    batchCode: generateBatchCode('MAN'),
    price: 0,
    cost: 0,
    unitWeightG: 250,
    zone: CATEGORY_PROFILES.packaged.defaultZone,
    expiryDate: '',
    barcode,
  };
}

export function ScannerModal({ open, onOpenChange }: ScannerModalProps) {
  const [activeTab, setActiveTab] = useState<'scanner' | 'manual'>('scanner');
  const [reviewDraft, setReviewDraft] = useState<ScannerDraftValues | null>(null);
  const [reviewMeta, setReviewMeta] = useState<{
    modeLabel: string;
    needsExpiryPrompt?: boolean;
  } | null>(null);
  const [manualDraft, setManualDraft] = useState<ScannerDraftValues>(() =>
    createEmptyManualDraft()
  );
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab('scanner');
      setReviewDraft(null);
      setReviewMeta(null);
      setManualDraft(createEmptyManualDraft());
      setLookupError(null);
    }
  }, [open]);

  const handleOpenReview = (
    draft: ScannerDraftValues,
    options: { modeLabel: string; needsExpiryPrompt?: boolean }
  ) => {
    setLookupError(null);
    setReviewDraft(draft);
    setReviewMeta(options);
  };

  const handleFallbackToManual = (barcode: string, errorMessage: string) => {
    setReviewDraft(null);
    setReviewMeta(null);
    setManualDraft(createEmptyManualDraft(barcode));
    setLookupError(errorMessage);
    setActiveTab('manual');
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Scan / Add Food"
      description="Scan barcodes, test AI expiry OCR or presets, or enter batch details manually."
      size="lg"
    >
      <Tabs.Root
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as 'scanner' | 'manual')}
      >
        <Tabs.List
          aria-label="Add food mode"
          className="mb-4 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          <Tabs.Trigger
            value="scanner"
            className={cn(
              'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
              activeTab === 'scanner'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <ScanBarcode className="h-4 w-4" aria-hidden="true" />
            <span>AI Scanner</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="manual"
            className={cn(
              'inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
              activeTab === 'manual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <ClipboardEdit className="h-4 w-4" aria-hidden="true" />
            <span>Manual Entry</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="scanner" className="focus:outline-none">
          {reviewDraft && reviewMeta ? (
            <ProductForm
              draft={reviewDraft}
              modeLabel={reviewMeta.modeLabel}
              needsExpiryPrompt={reviewMeta.needsExpiryPrompt}
              onBack={() => {
                setReviewDraft(null);
                setReviewMeta(null);
              }}
              onSuccess={() => onOpenChange(false)}
            />
          ) : (
            <ScannerTab
              onOpenReview={handleOpenReview}
              onFallbackToManual={handleFallbackToManual}
            />
          )}
        </Tabs.Content>

        <Tabs.Content value="manual" className="space-y-3 focus:outline-none">
          {lookupError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{lookupError}</span>
            </div>
          )}
          <ProductForm draft={manualDraft} onSuccess={() => onOpenChange(false)} />
        </Tabs.Content>
      </Tabs.Root>
    </Modal>
  );
}
