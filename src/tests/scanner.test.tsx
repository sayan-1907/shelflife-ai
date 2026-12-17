import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScannerModal } from '../components/scanner/ScannerModal';
import { defaultClock } from '../domain/clock';
import { getBatchStatus } from '../domain/status';
import { useStore } from '../store/useStore';

function renderScannerModal(open = true, onOpenChange = vi.fn()) {
  return render(
    <TooltipPrimitive.Provider>
      <ScannerModal open={open} onOpenChange={onOpenChange} />
    </TooltipPrimitive.Provider>
  );
}

describe('ScannerModal (Phase 3)', () => {
  beforeEach(() => {
    useStore.getState().resetDemoData();
    window.localStorage.clear();
  });

  it.each([
    { label: 'Organic Milk (+4 days)', expectedStatus: 'donate_now' },
    { label: 'Sourdough Bread (+5 days)', expectedStatus: 'push_to_front' },
    { label: 'Greek Yogurt (+10 days)', expectedStatus: 'fresh' },
    { label: 'Pasta Sauce (+45 days)', expectedStatus: 'fresh' },
  ])('adds preset "$label" with derived status $expectedStatus', ({ label, expectedStatus }) => {
    const onOpenChange = vi.fn();
    const initialCount = useStore.getState().batches.length;

    renderScannerModal(true, onOpenChange);

    fireEvent.click(screen.getByRole('button', { name: new RegExp(label.replace(/[+()]/g, '\\$&')) }));
    expect(screen.getByRole('button', { name: /Confirm add/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm add/i }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    const state = useStore.getState();
    expect(state.batches.length).toBe(initialCount + 1);

    const addedBatch = state.batches[0]!;
    const product = state.products.find((p) => p.sku === addedBatch.sku)!;
    const status = getBatchStatus(
      product.category,
      Math.round(
        (new Date(`${addedBatch.expiryDate}T00:00:00`).getTime() -
          defaultClock.today().getTime()) /
          86_400_000
      )
    );
    expect(status).toBe(expectedStatus);
  });

  it('falls back gracefully to Manual Entry with prefilled barcode on lookup failure', async () => {
    renderScannerModal(true);

    const barcodeInput = screen.getByLabelText(/Barcode lookup/i);
    fireEvent.change(barcodeInput, { target: { value: 'bad-code' } });
    fireEvent.click(screen.getByRole('button', { name: /Lookup/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/8 to 14 digits/i);
    });

    const manualBarcode = screen.getByLabelText(/Barcode \(optional\)/i) as HTMLInputElement;
    expect(manualBarcode.value).toBe('bad-code');
  });

  it('validates manual entry and shows non-blocking warnings for cost > price and expired dates', () => {
    renderScannerModal(true);

    const manualTab = screen.getByRole('tab', { name: /Manual Entry/i });
    fireEvent.mouseDown(manualTab, { button: 0 });
    fireEvent.click(manualTab);
    fireEvent.click(screen.getByRole('button', { name: /Confirm add/i }));

    expect(screen.getByText('Product name is required.')).toBeInTheDocument();
    expect(screen.getByText('Price must be greater than 0.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Selling price/i), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText(/Unit cost/i), { target: { value: '55' } });
    expect(screen.getByText(/Unit cost is above selling price/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Expiry date/i), { target: { value: '2020-01-01' } });
    expect(screen.getByText(/Expired - Quarantined/i)).toBeInTheDocument();
  });
});
