import { describe, expect, it } from 'vitest';
import { extractReference, normalizeReference } from '../../src/domain/reference';

describe('extractReference', () => {
  it('extracts a single reference and uppercases it', () => {
    expect(extractReference('Customer reported bumper scratch on bk-ff21 yesterday.')).toEqual({
      ok: true,
      reference: 'BK-FF21',
    });
  });

  it('returns null when no reference is present', () => {
    expect(extractReference('Customer called about a flat tyre.')).toEqual({
      ok: true,
      reference: null,
    });
  });

  it('ignores malformed references like BK-12 and BK-GHIJ', () => {
    expect(extractReference('Refs BK-12, BK-GHIJ, BK-12345 are not valid.')).toEqual({
      ok: true,
      reference: null,
    });
  });

  it('allows the same reference repeated multiple times', () => {
    expect(extractReference('Claim for BK-FF21. Repeat: bk-ff21.')).toEqual({
      ok: true,
      reference: 'BK-FF21',
    });
  });

  it('returns an error naming both references when two distinct references appear', () => {
    const result = extractReference('Mentions BK-FF21 and also BK-A3C9 in the thread.');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('BK-FF21');
      expect(result.error).toContain('BK-A3C9');
    }
  });
});

describe('normalizeReference', () => {
  it('normalizes valid references to uppercase', () => {
    expect(normalizeReference('  bk-a3c9 ')).toBe('BK-A3C9');
  });

  it('rejects malformed references', () => {
    expect(normalizeReference('BK-12')).toBeNull();
    expect(normalizeReference('BK-GHIJ')).toBeNull();
    expect(normalizeReference('FF21')).toBeNull();
  });
});
