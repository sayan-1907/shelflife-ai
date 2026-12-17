import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { Dashboard } from '../pages/Dashboard';
import { useStore } from '../store/useStore';

function renderDashboard() {
  return render(
    <TooltipPrimitive.Provider>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </TooltipPrimitive.Provider>
  );
}

describe('Dashboard & Phase 2 Shell', () => {
  beforeEach(() => {
    useStore.getState().resetDemoData();
  });

  it('renders 4 KPI cards, urgent 48h alert banner, and seeded inventory table', () => {
    renderDashboard();

    expect(screen.getByText('Total Active Stock')).toBeInTheDocument();
    expect(screen.getByText('Expiring Soon')).toBeInTheDocument();
    expect(screen.getByText('Ready for NGO Donation')).toBeInTheDocument();
    expect(screen.getByText('Waste Prevented')).toBeInTheDocument();

    expect(screen.getByText(/2-day disposal cutoff/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Review NGO Queue/i })).toHaveAttribute(
      'href',
      '/rescue'
    );

    expect(screen.getAllByText('Organic Whole Milk 1L').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Paneer 200g').length).toBeGreaterThan(0);
  });

  it('locks sell, donate, and discount on expired batches and allows logging disposal', () => {
    renderDashboard();

    // Filter to Expired status so only Paneer 200g & Butter Croissant 4pc appear
    fireEvent.click(screen.getByRole('button', { name: 'Expired' }));

    const table = screen.getByRole('table');
    const sellDisabledButtons = within(table).getAllByRole('button', {
      name: /Sell disabled for expired batch/i,
    });
    const donateDisabledButtons = within(table).getAllByRole('button', {
      name: /Donate disabled for expired batch/i,
    });
    const discountDisabledButtons = within(table).getAllByRole('button', {
      name: /Discount disabled for expired batch/i,
    });

    expect(sellDisabledButtons.length).toBeGreaterThan(0);
    sellDisabledButtons.forEach((btn) => expect(btn).toBeDisabled());
    donateDisabledButtons.forEach((btn) => expect(btn).toBeDisabled());
    discountDisabledButtons.forEach((btn) => expect(btn).toBeDisabled());

    // Dispose Paneer 200g
    const disposeButtons = within(table).getAllByRole('button', {
      name: /Log Disposal \/ Compost/i,
    });
    fireEvent.click(disposeButtons[0]!);

    expect(screen.getByText('Log Expired Batch Disposal')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Disposal/i }));

    // Remaining expired batch count should drop from 2 to 1
    expect(within(table).getAllByRole('row')).toHaveLength(2); // header + 1 remaining row
  });

  it('supports per-status actions for push_to_front and donate_now batches', () => {
    renderDashboard();

    // Filter to Push to Front and toggle front shelf on Greek Yogurt A12
    fireEvent.click(screen.getByRole('button', { name: 'Push to Front' }));
    const table = screen.getByRole('table');
    const moveFrontBtn = within(table).getAllByRole('button', {
      name: /Move to Front Shelf/i,
    })[0]!;
    fireEvent.click(moveFrontBtn);

    const updatedBatch = useStore.getState().batches.find((b) => b.batchCode === 'A12');
    expect(updatedBatch?.frontShelf).toBe(true);

    // Filter to Donate Now and add a batch to NGO basket
    fireEvent.click(screen.getByRole('button', { name: 'Donate Now' }));
    const addBasketBtns = within(table).getAllByRole('button', {
      name: /Add to NGO Basket/i,
    });
    fireEvent.click(addBasketBtns[0]!);
    expect(useStore.getState().basket.length).toBe(1);
  });

  it('shows empty state when search matches no batches and clears filters', () => {
    renderDashboard();

    const searchInput = screen.getByPlaceholderText(/Search product, brand, batch ID/i);
    fireEvent.change(searchInput, { target: { value: 'zzzz-nonexistent' } });

    expect(screen.getByText('No batches match these filters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByText('Organic Whole Milk 1L').length).toBeGreaterThan(0);
  });
});
