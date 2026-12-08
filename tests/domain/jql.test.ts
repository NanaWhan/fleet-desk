import { describe, expect, it } from 'vitest';
import { historyJql } from '../../src/domain/jql';

describe('historyJql', () => {
  it('builds a plate phrase search excluding the current request newest first', () => {
    expect(historyJql('GR 4821-24', 'CLM-42')).toBe(
      'text ~ "\\"GR 4821-24\\"" AND key != "CLM-42" ORDER BY created DESC',
    );
  });

  it('escapes quotes and backslashes so a plate cannot break the query', () => {
    expect(historyJql('GR "4821" \\ OR 1=1', 'CLM-42')).toBe(
      'text ~ "\\"GR \\"4821\\" \\\\ OR 1=1\\"" AND key != "CLM-42" ORDER BY created DESC',
    );
  });
});
