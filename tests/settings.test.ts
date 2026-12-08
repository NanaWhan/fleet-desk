import { describe, expect, it } from 'vitest';
import { loadSettings } from '../src/settings';

describe('loadSettings', () => {
  it('defaults to demo when settings are missing', async () => {
    const result = await loadSettings({ getRawSettings: async () => undefined });
    expect(result).toEqual({ connector: 'demo' });
  });

  it('defaults to demo when stored JSON shape is invalid', async () => {
    const result = await loadSettings({
      getRawSettings: async () => ({ connector: 'unknown', policyPageId: 12345 }),
    });
    expect(result).toEqual({ connector: 'demo' });
  });

  it('returns valid settings including policyPageId', async () => {
    const result = await loadSettings({
      getRawSettings: async () => ({ connector: 'rentUrRide', policyPageId: '987654' }),
    });
    expect(result).toEqual({ connector: 'rentUrRide', policyPageId: '987654' });
  });
});
