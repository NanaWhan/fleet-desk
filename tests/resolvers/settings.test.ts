import { describe, expect, it } from 'vitest';
import { HttpStatusError } from '../../src/platform';
import { getSettings, saveSettings } from '../../src/resolvers/settings';
import { createFakePorts } from '../actions/fakes';

const SENTINEL_TOKEN = 'SENTINELTOKEN12345';

describe('settings resolver', () => {
  describe('getSettings', () => {
    it('returns default demo settings when nothing is stored', async () => {
      const { ports } = createFakePorts({ rawSettings: undefined });
      const result = await getSettings(ports);
      expect(result).toEqual({ settings: { connector: 'demo' }, isDefault: true, hasToken: false });
    });

    it('returns default demo settings when stored value is invalid', async () => {
      const { ports } = createFakePorts({
        rawSettings: { connector: 'invalid', policyPageId: 123 },
      });
      const result = await getSettings(ports);
      expect(result).toEqual({ settings: { connector: 'demo' }, isDefault: true, hasToken: false });
    });

    it('returns stored settings when valid', async () => {
      const { ports } = createFakePorts({
        rawSettings: { connector: 'demo', policyPageId: '123456' },
      });
      const result = await getSettings(ports);
      expect(result).toEqual({
        settings: { connector: 'demo', policyPageId: '123456' },
        isDefault: false,
        hasToken: false,
      });
    });

    it('returns hasToken true when a token is stored and never returns the token', async () => {
      const { ports } = createFakePorts({
        rawSettings: { connector: 'rentUrRide' },
        token: SENTINEL_TOKEN,
      });
      const result = await getSettings(ports);
      expect(result).toEqual({
        settings: { connector: 'rentUrRide' },
        isDefault: false,
        hasToken: true,
      });
      expect('token' in result).toBe(false);
      expect(JSON.stringify(result)).not.toContain(SENTINEL_TOKEN);
    });
  });

  describe('saveSettings', () => {
    it('verifies Confluence page, trims policyPageId, saves, and returns pageTitle', async () => {
      const { ports, savedSettings } = createFakePorts({
        pages: {
          '987654': {
            id: '987654',
            title: 'Fleet Rental Policy',
            storageHtml: '<p>Policy</p>',
          },
        },
      });
      const result = await saveSettings(
        { connector: 'demo', policyPageId: '  987654  ', extraField: 'ignored' },
        ports,
      );
      expect(result).toEqual({
        ok: true,
        settings: { connector: 'demo', policyPageId: '987654' },
        hasToken: false,
        pageTitle: 'Fleet Rental Policy',
      });
      expect(savedSettings).toEqual([{ connector: 'demo', policyPageId: '987654' }]);
    });

    it('unsets policyPageId when saved with blank page id', async () => {
      let getPageCalled = false;
      const { ports, savedSettings } = createFakePorts({
        onGetPage: () => {
          getPageCalled = true;
          return null;
        },
      });
      const result = await saveSettings({ connector: 'demo', policyPageId: '   ' }, ports);
      expect(result).toEqual({
        ok: true,
        settings: { connector: 'demo' },
        hasToken: false,
      });
      expect(getPageCalled).toBe(false);
      expect(savedSettings).toEqual([{ connector: 'demo' }]);
    });

    it('saves a new valid token via saveToken and never returns it', async () => {
      const { ports, savedSettings, savedTokens } = createFakePorts();
      const result = await saveSettings(
        { connector: 'rentUrRide', token: `  ${SENTINEL_TOKEN}  ` },
        ports,
      );
      expect(result).toEqual({
        ok: true,
        settings: { connector: 'rentUrRide' },
        hasToken: true,
      });
      expect(savedTokens).toEqual([SENTINEL_TOKEN]);
      expect(savedSettings).toEqual([{ connector: 'rentUrRide' }]);
      expect(JSON.stringify(result)).not.toContain(SENTINEL_TOKEN);
    });

    it('keeps the existing stored token when token input is blank', async () => {
      const { ports, savedSettings, savedTokens } = createFakePorts({
        token: SENTINEL_TOKEN,
      });
      const result = await saveSettings({ connector: 'rentUrRide', token: '   ' }, ports);
      expect(result).toEqual({
        ok: true,
        settings: { connector: 'rentUrRide' },
        hasToken: true,
      });
      expect(savedTokens).toHaveLength(0);
      expect(savedSettings).toEqual([{ connector: 'rentUrRide' }]);
      expect(await ports.settings.getToken()).toBe(SENTINEL_TOKEN);
      expect(JSON.stringify(result)).not.toContain(SENTINEL_TOKEN);
    });

    it('rejects invalid token characters or length > 200 and saves nothing', async () => {
      const { ports, savedSettings, savedTokens } = createFakePorts();

      const badChars = await saveSettings({ connector: 'demo', token: 'bad-token!' }, ports);
      expect(badChars).toEqual({
        ok: false,
        error: 'Token must be letters and digits only, up to 200 characters.',
      });

      const tooLong = await saveSettings({ connector: 'demo', token: 'a'.repeat(201) }, ports);
      expect(tooLong).toEqual({
        ok: false,
        error: 'Token must be letters and digits only, up to 200 characters.',
      });

      expect(savedTokens).toHaveLength(0);
      expect(savedSettings).toHaveLength(0);
    });

    it('rejects rentUrRide connector when no token is stored or provided and saves nothing', async () => {
      const { ports, savedSettings, savedTokens } = createFakePorts();
      const result = await saveSettings({ connector: 'rentUrRide' }, ports);
      expect(result).toEqual({
        ok: false,
        error: 'Enter the RentUrRide token to use the RentUrRide connector.',
      });
      expect(savedTokens).toHaveLength(0);
      expect(savedSettings).toHaveLength(0);
    });

    it('rejects non-digit policyPageId and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts();
      const result = await saveSettings({ connector: 'demo', policyPageId: '123abc' }, ports);
      expect(result).toEqual({
        ok: false,
        error: 'Policy page ID must contain digits only.',
      });
      if (!result.ok) {
        expect(result.error).not.toContain('policyPageId');
      }
      expect(savedSettings).toHaveLength(0);
    });

    it('rejects policyPageId longer than 20 digits and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts();
      const result = await saveSettings(
        { connector: 'demo', policyPageId: '123456789012345678901' },
        ports,
      );
      expect(result).toEqual({
        ok: false,
        error: 'Policy page ID must be at most 20 digits.',
      });
      if (!result.ok) {
        expect(result.error).not.toContain('policyPageId');
      }
      expect(savedSettings).toHaveLength(0);
    });

    it('returns specific error when Confluence page is 404 and saves nothing', async () => {
      const { ports, savedSettings, savedTokens } = createFakePorts({ pages: {} });
      const result = await saveSettings(
        { connector: 'rentUrRide', policyPageId: '404040', token: SENTINEL_TOKEN },
        ports,
      );
      expect(result).toEqual({
        ok: false,
        error: 'Page 404040 was not found in Confluence.',
      });
      expect(savedSettings).toHaveLength(0);
      expect(savedTokens).toHaveLength(0);
    });

    it('returns specific error when Confluence returns 500 and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts({
        onGetPage: () => {
          throw new HttpStatusError('Confluence returned HTTP 500 when reading page 500500.', 500);
        },
      });
      const result = await saveSettings({ connector: 'demo', policyPageId: '500500' }, ports);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('500');
        expect(result.error).toContain('500500');
      }
      expect(savedSettings).toHaveLength(0);
    });

    it('returns error when storage write throws', async () => {
      const { ports } = createFakePorts({
        onSaveSettings: () => {
          throw new Error('KVS write failed');
        },
      });
      const result = await saveSettings({ connector: 'demo', policyPageId: '' }, ports);
      expect(result).toEqual({
        ok: false,
        error: 'Could not save settings: KVS write failed',
      });
    });

    it('rejects connector value not in the enum and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts();
      const result = await saveSettings({ connector: 'other' }, ports);
      expect(result).toEqual({
        ok: false,
        error: 'Rental connector must be Demo data or RentUrRide.',
      });
      if (!result.ok) {
        expect(result.error).not.toContain('Invalid connector');
        expect(result.error).not.toContain('policyPageId');
      }
      expect(savedSettings).toHaveLength(0);
    });
  });
});
