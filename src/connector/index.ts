import {
  createForgeHttpPort,
  type HttpPort,
  type RentalConnector,
  type SettingsPort,
} from '../platform';
import type { Settings } from '../settings';
import { createDemoConnector } from './demo';
import { createRentUrRideConnector } from './rentUrRide';

export type ConnectorResolution =
  | { ok: true; connector: RentalConnector }
  | { ok: false; error: string };

export async function resolveConnector(
  settings: Settings,
  ports: { settings: SettingsPort; http?: HttpPort },
  override?: RentalConnector,
): Promise<ConnectorResolution> {
  if (settings.connector === 'rentUrRide') {
    const token = await ports.settings.getToken();
    if (!token || token.trim().length === 0) {
      return {
        ok: false,
        error: 'Add the RentUrRide token in Apps > Fleet Desk before using the RentUrRide connector.',
      };
    }
    return {
      ok: true,
      connector:
        override ?? createRentUrRideConnector(ports.http ?? createForgeHttpPort(), token),
    };
  }
  return {
    ok: true,
    connector: override ?? createDemoConnector(),
  };
}
