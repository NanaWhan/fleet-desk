import { describe, expect, it } from 'vitest';
import { createRentUrRideConnector, RENT_UR_RIDE_BASE_URL } from '../../src/connector/rentUrRide';
import { resolveConnector } from '../../src/connector/index';
import { RentalConnectorError, type HttpPort } from '../../src/platform';
import { createFakePorts } from '../actions/fakes';

const SENTINEL_TOKEN = 'SENTINELTOKEN998877';

const SAMPLE_BODY = {
  reference: 'BK-79B1',
  status: 'confirmed',
  plate: 'DEMO-103',
  car: { make: 'Toyota', model: 'RAV4', year: 2021 },
  renterName: 'Nana Wan',
  start: '2026-12-09T00:00:00Z',
  end: '2026-12-12T00:00:00Z',
  pickup: null,
  amount: 2700.0,
  currency: 'GHS',
  paymentStatus: 'paid',
  depositHeld: null,
};

function fakeHttp(
  handler: (
    url: string,
    headers: Record<string, string>,
    timeoutMs: number,
  ) => Promise<{ status: number; body: unknown }>,
): HttpPort {
  return { getJson: handler };
}

describe('createRentUrRideConnector', () => {
  it('maps 200 sample body, sends correct URL, header, timeout, and URL-encodes reference', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    let capturedTimeout = 0;

    const http = fakeHttp(async (url, headers, timeoutMs) => {
      capturedUrl = url;
      capturedHeaders = headers;
      capturedTimeout = timeoutMs;
      return { status: 200, body: SAMPLE_BODY };
    });

    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);
    const booking = await connector.getBooking('BK-79B1');

    expect(capturedUrl).toBe(`${RENT_UR_RIDE_BASE_URL}/api/fleetdesk/bookings/BK-79B1`);
    expect(capturedHeaders['X-FleetDesk-Token']).toBe(SENTINEL_TOKEN);
    expect(capturedTimeout).toBe(20_000);
    expect(booking).toEqual({
      reference: 'BK-79B1',
      status: 'confirmed',
      plate: 'DEMO-103',
      car: { make: 'Toyota', model: 'RAV4', year: 2021 },
      renterName: 'Nana Wan',
      start: '2026-12-09T00:00:00Z',
      end: '2026-12-12T00:00:00Z',
      pickup: null,
      amount: 2700,
      currency: 'GHS',
      paymentStatus: 'paid',
      depositHeld: null,
      source: 'RentUrRide',
    });
    expect(JSON.stringify(booking)).not.toContain(SENTINEL_TOKEN);
  });

  it('URL-encodes special characters in reference', async () => {
    let capturedUrl = '';
    const http = fakeHttp(async (url) => {
      capturedUrl = url;
      return { status: 404, body: { message: 'Not found' } };
    });

    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);
    await connector.getBooking('BK/12 34');

    expect(capturedUrl).toBe(`${RENT_UR_RIDE_BASE_URL}/api/fleetdesk/bookings/BK%2F12%2034`);
  });

  it('accepts 200 body with plate null, car null, and amount null', async () => {
    const http = fakeHttp(async () => ({
      status: 200,
      body: { ...SAMPLE_BODY, plate: null, car: null, amount: null },
    }));

    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);
    const booking = await connector.getBooking('BK-79B1');

    expect(booking?.plate).toBeNull();
    expect(booking?.car).toBeNull();
    expect(booking?.amount).toBeNull();
    expect(booking?.source).toBe('RentUrRide');
  });

  it('throws RentalConnectorError on 200 with missing required field', async () => {
    const { renterName: _omitted, ...incomplete } = SAMPLE_BODY;
    const http = fakeHttp(async () => ({ status: 200, body: incomplete }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    await expect(connector.getBooking('BK-79B1')).rejects.toThrow(RentalConnectorError);
    await expect(connector.getBooking('BK-79B1')).rejects.toThrow(
      'The rental system sent a booking Fleet Desk could not read.',
    );
  });

  it('throws RentalConnectorError on 200 with non-JSON (null) body', async () => {
    const http = fakeHttp(async () => ({ status: 200, body: null }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    await expect(connector.getBooking('BK-79B1')).rejects.toThrow(RentalConnectorError);
    await expect(connector.getBooking('BK-79B1')).rejects.toThrow(
      'The rental system sent a booking Fleet Desk could not read.',
    );
  });

  it('returns null on 404', async () => {
    const http = fakeHttp(async () => ({ status: 404, body: { message: 'Not found' } }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    expect(await connector.getBooking('BK-0000')).toBeNull();
  });

  it('throws specific RentalConnectorError on 401 without leaking token', async () => {
    const http = fakeHttp(async () => ({ status: 401, body: { message: 'Unauthorized' } }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    try {
      await connector.getBooking('BK-79B1');
      expect.fail('Expected RentalConnectorError');
    } catch (err) {
      expect(err).toBeInstanceOf(RentalConnectorError);
      const message = (err as Error).message;
      expect(message).toBe(
        'The rental system rejected the Fleet Desk token. Check it in Apps > Fleet Desk.',
      );
      expect(message).not.toContain(SENTINEL_TOKEN);
    }
  });

  it('throws backend message on 409 when message is a string', async () => {
    const http = fakeHttp(async () => ({
      status: 409,
      body: { message: 'More than one booking matches BK-79B1' },
    }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    await expect(connector.getBooking('BK-79B1')).rejects.toThrow(
      'More than one booking matches BK-79B1',
    );
  });

  it('throws fallback message on 409 when body has no message string', async () => {
    const http = fakeHttp(async () => ({ status: 409, body: {} }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    await expect(connector.getBooking('BK-79B1')).rejects.toThrow(
      'More than one booking matches this reference.',
    );
  });

  it('throws specific RentalConnectorError on 400', async () => {
    const http = fakeHttp(async () => ({ status: 400, body: { message: 'Bad reference' } }));
    const connector = createRentUrRideConnector(http, SENTINEL_TOKEN);

    await expect(connector.getBooking('BK-BAD')).rejects.toThrow(
      'The rental system did not accept reference BK-BAD.',
    );
  });

  it('throws specific RentalConnectorError on 500 and 503', async () => {
    const http500 = fakeHttp(async () => ({ status: 500, body: { message: 'Server error' } }));
    const http503 = fakeHttp(async () => ({ status: 503, body: null }));

    await expect(
      createRentUrRideConnector(http500, SENTINEL_TOKEN).getBooking('BK-79B1'),
    ).rejects.toThrow('The rental system returned an error (HTTP 500). Try again later.');

    await expect(
      createRentUrRideConnector(http503, SENTINEL_TOKEN).getBooking('BK-79B1'),
    ).rejects.toThrow('The rental system returned an error (HTTP 503). Try again later.');
  });

  it('throws could-not-reach RentalConnectorError on timeout or network error', async () => {
    const httpTimeout = fakeHttp(async () => {
      throw new RentalConnectorError(
        'Could not reach the rental system. Try again in a minute.',
      );
    });
    const httpNetwork = fakeHttp(async () => {
      throw new Error('ECONNRESET');
    });

    await expect(
      createRentUrRideConnector(httpTimeout, SENTINEL_TOKEN).getBooking('BK-79B1'),
    ).rejects.toThrow('Could not reach the rental system. Try again in a minute.');

    await expect(
      createRentUrRideConnector(httpNetwork, SENTINEL_TOKEN).getBooking('BK-79B1'),
    ).rejects.toThrow('Could not reach the rental system. Try again in a minute.');
  });
});

describe('resolveConnector', () => {
  it('returns setup error for rentUrRide when no token is saved', async () => {
    const { ports } = createFakePorts({ token: undefined });
    const result = await resolveConnector({ connector: 'rentUrRide' }, ports);

    expect(result).toEqual({
      ok: false,
      error: 'Add the RentUrRide token in Apps > Fleet Desk before using the RentUrRide connector.',
    });
  });

  it('returns working RentUrRide connector when token is saved', async () => {
    const http = fakeHttp(async () => ({ status: 200, body: SAMPLE_BODY }));
    const { ports } = createFakePorts({ token: SENTINEL_TOKEN, http });
    const result = await resolveConnector({ connector: 'rentUrRide' }, ports);

    expect(result.ok).toBe(true);
    if (result.ok) {
      const booking = await result.connector.getBooking('BK-79B1');
      expect(booking?.reference).toBe('BK-79B1');
      expect(booking?.source).toBe('RentUrRide');
    }
  });

  it('returns demo connector unchanged for demo setting', async () => {
    const { ports } = createFakePorts();
    const result = await resolveConnector({ connector: 'demo' }, ports);

    expect(result.ok).toBe(true);
    if (result.ok) {
      const booking = await result.connector.getBooking('BK-FF21');
      expect(booking?.source).toBe('demo data');
    }
  });
});
