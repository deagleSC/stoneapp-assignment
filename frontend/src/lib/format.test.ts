import { describe, expect, it } from 'vitest';
import { formatRelative } from './format';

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
