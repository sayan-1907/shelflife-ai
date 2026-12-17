import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultClock } from '../domain/clock';
import { Dashboard } from '../pages/Dashboard';
import { NgoInboxPage } from '../pages/NgoInbox';
import { RescuePage } from '../pages/Rescue';
import { selectKpiSummary } from '../store/selectors';
import { useStore } from '../store/useStore';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <TooltipPrimitive.Provider>
      <MemoryRouter>{ui}</MemoryRouter>
    </TooltipPrimitive.Provider>
  );
}

describe('Phase 5: NGO Rescue Hub & NGO Inbox', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 11, 30, 0));
    useStore.getState().resetDemoData();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adds Donate Now items to basket, displays cold-chain warning and Best Match NGO', () => {
    renderWithProviders(<RescuePage />);

    expect(screen.getByText('Active Donation Basket')).toBeInTheDocument();
    expect(screen.getByText('Donate Now Queue')).toBeInTheDocument();
    expect(screen.getByText('NGO Directory')).toBeInTheDocument();

    const addAllBtn = screen.getByRole('button', { name: /Add all/i });
    fireEvent.click(addAllBtn);

    expect(useStore.getState().basket.length).toBeGreaterThan(0);
    expect(screen.getByText(/Cold chain needed:/i)).toBeInTheDocument();
    expect(screen.getByText(/Earliest pickup cutoff:/i)).toBeInTheDocument();
    expect(screen.getByText('Best Match for your basket')).toBeInTheDocument();
    expect(screen.getByText(/Split Basket Suggestion/i)).toBeInTheDocument();
  });

  it('blocks invalid pickup times in Dispatch modal with inline errors', () => {
    const milk = useStore.getState().batches.find((b) => b.batchCode === 'M-2211')!;
    useStore.getState().addToBasket(milk.id, 4);

    renderWithProviders(<RescuePage />);

    const scheduleBtn = screen.getByRole('button', { name: /Schedule Pickup \/ Dispatch/i });
    fireEvent.click(scheduleBtn);

    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /Confirm Dispatch/i });

    // Set time to 02:00 - 03:00 (past / outside NGO hours)
    const startInput = within(dialog).getByLabelText(/Start time/i);
    const endInput = within(dialog).getByLabelText(/End time/i);
    fireEvent.change(startInput, { target: { value: '02:00' } });
    fireEvent.change(endInput, { target: { value: '03:00' } });

    expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    expect(confirmBtn).toBeDisabled();

    // Set date on/after expiry (milk expires tomorrow -> shift date to milk.expiryDate)
    const dateInput = within(dialog).getByLabelText(/Pickup date/i);
    fireEvent.change(dateInput, { target: { value: milk.expiryDate } });
    fireEvent.change(startInput, { target: { value: '12:00' } });
    fireEvent.change(endInput, { target: { value: '13:00' } });

    expect(within(dialog).getByText(new RegExp(`before ${milk.expiryDate}`, 'i'))).toBeInTheDocument();
    expect(confirmBtn).toBeDisabled();

    // Clearing date input must not crash with RangeError and keeps dispatch disabled
    fireEvent.change(dateInput, { target: { value: '' } });
    expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    expect(confirmBtn).toBeDisabled();
  });

  it('updates Dashboard impact numbers when a dispatched donation is marked Collected in NGO Inbox', () => {
    const beforeKpi = selectKpiSummary(useStore.getState(), defaultClock.today());

    // Add 4 units of Fresh Spinach 250g to basket and dispatch to Asha Meals
    const spinach = useStore.getState().batches.find((b) => b.batchCode === 'SP-17')!;
    const initialSpinachQty = spinach.quantity;
    useStore.getState().addToBasket(spinach.id, 4);

    // Pick a valid future 1-hour slot tomorrow between 11:00 and 12:00 (Asha open 10:00-19:00 daily, spinach expires +2 days)
    const tomorrow = new Date(defaultClock.today());
    tomorrow.setDate(tomorrow.getDate() + 1);
    const start = new Date(tomorrow);
    start.setHours(11, 0, 0, 0);
    const end = new Date(tomorrow);
    end.setHours(12, 0, 0, 0);

    const dispatchRes = useStore.getState().dispatchDonation({
      ngoId: 'ngo-asha',
      pickupStart: start.toISOString(),
      pickupEnd: end.toISOString(),
      note: 'Front gate',
    });
    expect(dispatchRes.ok).toBe(true);
    const newDonationId = dispatchRes.donation!.id;

    // Pending donation deducts stock and increments pending count, but does NOT change saved items yet
    const afterDispatchSpinach = useStore.getState().batches.find((b) => b.id === spinach.id)!;
    expect(afterDispatchSpinach.quantity).toBe(initialSpinachQty - 4);
    const duringPendingKpi = selectKpiSummary(useStore.getState(), defaultClock.today());
    expect(duringPendingKpi.impact.itemsSaved).toBe(beforeKpi.impact.itemsSaved);
    expect(duringPendingKpi.impact.inProgressDonationsCount).toBe(
      beforeKpi.impact.inProgressDonationsCount + 1
    );

    // Switch to NGO Coordinator role and mark the donation Collected via NgoInboxPage
    useStore.getState().setRole('ngo');
    useStore.getState().setActiveNgoId('ngo-asha');

    const { unmount } = renderWithProviders(<NgoInboxPage />);
    const rowHeading = screen.getByText(newDonationId).closest('div.rounded-2xl') as HTMLElement;
    expect(rowHeading).toBeTruthy();
    const collectBtn = within(rowHeading).getByRole('button', { name: /Mark Collected/i });
    fireEvent.click(collectBtn);
    unmount();

    const afterCollectKpi = selectKpiSummary(useStore.getState(), defaultClock.today());
    expect(afterCollectKpi.impact.itemsSaved).toBe(beforeKpi.impact.itemsSaved + 4);
    expect(afterCollectKpi.impact.kgRescued).toBeCloseTo(beforeKpi.impact.kgRescued + 1.0, 4);
    expect(afterCollectKpi.impact.inProgressDonationsCount).toBe(
      beforeKpi.impact.inProgressDonationsCount
    );

    // Verify Dashboard renders the updated Waste Prevented figure
    renderWithProviders(<Dashboard />);
    expect(
      screen.getByText(`${afterCollectKpi.impact.itemsSaved.toLocaleString('en-IN')} items`)
    ).toBeInTheDocument();
  });

  it('restores stock when Store cancels or NGO rejects a pending pickup', () => {
    const seededPending = useStore.getState().donations.find((d) => d.status === 'pending_pickup')!;
    const breadLine = seededPending.lines.find((l) => l.sku === 'SKU-BREAD-01')!;
    const beforeBread = useStore.getState().batches.find((b) => b.id === breadLine.batchId)!.quantity;

    renderWithProviders(<RescuePage />);

    const cancelButtons = screen.getAllByRole('button', { name: /Cancel Pickup/i });
    fireEvent.click(cancelButtons[0]!);

    const afterBread = useStore.getState().batches.find((b) => b.id === breadLine.batchId)!.quantity;
    expect(afterBread).toBe(beforeBread + breadLine.quantity);

    const updated = useStore.getState().donations.find((d) => d.id === seededPending.id)!;
    expect(updated.status).toBe('cancelled');
  });

  it('allows NGO role to reject a pending pickup in NgoInboxPage and restores stock', () => {
    const seededPending = useStore.getState().donations.find((d) => d.status === 'pending_pickup')!;
    const spinachLine = seededPending.lines.find((l) => l.sku === 'SKU-SPIN-01')!;
    const beforeSpinach = useStore.getState().batches.find((b) => b.id === spinachLine.batchId)!.quantity;

    useStore.getState().setRole('ngo');
    useStore.getState().setActiveNgoId(seededPending.ngoId);

    renderWithProviders(<NgoInboxPage />);

    const card = screen.getByText(seededPending.id).closest('div.rounded-2xl') as HTMLElement;
    const rejectBtn = within(card).getByRole('button', { name: /^Reject$/i });
    fireEvent.click(rejectBtn);

    const afterSpinach = useStore.getState().batches.find((b) => b.id === spinachLine.batchId)!.quantity;
    expect(afterSpinach).toBe(beforeSpinach + spinachLine.quantity);
    expect(useStore.getState().donations.find((d) => d.id === seededPending.id)?.status).toBe(
      'rejected'
    );
  });
});
