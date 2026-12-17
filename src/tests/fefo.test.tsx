import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { FefoPage } from '../pages/Fefo';
import { useStore } from '../store/useStore';

// Recharts ResponsiveContainer relies on ResizeObserver in browser environments
if (typeof window.ResizeObserver === 'undefined') {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function renderFefoPage() {
  return render(
    <TooltipPrimitive.Provider>
      <MemoryRouter>
        <FefoPage />
      </MemoryRouter>
    </TooltipPrimitive.Provider>
  );
}

describe('FefoPage (Phase 4)', () => {
  beforeEach(() => {
    useStore.getState().resetDemoData();
  });

  it('displays A12 vs B04 batch conflict and resolves it when Pull forward A12 is clicked', () => {
    renderFefoPage();

    expect(screen.getByText(/expires in 6 days: pull forward ahead of Batch/i)).toBeInTheDocument();

    const pullBtn = screen.getByRole('button', { name: /Pull forward A12/i });
    fireEvent.click(pullBtn);

    const state = useStore.getState();
    const a12 = state.batches.find((b) => b.batchCode === 'A12');
    const b04 = state.batches.find((b) => b.batchCode === 'B04');
    expect(a12?.frontShelf).toBe(true);
    expect(b04?.frontShelf).toBe(false);

    expect(
      screen.getByText(/All multi-batch SKUs follow FEFO front-shelf order/i)
    ).toBeInTheDocument();
  });

  it('shows Priority Queue, Early Warning with Bananas 36 at risk, and applies simulated discount', () => {
    renderFefoPage();

    // Early Warning shows Bananas 6pc with Predicted waste: 36 units
    expect(screen.getByText('Bananas 6pc')).toBeInTheDocument();
    expect(screen.getByText('Predicted waste: 36 units')).toBeInTheDocument();

    // Discount simulator renders projected metrics, 0% baseline, and Sell vs Donate heuristic
    expect(screen.getByText('Demand-Aware Discount Simulator')).toBeInTheDocument();
    expect(screen.getAllByText(/0% baseline:/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Sell vs. Donate Recommendation')).toBeInTheDocument();

    // Apply recommended discount on default selected push_to_front batch
    const applyBtn = screen.getByRole('button', { name: /Apply \d+% discount/i });
    fireEvent.click(applyBtn);

    const discounted = useStore.getState().batches.filter((b) => b.discountPct > 0);
    expect(discounted.length).toBeGreaterThan(0);
  });
});
