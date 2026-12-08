import { describe, expect, it } from 'vitest';
import { loadSettings } from '../src/settings';

const noopSave = async () => {};

describe('loadSettings', () => {
  it('defaults to demo when settings are missing', async () => {
    const result = await loadSettings({
      getRawSettings: async () => undefined,
      saveRawSettings: noopSave,
    });
    expect(result).toEqual({ connector: 'demo' });
  });

  it('defaults to demo when stored JSON shape is invalid', async () => {
    const result = await loadSettings({
      getRawSettings: async () => ({ connector: 'unknown', policyPageId: 12345 }),
      saveRawSettings: noopSave,
    });
    expect(result).toEqual({ connector: 'demo' });
  });

  it('returns valid settings including policyPageId', async () => {
    const result = await loadSettings({
      getRawSettings: async () => ({ connector: 'rentUrRide', policyPageId: '987654' }),
      saveRawSettings: noopSave,
    });
    expect(result).toEqual({ connector: 'rentUrRide', policyPageId: '987654' });
  });
});
