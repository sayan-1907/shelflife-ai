import { CATEGORY_PROFILES } from '../config/categoryProfiles';
import type { Category, Status } from './types';

export type BatchAction = 'sell' | 'donate' | 'discount' | 'front_shelf' | 'dispose';

export interface StatusMeta {
  status: Status;
  label: string;
  shortLabel: string;
  tooltip: string;
}

export const STATUS_META: Record<Status, StatusMeta> = {
  fresh: {
    status: 'fresh',
    label: 'Fresh',
    shortLabel: 'Fresh',
    tooltip: 'Healthy shelf life remaining. Standard retail display.',
  },
  push_to_front: {
    status: 'push_to_front',
    label: 'Push to Front',
    shortLabel: 'Push to Front',
    tooltip:
      'Approaching expiry window. Prioritize FEFO front-shelf placement and optional markdowns. Shelf-stable categories enter earlier because turnover and NGO routing need extra runway.',
  },
  donate_now: {
    status: 'donate_now',
    label: 'Donate Now',
    shortLabel: 'Donate Now',
    tooltip:
      'Immediate rescue window. Route surplus to verified NGOs or apply deep flash markdowns. Shelf-stable goods enter this window earlier so NGOs have runway to distribute.',
  },
  expired: {
    status: 'expired',
    label: 'Expired - Quarantined',
    shortLabel: 'Expired',
    tooltip:
      'Items within 2 days of expiry cannot be sold or donated (food safety & NGO transit time). Send for disposal.',
  },
};

export const EXPIRED_ACTION_LOCK_TOOLTIP =
  'Items within 2 days of expiry cannot be sold or donated (food safety & NGO transit time).';

export const RESCUE_WINDOW_TOOLTIP =
  'Items within 1–2 days of expiry are sent for disposal. Items 4–5+ days out enter Donate Now and Push to Front so NGOs have transit runway.';

export function getBatchStatus(category: Category, daysLeft: number): Status {
  if (daysLeft <= 2) return 'expired';
  const profile = CATEGORY_PROFILES[category];
  if (daysLeft <= profile.donateMax) return 'donate_now';
  if (daysLeft <= profile.pushMax) return 'push_to_front';
  return 'fresh';
}

export function isActionAllowed(status: Status, action: BatchAction): boolean {
  switch (status) {
    case 'fresh':
      return action === 'sell';
    case 'push_to_front':
      return action === 'sell' || action === 'discount' || action === 'front_shelf';
    case 'donate_now':
      return action === 'sell' || action === 'discount' || action === 'donate';
    case 'expired':
      return action === 'dispose';
  }
}

export function formatDaysLeftLabel(daysLeft: number): string {
  if (daysLeft < 0) {
    const abs = Math.abs(daysLeft);
    return abs === 1 ? 'Expired 1d ago' : `Expired ${abs}d ago`;
  }
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft === 1) return '1 day left';
  return `${daysLeft} days left`;
}
