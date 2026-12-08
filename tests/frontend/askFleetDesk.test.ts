import { describe, expect, it, vi } from 'vitest';
import {
  ROVO_OPEN_FAILED,
  ROVO_UNAVAILABLE,
  openFleetDesk,
  type RovoPort,
} from '../../src/frontend/askFleetDesk';

function port(overrides: Partial<RovoPort> = {}): RovoPort {
  return {
    isEnabled: vi.fn().mockResolvedValue(true),
    open: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('openFleetDesk', () => {
  it('opens the Fleet Desk agent with the claim prompt and returns no error', async () => {
    const rovo = port();
    await expect(openFleetDesk(rovo)).resolves.toBeNull();
    expect(rovo.open).toHaveBeenCalledWith({
      type: 'forge',
      agentKey: 'fleet-desk',
      agentName: 'Fleet Desk',
      prompt: 'Build a claim file for this request',
    });
  });

  it('returns the unavailable message and does not open when Rovo is off', async () => {
    const rovo = port({ isEnabled: vi.fn().mockResolvedValue(false) });
    await expect(openFleetDesk(rovo)).resolves.toBe(ROVO_UNAVAILABLE);
    expect(rovo.open).not.toHaveBeenCalled();
  });

  it('still tries to open when the Rovo check itself fails', async () => {
    const rovo = port({ isEnabled: vi.fn().mockRejectedValue(new Error('bridge')) });
    await expect(openFleetDesk(rovo)).resolves.toBeNull();
    expect(rovo.open).toHaveBeenCalledTimes(1);
  });

  it('returns the open-failed message when Rovo chat cannot open', async () => {
    const rovo = port({ open: vi.fn().mockRejectedValue(new Error('Unable to open Rovo Chat')) });
    await expect(openFleetDesk(rovo)).resolves.toBe(ROVO_OPEN_FAILED);
  });
});
