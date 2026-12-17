import { addDays, format, getDay, isSameDay, startOfDay } from 'date-fns';
import { formatDaysLeftLabel, getBatchStatus } from './status';
import { getDaysLeft, parseIsoDate } from './clock';
import { parseTimeToMinutes } from './matching';
import type { Batch, DispatchValidationResult, DonationLine, Ngo, Product } from './types';

export interface PickupSlot {
  startIso: string;
  endIso: string;
  label: string;
}

export function getEarliestExpiryDate(
  lines: DonationLine[],
  batchesById: Record<string, Batch>
): string | null {
  let earliest: string | null = null;
  for (const line of lines) {
    const batch = batchesById[line.batchId];
    if (!batch) continue;
    if (!earliest || batch.expiryDate < earliest) {
      earliest = batch.expiryDate;
    }
  }
  return earliest;
}

export function validateDispatch(params: {
  basket: DonationLine[];
  batchesById: Record<string, Batch>;
  productsBySku: Record<string, Product>;
  ngo: Ngo | undefined;
  pickupStart: Date;
  pickupEnd: Date;
  now: Date;
}): DispatchValidationResult {
  const { basket, batchesById, productsBySku, ngo, pickupStart, pickupEnd, now } = params;
  const errors: string[] = [];

  const activeLines = basket.filter((l) => l.quantity > 0);
  if (activeLines.length === 0) {
    errors.push('Donation basket is empty.');
  }

  if (!ngo) {
    errors.push('Please select a verified NGO partner.');
  }

  if (Number.isNaN(pickupStart.getTime()) || Number.isNaN(pickupEnd.getTime())) {
    errors.push('Pickup window dates are invalid.');
    return { valid: false, errors };
  }

  if (pickupStart.getTime() <= now.getTime()) {
    errors.push('Pickup start time must be in the future.');
  }

  if (pickupEnd.getTime() <= pickupStart.getTime()) {
    errors.push('Pickup end time must be after start time.');
  }

  if (!isSameDay(pickupStart, pickupEnd)) {
    errors.push('Pickup window must start and end on the same day.');
  }

  const today = startOfDay(now);

  for (const line of activeLines) {
    const batch = batchesById[line.batchId];
    if (!batch) {
      errors.push(`Batch ${line.batchId} no longer exists.`);
      continue;
    }
    if (line.quantity > batch.quantity) {
      errors.push(
        `Requested ${line.quantity} units of ${batch.batchCode}, but only ${batch.quantity} available.`
      );
    }

    const product = productsBySku[batch.sku];
    const daysLeft = getDaysLeft(batch.expiryDate, today);
    if (daysLeft <= 2 || (product && getBatchStatus(product.category, daysLeft) === 'expired')) {
      errors.push(
        `Batch ${batch.batchCode} is within 2 days of expiry and must be sent for disposal (cannot be donated).`
      );
    }

    const expiryStart = parseIsoDate(batch.expiryDate);
    if (pickupStart.getTime() >= expiryStart.getTime()) {
      errors.push(
        `Pickup must happen before ${batch.expiryDate} (expiry of batch ${batch.batchCode}).`
      );
    }
  }

  if (ngo) {
    const pickupDay = getDay(pickupStart);
    if (!ngo.hours.days.includes(pickupDay)) {
      errors.push(`${ngo.name} is closed on the selected pickup day.`);
    } else {
      const startMinutes = pickupStart.getHours() * 60 + pickupStart.getMinutes();
      const endMinutes = pickupEnd.getHours() * 60 + pickupEnd.getMinutes();
      const openMinutes = parseTimeToMinutes(ngo.hours.open);
      const closeMinutes = parseTimeToMinutes(ngo.hours.close);

      if (startMinutes < openMinutes || endMinutes > closeMinutes) {
        errors.push(
          `Pickup window must fall within ${ngo.name}'s hours (${ngo.hours.open}–${ngo.hours.close}).`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function getAvailablePickupSlots(params: {
  ngo: Ngo | undefined;
  basket: DonationLine[];
  batchesById: Record<string, Batch>;
  productsBySku: Record<string, Product>;
  now: Date;
  maxDaysAhead?: number;
}): PickupSlot[] {
  const { ngo, basket, batchesById, productsBySku, now, maxDaysAhead = 3 } = params;
  if (!ngo || basket.length === 0) return [];

  const slots: PickupSlot[] = [];
  const baseDay = startOfDay(now);

  for (let dayOffset = 0; dayOffset <= maxDaysAhead; dayOffset++) {
    const dayDate = addDays(baseDay, dayOffset);
    const dayOfWeek = getDay(dayDate);
    if (!ngo.hours.days.includes(dayOfWeek)) continue;

    const openMinutes = parseTimeToMinutes(ngo.hours.open);
    const closeMinutes = parseTimeToMinutes(ngo.hours.close);
    const firstHour = Math.ceil(openMinutes / 60);
    const lastHour = Math.floor(closeMinutes / 60) - 1;

    for (let hour = firstHour; hour <= lastHour; hour++) {
      const start = new Date(dayDate);
      start.setHours(hour, 0, 0, 0);
      const end = new Date(dayDate);
      end.setHours(hour + 1, 0, 0, 0);

      const check = validateDispatch({
        basket,
        batchesById,
        productsBySku,
        ngo,
        pickupStart: start,
        pickupEnd: end,
        now,
      });

      if (check.valid) {
        const dayPrefix = dayOffset === 0 ? 'Today' : dayOffset === 1 ? 'Tomorrow' : format(start, 'EEE, dd MMM');
        slots.push({
          startIso: start.toISOString(),
          endIso: end.toISOString(),
          label: `${dayPrefix} · ${format(start, 'HH:mm')}–${format(end, 'HH:mm')}`,
        });
      }
    }
  }

  return slots;
}

export function buildDispatchMessage(params: {
  id: string;
  storeName: string;
  lines: DonationLine[];
  productsBySku: Record<string, Product>;
  batchesById: Record<string, Batch>;
  pickupStart: Date;
  pickupEnd: Date;
  kgPerMeal: number;
  today: Date;
}): string {
  const { id, storeName, lines, productsBySku, batchesById, pickupStart, pickupEnd, kgPerMeal, today } =
    params;

  let totalUnits = 0;
  let totalKg = 0;
  let needsCold = false;
  let earliestExpiry: string | null = null;

  const itemLines: string[] = [];

  for (const line of lines) {
    if (line.quantity <= 0) continue;
    const product = productsBySku[line.sku];
    const batch = batchesById[line.batchId];
    const name = product ? product.name : line.sku;
    const expiryDate = batch ? batch.expiryDate : 'unknown';

    totalUnits += line.quantity;
    if (product) {
      totalKg += (line.quantity * product.unitWeightG) / 1000;
      if (product.category === 'dairy' || product.category === 'meat_frozen') {
        needsCold = true;
      }
    }
    if (batch && (!earliestExpiry || batch.expiryDate < earliestExpiry)) {
      earliestExpiry = batch.expiryDate;
    }

    itemLines.push(`- ${line.quantity} x ${name} (expires ${expiryDate})`);
  }

  const meals = kgPerMeal > 0 ? Math.round(totalKg / kgPerMeal) : 0;
  const earliestRelative = earliestExpiry
    ? formatDaysLeftLabel(getDaysLeft(earliestExpiry, today))
    : 'N/A';

  return [
    `Surplus Food Pickup - ${storeName}`,
    `Donation ID: ${id}`,
    `Pickup: ${format(pickupStart, 'yyyy-MM-dd')}, ${format(pickupStart, 'HH:mm')} to ${format(pickupEnd, 'HH:mm')}`,
    'Items:',
    ...itemLines,
    `Total: ${totalUnits} units, about ${totalKg.toFixed(1)} kg, about ${meals} meals`,
    `Cold chain needed: ${needsCold ? 'yes' : 'no'}`,
    `Earliest expiry: ${earliestRelative}`,
    `Contact: Store Manager, ${storeName}`,
  ].join('\n');
}
