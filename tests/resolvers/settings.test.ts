import { describe, expect, it } from 'vitest';
import { HttpStatusError } from '../../src/platform';
import { getSettings, saveSettings } from '../../src/resolvers/settings';
import { createFakePorts } from '../actions/fakes';

describe('settings resolver', () => {
  describe('getSettings', () => {
    it('returns default demo settings when nothing is stored', async () => {
      const { ports } = createFakePorts({ rawSettings: undefined });
      const result = await getSettings(ports);
      expect(result).toEqual({ settings: { connector: 'demo' }, isDefault: true });
    });

    it('returns default demo settings when stored value is invalid', async () => {
      const { ports } = createFakePorts({
        rawSettings: { connector: 'invalid', policyPageId: 123 },
      });
      const result = await getSettings(ports);
      expect(result).toEqual({ settings: { connector: 'demo' }, isDefault: true });
    });

    it('returns stored settings when valid', async () => {
      const { ports } = createFakePorts({
        rawSettings: { connector: 'demo', policyPageId: '123456' },
      });
      const result = await getSettings(ports);
      expect(result).toEqual({
        settings: { connector: 'demo', policyPageId: '123456' },
        isDefault: false,
      });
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
      });
      expect(getPageCalled).toBe(false);
      expect(savedSettings).toEqual([{ connector: 'demo' }]);
    });

    it('rejects non-digit policyPageId and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts();
      const result = await saveSettings({ connector: 'demo', policyPageId: '123abc' }, ports);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('policyPageId');
      }
      expect(savedSettings).toHaveLength(0);
    });

    it('rejects policyPageId longer than 20 digits and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts();
      const result = await saveSettings(
        { connector: 'demo', policyPageId: '123456789012345678901' },
        ports,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('policyPageId');
      }
      expect(savedSettings).toHaveLength(0);
    });

    it('returns specific error when Confluence page is 404 and saves nothing', async () => {
      const { ports, savedSettings } = createFakePorts({ pages: {} });
      const result = await saveSettings({ connector: 'demo', policyPageId: '404040' }, ports);
      expect(result).toEqual({
        ok: false,
        error: 'Page 404040 was not found in Confluence.',
      });
      expect(savedSettings).toHaveLength(0);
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
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('connector');
      }
      expect(savedSettings).toHaveLength(0);
    });
  });
});
