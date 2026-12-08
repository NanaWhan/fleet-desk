import type { RentalConnector } from '../platform';
import type { Settings } from '../settings';
import { createDemoConnector } from './demo';

export type ConnectorResolution =
  | { ok: true; connector: RentalConnector }
  | { ok: false; error: string };

export function resolveConnector(
  settings: Settings,
  override?: RentalConnector,
): ConnectorResolution {
  if (settings.connector === 'rentUrRide') {
    return {
      ok: false,
      error: 'The RentUrRide connector is not set up yet.',
    };
  }
  return {
    ok: true,
    connector: override ?? createDemoConnector(),
  };
}
