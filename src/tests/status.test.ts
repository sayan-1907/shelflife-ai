import { describe, expect, it } from 'vitest';
import { CATEGORY_LIST, CATEGORY_PROFILES } from '../config/categoryProfiles';
import { getBatchStatus, isActionAllowed } from '../domain/status';

describe('status engine', () => {
  it.each(CATEGORY_LIST)('respects boundary daysLeft for %s', (category) => {
    const { donateMax, pushMax } = CATEGORY_PROFILES[category];

    expect(getBatchStatus(category, -1)).toBe('expired');
    expect(getBatchStatus(category, 0)).toBe('expired');
    expect(getBatchStatus(category, 1)).toBe('expired');
    expect(getBatchStatus(category, 2)).toBe('expired');
    expect(getBatchStatus(category, 3)).toBe('donate_now');
    expect(getBatchStatus(category, donateMax)).toBe('donate_now');
    expect(getBatchStatus(category, donateMax + 1)).toBe('push_to_front');
    expect(getBatchStatus(category, pushMax)).toBe('push_to_front');
    expect(getBatchStatus(category, pushMax + 1)).toBe('fresh');
  });

  it('locks unsafe actions on expired food and enforces per-status actions', () => {
    expect(isActionAllowed('expired', 'sell')).toBe(false);
    expect(isActionAllowed('expired', 'donate')).toBe(false);
    expect(isActionAllowed('expired', 'discount')).toBe(false);
    expect(isActionAllowed('expired', 'front_shelf')).toBe(false);
    expect(isActionAllowed('expired', 'dispose')).toBe(true);

    expect(isActionAllowed('fresh', 'sell')).toBe(true);
    expect(isActionAllowed('fresh', 'discount')).toBe(false);
    expect(isActionAllowed('push_to_front', 'front_shelf')).toBe(true);
    expect(isActionAllowed('push_to_front', 'discount')).toBe(true);
    expect(isActionAllowed('push_to_front', 'donate')).toBe(false);
    expect(isActionAllowed('donate_now', 'donate')).toBe(true);
    expect(isActionAllowed('donate_now', 'discount')).toBe(true);
  });
});
