import { z } from 'zod';
import {
  RentalConnectorError,
  type Booking,
  type HttpPort,
  type RentalConnector,
} from '../platform';

export const RENT_UR_RIDE_BASE_URL = 'https://renturride-backend.fly.dev';
const REQUEST_TIMEOUT_MS = 20_000;

const RentUrRideCarSchema = z.object({
  make: z.string(),
  model: z.string(),
  year: z.number(),
});

const RentUrRideBookingSchema = z.object({
  reference: z.string(),
  status: z.string(),
  plate: z.string().nullable(),
  car: RentUrRideCarSchema.nullable(),
  renterName: z.string(),
  start: z.string(),
  end: z.string(),
  pickup: z.string().nullable(),
  amount: z.number().nullable(),
  currency: z.string(),
  paymentStatus: z.string(),
  depositHeld: z.number().nullable(),
});

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === 'object' && 'message' in body) {
    const msg = (body as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg;
    }
  }
  return undefined;
}

export function createRentUrRideConnector(http: HttpPort, token: string): RentalConnector {
  return {
    async getBooking(reference: string): Promise<Booking | null> {
      const url = `${RENT_UR_RIDE_BASE_URL}/api/fleetdesk/bookings/${encodeURIComponent(reference)}`;
      let response: { status: number; body: unknown };
      try {
        response = await http.getJson(
          url,
          {
            Accept: 'application/json',
            'X-FleetDesk-Token': token,
          },
          REQUEST_TIMEOUT_MS,
        );
      } catch (err) {
        if (err instanceof RentalConnectorError) {
          throw err;
        }
        throw new RentalConnectorError(
          'Could not reach the rental system. Try again in a minute.',
        );
      }

      if (response.status === 404) {
        return null;
      }

      if (response.status === 401) {
        throw new RentalConnectorError(
          'The rental system rejected the Fleet Desk token. Check it in Apps > Fleet Desk.',
        );
      }

      if (response.status === 409) {
        const message =
          extractErrorMessage(response.body) ??
          'More than one booking matches this reference.';
        throw new RentalConnectorError(message);
      }

      if (response.status === 400) {
        throw new RentalConnectorError(
          `The rental system did not accept reference ${reference}.`,
        );
      }

      if (response.status !== 200) {
        throw new RentalConnectorError(
          `The rental system returned an error (HTTP ${response.status}). Try again later.`,
        );
      }

      const parsed = RentUrRideBookingSchema.safeParse(response.body);
      if (!parsed.success) {
        throw new RentalConnectorError(
          'The rental system sent a booking Fleet Desk could not read.',
        );
      }

      const data = parsed.data;
      return {
        reference: data.reference,
        status: data.status,
        plate: data.plate,
        car: data.car,
        renterName: data.renterName,
        start: data.start,
        end: data.end,
        pickup: data.pickup,
        amount: data.amount,
        currency: data.currency,
        paymentStatus: data.paymentStatus,
        depositHeld: data.depositHeld,
        source: 'RentUrRide',
      };
    },
  };
}
