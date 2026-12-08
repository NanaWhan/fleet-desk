import { describe, expect, it } from 'vitest';
import { historyJql, searchablePlate } from '../../src/domain/jql';

describe('searchablePlate', () => {
  it('keeps valid plates unchanged', () => {
    expect(searchablePlate('GR 4821-24')).toBe('GR 4821-24');
    expect(searchablePlate('DEMO-103')).toBe('DEMO-103');
  });

  it('strips disallowed characters and collapses spaces', () => {
    expect(searchablePlate('GR "48"21')).toBe('GR 4821');
  });

  it('returns null when nothing searchable remains', () => {
    expect(searchablePlate('')).toBeNull();
    expect(searchablePlate('"""')).toBeNull();
  });
});

describe('historyJql', () => {
  it('builds a plate phrase search excluding the current request newest first', () => {
    expect(historyJql('GR 4821-24', 'CLM-42')).toBe(
      'text ~ "\\"GR 4821-24\\"" AND key != "CLM-42" ORDER BY created DESC',
    );
  });

  it('strips disallowed characters from the plate before building the query', () => {
    expect(historyJql('GR "48"21', 'CLM-42')).toBe(
      'text ~ "\\"GR 4821\\"" AND key != "CLM-42" ORDER BY created DESC',
    );
  });
});
