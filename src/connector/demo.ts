import type { Booking, RentalConnector } from '../platform';

const DEMO_SOURCE = 'demo data';

const DEMO_BOOKINGS: readonly Booking[] = [
  {
    reference: 'BK-FF21',
    status: 'completed',
    plate: 'GR 4821-24',
    car: { make: 'Toyota', model: 'Corolla', year: 2022 },
    renterName: 'Kwame Mensah',
    start: '2026-11-18T09:00:00Z',
    end: '2026-11-21T17:00:00Z',
    pickup: 'Kotoka International Airport, Terminal 3, Accra',
    amount: 180,
    currency: 'USD',
    paymentStatus: 'paid',
    depositHeld: 300,
    source: DEMO_SOURCE,
  },
  {
    reference: 'BK-A3C9',
    status: 'completed',
    plate: 'GR 4821-24',
    car: { make: 'Toyota', model: 'Corolla', year: 2022 },
    renterName: 'Ama Boateng',
    start: '2026-11-25T08:30:00Z',
    end: '2026-11-27T18:00:00Z',
    pickup: 'Airport City, Accra',
    amount: 130,
    currency: 'USD',
    paymentStatus: 'paid',
    depositHeld: 300,
    source: DEMO_SOURCE,
  },
  {
    reference: 'BK-7D40',
    status: 'active',
    plate: 'GT 9104-23',
    car: { make: 'Hyundai', model: 'Tucson', year: 2023 },
    renterName: 'Kofi Asante',
    start: '2026-12-01T10:00:00Z',
    end: '2026-12-05T10:00:00Z',
    pickup: 'Osu Oxford Street, Accra',
    amount: 340,
    currency: 'USD',
    paymentStatus: 'paid',
    depositHeld: 400,
    source: DEMO_SOURCE,
  },
  {
    reference: 'BK-B18E',
    status: 'completed',
    plate: 'GT 9104-23',
    car: { make: 'Hyundai', model: 'Tucson', year: 2023 },
    renterName: 'Efua Osei',
    start: '2026-11-10T11:00:00Z',
    end: '2026-11-13T16:00:00Z',
    pickup: 'East Legon, Accra',
    amount: 255,
    currency: 'USD',
    paymentStatus: 'paid',
    depositHeld: 400,
    source: DEMO_SOURCE,
  },
  {
    reference: 'BK-5E02',
    status: 'completed',
    plate: 'GW 3318-24',
    car: { make: 'Kia', model: 'Sportage', year: 2024 },
    renterName: 'Yaw Owusu',
    start: '2026-11-28T07:00:00Z',
    end: '2026-11-30T19:00:00Z',
    pickup: 'Cantonments, Accra',
    amount: 230,
    currency: 'USD',
    paymentStatus: 'paid',
    depositHeld: 350,
    source: DEMO_SOURCE,
  },
  {
    reference: 'BK-9C6A',
    status: 'cancelled',
    plate: 'GE 7742-22',
    car: { make: 'Honda', model: 'CR-V', year: 2021 },
    renterName: 'Abena Adjei',
    start: '2026-12-03T12:00:00Z',
    end: '2026-12-06T12:00:00Z',
    pickup: 'Spintex Road, Accra',
    amount: 270,
    currency: 'USD',
    paymentStatus: 'refunded',
    depositHeld: 0,
    source: DEMO_SOURCE,
  },
];

const BOOKING_MAP = new Map<string, Booking>(
  DEMO_BOOKINGS.map((booking) => [booking.reference.toUpperCase(), booking]),
);

export function createDemoConnector(): RentalConnector {
  return {
    async getBooking(reference: string): Promise<Booking | null> {
      const found = BOOKING_MAP.get(reference.trim().toUpperCase());
      return found ? { ...found, car: found.car ? { ...found.car } : null } : null;
    },
  };
}
