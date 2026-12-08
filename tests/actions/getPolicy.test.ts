import { describe, expect, it } from 'vitest';
import { getPolicyAction } from '../../src/actions/getPolicy';
import { createFakePorts } from './fakes';

describe('getPolicyAction', () => {
  it('returns matching clauses from the configured Confluence policy page', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      pages: {
        '12345': {
          id: '12345',
          title: 'Accra Rental Terms',
          storageHtml: '<h2>Fuel Policy</h2><p>Return with a full petrol tank.</p>',
        },
      },
    });

    const result = await getPolicyAction({ claimType: 'fuel' }, ports);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.pageTitle).toBe('Accra Rental Terms');
      expect(result.clauses).toHaveLength(1);
      expect(result.clauses[0]?.heading).toBe('Fuel Policy');
    }
  });

  it('returns error when claimType is not in the allowed list', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
    });

    const result = await getPolicyAction({ claimType: 'theft' }, ports);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Invalid claimType');
    }
  });

  it('returns error when policyPageId is not set in settings', async () => {
    const { ports } = createFakePorts({ rawSettings: { connector: 'demo' } });

    const result = await getPolicyAction({ claimType: 'damage' }, ports);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('No policy page ID');
    }
  });

  it('returns error when Confluence page is not found (404)', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '99999' },
      pages: {},
    });

    const result = await getPolicyAction({ claimType: 'damage' }, ports);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('404');
    }
  });

  it('returns empty clauses with a message when no section matches', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      pages: {
        '12345': {
          id: '12345',
          title: 'Accra Rental Terms',
          storageHtml: '<h2>Contact Us</h2><p>Call our Accra desk.</p>',
        },
      },
    });

    const result = await getPolicyAction({ claimType: 'cleaning' }, ports);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.clauses).toEqual([]);
      expect(result.message).toContain('cleaning');
    }
  });
});
