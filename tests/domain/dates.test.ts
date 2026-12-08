import { describe, expect, it } from 'vitest';
import { formatDate, formatPeriod } from '../../src/domain/dates';

describe('formatDate', () => {
  it('formats midnight UTC without time', () => {
    expect(formatDate('2026-12-09T00:00:00Z')).toBe('9 Dec 2026');
    expect(formatDate('2026-01-05T00:00:00Z')).toBe('5 Jan 2026');
  });

  it('formats non-midnight UTC with two-digit hours and minutes', () => {
    expect(formatDate('2026-12-09T09:30:00Z')).toBe('9 Dec 2026, 09:30 UTC');
  });

  it('normalises compact timezone offsets from Jira timestamps', () => {
    expect(formatDate('2026-12-08T10:14:03.123-0500')).toBe('8 Dec 2026, 15:14 UTC');
  });

  it('returns invalid or empty input unchanged', () => {
    expect(formatDate('not a date')).toBe('not a date');
    expect(formatDate('')).toBe('');
  });
});

describe('formatPeriod', () => {
  it('joins formatted start and end dates', () => {
    expect(formatPeriod('2026-12-09T00:00:00Z', '2026-12-12T00:00:00Z')).toBe(
      '9 Dec 2026 to 12 Dec 2026',
    );
  });
});
