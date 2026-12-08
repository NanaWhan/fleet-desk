import { describe, expect, it } from 'vitest';
import { createDemoConnector } from '../../src/connector/demo';

describe('createDemoConnector', () => {
  it('returns 6 Ghana bookings across 4 cars, all tagged with source demo data', async () => {
    const connector = createDemoConnector();
    const refs = ['BK-FF21', 'BK-A3C9', 'BK-7D40', 'BK-B18E', 'BK-5E02', 'BK-9C6A'];
    const plates = new Set<string>();

    for (const ref of refs) {
      const booking = await connector.getBooking(ref);
      expect(booking).not.toBeNull();
      expect(booking?.source).toBe('demo data');
      expect(booking?.currency).toBe('USD');
      expect(booking?.plate).not.toBeNull();
      plates.add(booking!.plate!);
    }

    expect(plates.size).toBe(4);
  });

  it('returns null for an unknown reference', async () => {
    const connector = createDemoConnector();
    expect(await connector.getBooking('BK-0000')).toBeNull();
  });
});
