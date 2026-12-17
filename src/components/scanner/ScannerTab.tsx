import { Camera, Loader2, Search, Sparkles, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_PROFILES } from '../../config/categoryProfiles';
import { lookupOpenFoodFacts, type OffProductMatch } from '../../data/offClient';
import {
  buildPresetDraft,
  generateBatchCode,
  runExpiryOcr,
  SCANNER_PRESETS,
  type ScannerDraftValues,
  type SimulatedOcrResult,
} from '../../data/ocrPresets';
import { useToday } from '../../hooks/useToday';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export interface ScannerTabProps {
  onOpenReview: (
    draft: ScannerDraftValues,
    options: { modeLabel: string; needsExpiryPrompt?: boolean }
  ) => void;
  onFallbackToManual: (barcode: string, errorMessage: string) => void;
}

export function ScannerTab({ onOpenReview, onFallbackToManual }: ScannerTabProps) {
  const today = useToday();
  const [barcode, setBarcode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrResult, setOcrResult] = useState<SimulatedOcrResult | null>(null);

  const [cameraSupported, setCameraSupported] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    return Boolean(
      window.isSecureContext &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
    );
  });
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleLookup = async (codeToLookup: string) => {
    setLookupLoading(true);
    const result = await lookupOpenFoodFacts(codeToLookup);
    setLookupLoading(false);

    if (!result.ok) {
      onFallbackToManual(codeToLookup.trim(), result.message);
      return;
    }

    const match: OffProductMatch = result.product;
    onOpenReview(
      {
        name: match.name,
        brand: match.brand,
        category: match.category,
        quantity: 10,
        batchCode: generateBatchCode('OFF'),
        price: 100,
        cost: 65,
        unitWeightG: match.unitWeightG,
        zone: CATEGORY_PROFILES[match.category].defaultZone,
        expiryDate: ocrResult?.expiryDate ?? '',
        barcode: match.barcode,
        imageUrl: match.imageUrl,
      },
      {
        modeLabel: match.fromCache
          ? 'Open Food Facts (cached)'
          : 'Open Food Facts match found',
        needsExpiryPrompt: !ocrResult?.expiryDate,
      }
    );
  };

  const startCamera = async () => {
    if (!cameraSupported) return;
    setCameraStatus('Starting camera...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 0);

      const NativeBarcodeDetector = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;

      if (NativeBarcodeDetector) {
        const detector = new NativeBarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
        });
        setCameraStatus('Point camera at product barcode...');
        const scanFrame = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              const hit = codes.find((c) => c.rawValue && /^\d{8,14}$/.test(c.rawValue));
              if (hit?.rawValue) {
                stopCamera();
                setBarcode(hit.rawValue);
                void handleLookup(hit.rawValue);
                return;
              }
            }
          } catch {
            // Continue polling frames
          }
          rafRef.current = window.requestAnimationFrame(() => {
            void scanFrame();
          });
        };
        rafRef.current = window.requestAnimationFrame(() => {
          void scanFrame();
        });
        return;
      }

      // Dynamic @zxing/browser fallback when BarcodeDetector is absent
      try {
        const zxingPkg = '@zxing/browser';
        const zxing = (await import(/* @vite-ignore */ zxingPkg)) as {
          BrowserMultiFormatReader?: new () => {
            decodeFromVideoElement?: (
              el: HTMLVideoElement,
              cb: (res?: { getText?: () => string }) => void
            ) => Promise<void>;
          };
        };
        if (zxing.BrowserMultiFormatReader && videoRef.current) {
          const reader = new zxing.BrowserMultiFormatReader();
          setCameraStatus('Scanning with ZXing fallback...');
          await reader.decodeFromVideoElement?.(videoRef.current, (res) => {
            const text = res?.getText?.();
            if (text && /^\d{8,14}$/.test(text)) {
              stopCamera();
              setBarcode(text);
              void handleLookup(text);
            }
          });
          return;
        }
      } catch {
        // Fallback decoder unavailable
      }

      stopCamera();
      setCameraSupported(false);
      setCameraStatus('');
    } catch {
      stopCamera();
      setCameraSupported(false);
      setCameraStatus('');
    }
  };

  const handleRunOcr = async () => {
    if (ocrRunning) return;
    setOcrRunning(true);
    await new Promise((resolve) => window.setTimeout(resolve, 1800));
    const result = await runExpiryOcr(today);
    setOcrResult(result);
    setOcrRunning(false);
  };

  return (
    <div className="space-y-4">
      {/* Viewfinder */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white">
        <div className="relative mx-auto flex h-40 max-w-md flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-950/80">
          {cameraActive && (
            <video
              ref={videoRef}
              muted
              playsInline
              className="absolute inset-0 h-full w-full object-cover opacity-80"
            />
          )}

          {/* Corner brackets */}
          <span className="pointer-events-none absolute left-3 top-3 h-5 w-5 rounded-tl-md border-l-2 border-t-2 border-emerald-400" />
          <span className="pointer-events-none absolute right-3 top-3 h-5 w-5 rounded-tr-md border-r-2 border-t-2 border-emerald-400" />
          <span className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-emerald-400" />
          <span className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-emerald-400" />

          {/* Animated scan line */}
          <div className="pointer-events-none absolute inset-x-4 top-2 bottom-2 overflow-hidden">
            <div className="animate-scan-line h-0.5 w-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_8px_#34d399]" />
          </div>

          <div className="relative z-10 px-4 text-center">
            {ocrRunning ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                <span className="text-xs font-medium text-emerald-200">
                  Scanning package date stamp...
                </span>
              </div>
            ) : cameraActive ? (
              <span className="rounded-full bg-slate-900/80 px-3 py-1 text-xs text-emerald-200">
                {cameraStatus}
              </span>
            ) : (
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-200">
                  Align barcode or expiry stamp in frame
                </div>
                <div className="text-[11px] text-slate-400">
                  Use a quick preset below, run AI Expiry OCR, or enter a barcode
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={ocrRunning}
              onClick={() => void handleRunOcr()}
              className="border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>AI Expiry OCR</span>
            </Button>
            <Badge variant="amber" className="border-amber-400/40 bg-amber-500/20 text-amber-200">
              {ocrResult?.isRealOcr ? 'Vision OCR' : 'Demo simulation'}
            </Badge>
          </div>

          {ocrResult && (
            <div className="flex items-center gap-1.5 tabular-nums">
              <Badge variant="emerald">Detected: {ocrResult.expiryDate}</Badge>
              <Badge variant="sky">{ocrResult.confidence}% confidence</Badge>
            </div>
          )}
        </div>
      </div>

      {/* Barcode input + lookup + optional camera */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleLookup(barcode);
        }}
        className="space-y-2"
      >
        <label htmlFor="scanner-barcode-input" className="block text-xs font-medium text-slate-700">
          Barcode lookup (Open Food Facts, 8–14 digits)
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="scanner-barcode-input"
            type="text"
            inputMode="numeric"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="e.g. 8901058851120"
            className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          <Button
            type="submit"
            variant="primary"
            disabled={lookupLoading || !barcode.trim()}
            className="min-h-[42px]"
          >
            {lookupLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Lookup</span>
          </Button>
          {cameraSupported && (
            <Button
              type="button"
              variant="outline"
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
              className="min-h-[42px]"
            >
              {cameraActive ? (
                <>
                  <VideoOff className="h-4 w-4" aria-hidden="true" />
                  <span>Stop camera</span>
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Use camera</span>
                </>
              )}
            </Button>
          )}
        </div>
        {lookupLoading && (
          <div className="space-y-2 pt-1">
            <Skeleton className="h-10 w-full" />
          </div>
        )}
      </form>

      {/* 4 one-click presets */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">
            One-click demo presets
          </span>
          <span className="text-[11px] text-slate-500">
            Dates computed relative to today
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SCANNER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onOpenReview(buildPresetDraft(preset, today), {
                  modeLabel: `Preset: ${preset.label}`,
                })
              }
              className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-left text-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <span className="font-semibold text-slate-900">{preset.label}</span>
              <span className="text-slate-500">{CATEGORY_PROFILES[preset.category].shortLabel}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
