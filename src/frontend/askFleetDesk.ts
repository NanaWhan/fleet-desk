export interface RovoPort {
  isEnabled: () => Promise<boolean>;
  open: (payload: {
    type: 'forge';
    agentKey: string;
    agentName: string;
    prompt?: string;
  }) => Promise<void>;
}

export const ROVO_UNAVAILABLE =
  'Rovo is not turned on for this site, so Fleet Desk cannot open. An admin can check AI and Rovo in Atlassian Administration.';

export const ROVO_OPEN_FAILED =
  'Fleet Desk could not open Rovo chat on this site. Open Rovo from the top bar and pick Fleet Desk, or ask an admin to check that Rovo agents are available.';

export async function openFleetDesk(rovo: RovoPort): Promise<string | null> {
  let enabled = true;
  try {
    enabled = await rovo.isEnabled();
  } catch {
    enabled = true;
  }
  if (!enabled) {
    return ROVO_UNAVAILABLE;
  }
  try {
    await rovo.open({
      type: 'forge',
      agentKey: 'fleet-desk',
      agentName: 'Fleet Desk',
      prompt: 'Build a claim file for this request',
    });
    return null;
  } catch {
    return ROVO_OPEN_FAILED;
  }
}
