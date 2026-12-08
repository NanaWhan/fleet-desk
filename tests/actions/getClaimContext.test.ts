import { describe, expect, it } from 'vitest';
import { RentalConnectorError } from '../../src/platform';
import { getClaimContextAction } from '../../src/actions/getClaimContext';
import { createFakePorts } from './fakes';

describe('getClaimContextAction', () => {
  it('reads issue from context, extracts reference from request text, and returns demo booking', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-10': {
          key: 'CLM-10',
          summary: 'Scratch reported on bk-ff21',
          description: 'Customer disputes the bumper scratch charge for BK-FF21.',
        },
      },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-10' } } },
      ports,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reference).toBe('BK-FF21');
      expect(result.booking.plate).toBe('GR 4821-24');
      expect(result.booking.source).toBe('demo data');
    }
  });

  it('falls back to issueKey input when context has none', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-11': {
          key: 'CLM-11',
          summary: 'Fuel dispute',
          description: 'Booking BK-7D40 returned half full.',
        },
      },
    });

    const result = await getClaimContextAction({ issueKey: 'CLM-11' }, ports);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.reference).toBe('BK-7D40');
    }
  });

  it('returns error when no issueKey is in context or input', async () => {
    const { ports } = createFakePorts();
    const result = await getClaimContextAction({}, ports);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('issue key');
    }
  });

  it('returns error when issueKey input is not a valid Jira key', async () => {
    const { ports } = createFakePorts();
    const result = await getClaimContextAction({ issueKey: 'not-a-key' }, ports);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Invalid Jira issue key');
    }
  });

  it('returns error when no reference is in request text and none given', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-12': {
          key: 'CLM-12',
          summary: 'General question',
          description: 'No booking code mentioned here.',
        },
      },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-12' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('No booking reference');
    }
  });

  it('returns error when explicit reference input is malformed', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-13': { key: 'CLM-13', summary: 'Claim', description: '' },
      },
    });

    for (const bad of ['BK-12', 'BK-GHIJ']) {
      const result = await getClaimContextAction(
        { context: { jira: { issueKey: 'CLM-13' } }, reference: bad },
        ports,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('malformed');
      }
    }
  });

  it('returns error naming both references when two distinct references appear in the request', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-14': {
          key: 'CLM-14',
          summary: 'Dispute BK-FF21 and BK-A3C9',
          description: 'Two rentals mentioned.',
        },
      },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-14' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('BK-FF21');
      expect(result.error).toContain('BK-A3C9');
    }
  });

  it('returns error when booking is not found', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-15': { key: 'CLM-15', summary: 'BK-0000', description: '' },
      },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-15' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('was not found');
    }
  });

  it('returns setup error when connector is rentUrRide without a token', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-16': { key: 'CLM-16', summary: 'BK-FF21', description: '' },
      },
      rawSettings: { connector: 'rentUrRide' },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-16' } } },
      ports,
    );
    expect(result).toEqual({
      ok: false,
      error: 'Add the RentUrRide token in Apps > Fleet Desk before using the RentUrRide connector.',
    });
  });

  it('surfaces RentalConnectorError message directly', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-18': { key: 'CLM-18', summary: 'BK-79B1', description: '' },
      },
      connectorOverride: {
        async getBooking() {
          throw new RentalConnectorError(
            'The rental system rejected the Fleet Desk token. Check it in Apps > Fleet Desk.',
          );
        },
      },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-18' } } },
      ports,
    );
    expect(result).toEqual({
      ok: false,
      error: 'The rental system rejected the Fleet Desk token. Check it in Apps > Fleet Desk.',
    });
  });

  it('reports rental system unreachable when connector throws', async () => {
    const { ports } = createFakePorts({
      issues: {
        'CLM-17': { key: 'CLM-17', summary: 'BK-FF21', description: '' },
      },
      connectorOverride: {
        async getBooking() {
          throw new Error('ECONNREFUSED');
        },
      },
    });

    const result = await getClaimContextAction(
      { context: { jira: { issueKey: 'CLM-17' } } },
      ports,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('rental system could not be reached');
    }
  });
});
