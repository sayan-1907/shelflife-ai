import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QuickSettingsDrawer } from '../components/layout/QuickSettingsDrawer';
import {
  computeOutcomes28Days,
  computePredictedWasteByCategory,
  computeRescueTrend,
  computeStockHealth,
  eventsToCsv,
} from '../domain/analytics';
import { defaultClock } from '../domain/clock';
import { AnalyticsPage } from '../pages/Analytics';
import { selectEnrichedBatches, selectProductsBySku } from '../store/selectors';
import { useStore } from '../store/useStore';

if (typeof window.ResizeObserver === 'undefined') {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <TooltipPrimitive.Provider>
      <MemoryRouter>{ui}</MemoryRouter>
    </TooltipPrimitive.Provider>
  );
}

describe('Phase 6: Analytics domain & CSV export', () => {
  beforeEach(() => {
    useStore.getState().resetDemoData();
  });

  it('computes stock health, 28-day outcomes, rescue trends, and predicted waste by category', () => {
    const state = useStore.getState();
    const today = defaultClock.today();
    const enriched = selectEnrichedBatches(state, today);

    const health = computeStockHealth(enriched);
    const totalFromHealth = health.reduce((s, h) => s + h.units, 0);
    const totalFromBatches = state.batches.reduce((s, b) => s + b.quantity, 0);
    expect(totalFromHealth).toBe(totalFromBatches);

    const outcomes = computeOutcomes28Days(state.events, today);
    expect(outcomes.map((o) => o.key)).toEqual([
      'sold_discounted',
      'donation_collected',
      'disposed',
    ]);
    expect(outcomes.every((o) => o.units > 0 && o.value > 0)).toBe(true);

    const weekly = computeRescueTrend(state.events, today, 'weekly');
    expect(weekly).toHaveLength(4);
    expect(weekly[3]!.wasteRatePct).toBeLessThan(weekly[0]!.wasteRatePct);

    const daily7 = computeRescueTrend(state.events, today, 'daily7');
    expect(daily7).toHaveLength(7);

    const predicted = computePredictedWasteByCategory(enriched);
    const produce = predicted.find((p) => p.category === 'produce')!;
    const packaged = predicted.find((p) => p.category === 'packaged')!;
    expect(produce.atRiskUnits).toBeGreaterThanOrEqual(36);
    expect(packaged.atRiskUnits).toBeGreaterThanOrEqual(56);
  });

  it('exports inventory events to RFC-4180 CSV with escaped cells', () => {
    const productsBySku = selectProductsBySku(useStore.getState().products);
    const csv = eventsToCsv(
      [
        {
          id: 'evt-1',
          ts: '2026-12-15T10:00:00.000Z',
          type: 'sold_discounted',
          sku: 'SKU-MILK-01',
          batchId: 'batch-m-2211',
          qty: 3,
          value: 163,
          meta: { note: 'front, "urgent"' },
        },
      ],
      productsBySku
    );

    const lines = csv.split('\n');
    expect(lines[0]).toBe('id,timestamp,type,sku,product_name,batch_id,qty,value,meta');
    expect(lines[1]).toContain('evt-1');
    expect(lines[1]).toContain('Organic Whole Milk 1L');
    expect(lines[1]).toContain('""note""');
    expect(lines[1]).toContain('\\""urgent\\""');
  });
});

describe('Phase 6: AnalyticsPage & QuickSettingsDrawer UI', () => {
  beforeEach(() => {
    useStore.getState().resetDemoData();
  });

  it('renders all 5 Analytics sections and toggles Units/Currency and Weekly/7-day views', () => {
    renderWithProviders(<AnalyticsPage />);

    expect(screen.getByText('Meals Donated')).toBeInTheDocument();
    expect(screen.getByText('Food Rescued')).toBeInTheDocument();
    expect(screen.getByText('CO₂e Avoided')).toBeInTheDocument();
    expect(screen.getByText('Waste Avoided Value')).toBeInTheDocument();

    expect(screen.getByText('Current Stock Health')).toBeInTheDocument();
    expect(screen.getByText('Outcomes, Last 28 Days')).toBeInTheDocument();
    expect(screen.getByText(/Rescue & Waste-Rate Trend/i)).toBeInTheDocument();
    expect(screen.getByText(/Predicted Waste by Category/i)).toBeInTheDocument();

    // Toggle Outcomes metric to INR
    const inrBtn = screen.getByRole('button', { name: 'INR' });
    fireEvent.click(inrBtn);
    expect(inrBtn).toHaveAttribute('aria-pressed', 'true');

    // Toggle Trend to Last 7 days
    const dailyBtn = screen.getByRole('button', { name: 'Last 7 days' });
    fireEvent.click(dailyBtn);
    expect(dailyBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('allows updating currency, editing assumptions, and exporting CSV from Settings drawer', () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderWithProviders(<QuickSettingsDrawer open={true} onOpenChange={() => {}} />);

    fireEvent.change(screen.getByLabelText(/Currency & Locale/i), { target: { value: 'USD' } });
    expect(useStore.getState().settings.currency).toBe('USD');
    expect(useStore.getState().settings.locale).toBe('en-US');

    const kgPerMealInput = screen.getByLabelText(/Kg per meal/i);
    fireEvent.change(kgPerMealInput, { target: { value: '0.6' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Assumptions/i }));
    expect(useStore.getState().settings.assumptions.kgPerMeal).toBeCloseTo(0.6, 3);

    fireEvent.click(screen.getByRole('button', { name: /Export Events as CSV/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    clickSpy.mockRestore();
    vi.unstubAllGlobals();
  });
});
