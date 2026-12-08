import { describe, expect, it } from 'vitest';
import { getPanelContext } from '../../src/resolvers/panel';
import { createFakePorts } from '../actions/fakes';

describe('panel resolver', () => {
  it('returns booking and reference with no settingsNote when policyPageId is set', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {
        'CLM-10': {
          key: 'CLM-10',
          summary: 'Scratch on bumper for BK-FF21',
          description: 'Customer reported a scratch.',
        },
      },
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-10' } } },
      ports,
    );
    expect(result.ok).toBe(true);
    expect(result.reference).toBe('BK-FF21');
    expect(result.booking?.plate).toBe('GR 4821-24');
    expect(result.settingsNote).toBeUndefined();
  });

  it('sets settingsNote when policyPageId is missing', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo' },
      issues: {
        'CLM-10': {
          key: 'CLM-10',
          summary: 'Scratch on bumper for BK-FF21',
          description: '',
        },
      },
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-10' } } },
      ports,
    );
    expect(result.ok).toBe(true);
    expect(result.settingsNote).toBe(
      'No policy page set. An admin can set it in Apps > Fleet Desk.',
    );
  });

  it('returns error when no issue key is in context', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
    });
    const result = await getPanelContext({}, ports);
    expect(result.ok).toBe(false);
    expect(result.error).toContain('issue key');
  });

  it('returns error when issue is not found', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {},
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-999' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain('CLM-999');
  });

  it('returns error when issue has no booking reference', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {
        'CLM-11': {
          key: 'CLM-11',
          summary: 'General question about rental',
          description: 'No reference here.',
        },
      },
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-11' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain('No booking reference');
  });

  it('returns error when issue has two different booking references', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {
        'CLM-12': {
          key: 'CLM-12',
          summary: 'Claim for BK-FF21 and BK-A39C',
          description: '',
        },
      },
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-12' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Multiple');
  });

  it('returns error when booking is not found', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {
        'CLM-13': {
          key: 'CLM-13',
          summary: 'Claim for BK-0000',
          description: '',
        },
      },
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-13' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain('BK-0000');
  });

  it('returns error when connector throws', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {
        'CLM-14': {
          key: 'CLM-14',
          summary: 'Claim for BK-FF21',
          description: '',
        },
      },
      connectorOverride: {
        async getBooking() {
          throw new Error('Network down');
        },
      },
    });
    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-14' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    expect(result.error).toContain('could not be reached');
  });

  it('ignores any issueKey carried outside extension.issue.key', async () => {
    const { ports } = createFakePorts({
      rawSettings: { connector: 'demo', policyPageId: '12345' },
      issues: {
        'CLM-100': {
          key: 'CLM-100',
          summary: 'Real issue BK-FF21',
          description: '',
        },
        'CLM-200': {
          key: 'CLM-200',
          summary: 'Fake issue BK-A39C',
          description: '',
        },
      },
    });
    const result = await getPanelContext(
      {
        issueKey: 'CLM-200',
        payload: { issueKey: 'CLM-200' },
        extension: { issue: { key: 'CLM-100' } },
      },
      ports,
    );
    expect(result.ok).toBe(true);
    expect(result.reference).toBe('BK-FF21');
  });

  it('returns RentUrRide booking with null fields and never leaks sentinel token', async () => {
    const sentinel = 'SENTINELPANEL999';
    const { ports } = createFakePorts({
      rawSettings: { connector: 'rentUrRide', policyPageId: '12345' },
      token: sentinel,
      http: {
        async getJson() {
          return {
            status: 200,
            body: {
              reference: 'BK-79B1',
              status: 'confirmed',
              plate: null,
              car: null,
              renterName: 'Nana Wan',
              start: '2026-12-09T00:00:00Z',
              end: '2026-12-12T00:00:00Z',
              pickup: null,
              amount: null,
              currency: 'GHS',
              paymentStatus: 'paid',
              depositHeld: null,
            },
          };
        },
      },
      issues: {
        'CLM-300': {
          key: 'CLM-300',
          summary: 'Claim for BK-79B1',
          description: '',
        },
      },
    });

    const result = await getPanelContext(
      { extension: { issue: { key: 'CLM-300' } } },
      ports,
    );
    expect(result.ok).toBe(true);
    expect(result.booking?.source).toBe('RentUrRide');
    expect(result.booking?.plate).toBeNull();
    expect(result.booking?.car).toBeNull();
    expect(result.booking?.pickup).toBeNull();
    expect(result.booking?.amount).toBeNull();
    expect(result.booking?.depositHeld).toBeNull();
    expect(JSON.stringify(result)).not.toContain(sentinel);
  });
});
