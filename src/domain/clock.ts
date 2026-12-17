import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns';

export interface Clock {
  now: () => Date;
  today: () => Date;
}

export const defaultClock: Clock = {
  now: () => new Date(),
  today: () => startOfDay(new Date()),
};

export function createFixedClock(isoNow: string | Date): Clock {
  const fixedNow = typeof isoNow === 'string' ? new Date(isoNow) : new Date(isoNow.getTime());
  return {
    now: () => new Date(fixedNow.getTime()),
    today: () => startOfDay(fixedNow),
  };
}

export function toIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function parseIsoDate(isoDate: string): Date {
  return startOfDay(parseISO(isoDate));
}

export function getDaysLeft(expiryDate: string, today: Date): number {
  return differenceInCalendarDays(parseIsoDate(expiryDate), startOfDay(today));
}

export function addCalendarDays(date: Date, days: number): Date {
  return addDays(startOfDay(date), days);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  if (deltaDays === 0) return isoDate;
  return toIsoDate(addDays(parseIsoDate(isoDate), deltaDays));
}

export function shiftIsoTimestamp(isoTimestamp: string, deltaDays: number): string {
  if (deltaDays === 0) return isoTimestamp;
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  const shifted = new Date(parsed.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return shifted.toISOString();
}
