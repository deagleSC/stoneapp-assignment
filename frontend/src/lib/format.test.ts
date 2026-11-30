import { describe, expect, it } from 'vitest';
import { formatMoney, formatRelative } from './format';

describe('formatRelative', () => {
  const now = new Date('2026-11-30T12:00:00Z');
  it.each([
    ['2026-11-30T11:59:30Z', 'just now'],
    ['2026-11-30T11:55:00Z', '5 minutes ago'],
    ['2026-11-30T09:00:00Z', '3 hours ago'],
    ['2026-11-29T12:00:00Z', 'yesterday'],
    ['2026-11-09T12:00:00Z', '3 weeks ago'],
    ['not a date', ''],
  ])('%s → %s', (iso, text) => {
    expect(formatRelative(iso, now)).toBe(text);
  });
});

describe('formatMoney', () => {
  it.each([
    [2195, '$2,195'],
    [0, '$0'],
    [12.5, '$12.50'],
    [1760.0000001, '$1,760'],
  ])('%d → %s', (amount, text) => {
    expect(formatMoney(amount)).toBe(text);
  });
});
