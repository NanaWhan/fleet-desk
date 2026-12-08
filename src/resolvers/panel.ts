import { z } from 'zod';
import type { ActionPorts, Booking } from '../platform';
import { loadSettings } from '../settings';
import { getClaimContextAction } from '../actions/getClaimContext';

const PanelContextSchema = z.object({
  extension: z
    .object({
      issue: z
        .object({
          key: z.string().trim().min(1),
        })
        .optional(),
    })
    .optional(),
});

export interface PanelResult {
  ok: boolean;
  booking?: Booking;
  reference?: string;
  error?: string;
  settingsNote?: string;
}

const MISSING_POLICY_NOTE = 'No policy page set. An admin can set it in Apps > Fleet Desk.';

export async function getPanelContext(
  reqContext: unknown,
  ports: ActionPorts,
): Promise<PanelResult> {
  const settings = await loadSettings(ports.settings);
  const settingsNote = settings.policyPageId ? undefined : MISSING_POLICY_NOTE;

  const parsedContext = PanelContextSchema.safeParse(reqContext);
  const issueKey = parsedContext.success ? parsedContext.data.extension?.issue?.key : undefined;

  if (!issueKey) {
    return {
      ok: false,
      error: 'No Jira issue key was found in the panel context.',
      ...(settingsNote ? { settingsNote } : {}),
    };
  }

  const result = await getClaimContextAction(
    { context: { jira: { issueKey } } },
    ports,
  );

  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
      ...(settingsNote ? { settingsNote } : {}),
    };
  }

  return {
    ok: true,
    booking: result.booking,
    reference: result.reference,
    ...(settingsNote ? { settingsNote } : {}),
  };
}
