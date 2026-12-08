import { describe, expect, it } from 'vitest';
import { RentalConnectorError } from '../../src/platform';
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

  it('cleans quotes from the plate when building JQL', async () => {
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
    expect(searchedJqls[0]).toContain('text ~ "\\"GR 4821-24\\""');
  });

  it('returns error and does not call Jira search when plate is unsearchable', async () => {
    const { ports, searchedJqls } = createFakePorts({
      connectorOverride: {
        async getBooking(reference) {
          return {
            reference,
            status: 'completed',
            plate: '"""',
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
      { context: { jira: { issueKey: 'CLM-26' } }, reference: 'BK-FF21' },
      ports,
    );

    expect(result).toEqual({
      ok: false,
      error: 'Booking BK-FF21 has a plate Fleet Desk cannot search for.',
    });
    expect(searchedJqls).toHaveLength(0);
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

  it('returns error and does not call Jira search when booking plate is null', async () => {
    const { ports, searchedJqls } = createFakePorts({
      connectorOverride: {
        async getBooking() {
          return {
            reference: 'BK-79B1',
            status: 'confirmed',
            plate: null,
            car: null,
            renterName: 'Nana Wan',
            start: '2026-12-09T00:00:00Z',
            end: '2026-12-12T00:00:00Z',
            pickup: null,
            amount: 2700,
            currency: 'GHS',
            paymentStatus: 'paid',
            depositHeld: null,
            source: 'RentUrRide',
          };
        },
      },
    });

    const result = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-24' } }, reference: 'BK-79B1' },
      ports,
    );

    expect(result).toEqual({
      ok: false,
      error: 'Booking BK-79B1 has no car linked, so car history cannot be searched.',
    });
    expect(searchedJqls).toHaveLength(0);
  });

  it('surfaces RentalConnectorError message directly', async () => {
    const { ports } = createFakePorts({
      connectorOverride: {
        async getBooking() {
          throw new RentalConnectorError('The rental system returned an error (HTTP 503). Try again later.');
        },
      },
    });

    const result = await getCarHistoryAction(
      { context: { jira: { issueKey: 'CLM-25' } }, reference: 'BK-79B1' },
      ports,
    );

    expect(result).toEqual({
      ok: false,
      error: 'The rental system returned an error (HTTP 503). Try again later.',
    });
  });
});
