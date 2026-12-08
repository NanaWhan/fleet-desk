import { describe, expect, it } from 'vitest';
import { getCarHistoryAction } from '../../src/actions/getCarHistory';
import { createFakePorts } from './fakes';

describe('getCarHistoryAction', () => {
  it('returns past claims for the booking plate and excludes the current request', async () => {
    const { ports, searchedJqls } = createFakePorts({
      searchHits: [
        { key: 'CLM-20', created: '2026-12-01T10:00:00Z', summary: 'Current request', status: 'Open' },
        { key: 'CLM-12', created: '2026-11-15T09:00:00Z', summary: 'Old scratch', status: 'Done' },
      ],
    });

    const result = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-20' } }, reference: 'BK-FF21' },
      ports,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.plate).toBe('GR 4821-24');
      expect(result.history).toHaveLength(1);
      expect(result.history[0]?.key).toBe('CLM-12');
    }
    expect(searchedJqls[0]).toBe('text ~ "\\"GR 4821-24\\"" AND key != "CLM-20" ORDER BY created DESC');
  });

  it('returns an empty list when the car has no past claims', async () => {
    const { ports } = createFakePorts({ searchHits: [] });

    const result = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-21' } }, reference: 'BK-5E02' },
      ports,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.history).toEqual([]);
    }
  });

  it('escapes quotes in the plate when building JQL', async () => {
    const { ports, searchedJqls } = createFakePorts({
      connectorOverride: {
        async getBooking(reference) {
          return {
            reference,
            status: 'completed',
            plate: 'GR "4821"-24',
            car: { make: 'Toyota', model: 'Corolla', year: 2022 },
            renterName: 'Test Renter',
            start: '2026-11-01T00:00:00Z',
            end: '2026-11-02T00:00:00Z',
            pickup: 'Accra',
            amount: 500,
            currency: 'USD',
            paymentStatus: 'paid',
            depositHeld: 500,
            source: 'demo data',
          };
        },
      },
    });

    const result = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-22' } }, reference: 'BK-FF21' },
      ports,
    );

    expect(result.ok).toBe(true);
    expect(searchedJqls[0]).toContain('text ~ "\\"GR \\"4821\\"-24\\""');
  });

  it('returns error when reference is missing or malformed', async () => {
    const { ports } = createFakePorts();
    const missing = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-23' } } },
      ports,
    );
    expect(missing.ok).toBe(false);

    const bad = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-23' } }, reference: 'BK-GHIJ' },
      ports,
    );
    expect(bad.ok).toBe(false);
  });
});
