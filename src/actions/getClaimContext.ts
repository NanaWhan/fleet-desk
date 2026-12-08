import { RentalConnectorError, type ActionPorts, type Booking, type JiraIssue } from '../platform';
import { loadSettings } from '../settings';
import { resolveConnector } from '../connector/index';
import { extractReference, normalizeReference } from '../domain/reference';
import { resolveIssueKey, type ActionResult, type BaseActionPayload } from './common';

export interface GetClaimContextPayload extends BaseActionPayload {
  reference?: string;
}

export interface GetClaimContextData {
  issue: JiraIssue;
  reference: string;
  booking: Booking;
}

export async function getClaimContextAction(
  payload: GetClaimContextPayload | undefined,
  ports: ActionPorts,
): Promise<ActionResult<GetClaimContextData>> {
  const keyResult = resolveIssueKey(payload);
  if (!keyResult.ok) {
    return keyResult;
  }

  let issue: JiraIssue | null;
  try {
    issue = await ports.jira.getIssue(keyResult.issueKey);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      error: `Could not read Jira request ${keyResult.issueKey}: ${message}`,
    };
  }

  if (!issue) {
    return {
      ok: false,
      error: `Jira request ${keyResult.issueKey} was not found.`,
    };
  }

  let reference: string;
  const rawInputRef = typeof payload?.reference === 'string' ? payload.reference.trim() : '';
  if (rawInputRef.length > 0) {
    const normalized = normalizeReference(rawInputRef);
    if (!normalized) {
      return {
        ok: false,
        error: `Booking reference "${rawInputRef}" is malformed. Expected format BK-XXXX (4 hex characters).`,
      };
    }
    reference = normalized;
  } else {
    const extracted = extractReference(`${issue.summary}\n${issue.description}`);
    if (!extracted.ok) {
      return extracted;
    }
    if (!extracted.reference) {
      return {
        ok: false,
        error: 'No booking reference was provided and none was found in the request text.',
      };
    }
    reference = extracted.reference;
  }

  const settings = await loadSettings(ports.settings);
  const connectorResult = await resolveConnector(settings, ports, ports.connectorOverride);
  if (!connectorResult.ok) {
    return connectorResult;
  }

  let booking: Booking | null;
  try {
    booking = await connectorResult.connector.getBooking(reference);
  } catch (err) {
    if (err instanceof RentalConnectorError) {
      return { ok: false, error: err.message };
    }
    return {
      ok: false,
      error: `The rental system could not be reached when looking up booking ${reference}.`,
    };
  }

  if (!booking) {
    return {
      ok: false,
      error: `Booking ${reference} was not found in the rental system.`,
    };
  }

  return {
    ok: true,
    issue,
    reference,
    booking,
  };
}
