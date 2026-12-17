import type { Batch, Donation, DonationLine, InventoryEvent } from '../domain/types';

export const MAX_UNDO_STACK = 5;

export interface UndoSnapshot {
  label: string;
  batches: Batch[];
  donations: Donation[];
  events: InventoryEvent[];
  basket: DonationLine[];
}

export function createSnapshot(
  label: string,
  state: Pick<UndoSnapshot, 'batches' | 'donations' | 'events' | 'basket'>
): UndoSnapshot {
  return {
    label,
    batches: state.batches.map((b) => ({ ...b })),
    donations: state.donations.map((d) => ({
      ...d,
      lines: d.lines.map((l) => ({ ...l })),
    })),
    events: state.events.map((e) => ({
      ...e,
      meta: e.meta ? { ...e.meta } : undefined,
    })),
    basket: state.basket.map((l) => ({ ...l })),
  };
}

export function pushUndoSnapshot(
  stack: UndoSnapshot[],
  snapshot: UndoSnapshot
): UndoSnapshot[] {
  const next = [...stack, snapshot];
  if (next.length > MAX_UNDO_STACK) {
    return next.slice(next.length - MAX_UNDO_STACK);
  }
  return next;
}

export function popUndoSnapshot(stack: UndoSnapshot[]): {
  snapshot: UndoSnapshot | undefined;
  rest: UndoSnapshot[];
} {
  if (stack.length === 0) {
    return { snapshot: undefined, rest: [] };
  }
  const snapshot = stack[stack.length - 1];
  return {
    snapshot,
    rest: stack.slice(0, stack.length - 1),
  };
}
