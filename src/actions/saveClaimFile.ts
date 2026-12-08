import {
  RentalConnectorError,
  type ActionPorts,
  type Booking,
  type JiraIssue,
  type JiraSearchHit,
} from '../platform';
import { loadSettings } from '../settings';
import { resolveConnector } from '../connector/index';
import { extractReference, normalizeReference } from '../domain/reference';
import { historyJql, searchablePlate } from '../domain/jql';
import { CLAIM_TYPES, isClaimType, policyClauses, type PolicyClause } from '../domain/policy';
import { buildClaimFile } from '../domain/claimFile';
import { resolveIssueKey, type ActionResult, type BaseActionPayload } from './common';

export const MAX_DRAFT_REPLY_LENGTH = 2_000;
const MAX_HISTORY_RESULTS = 10;

export interface SaveClaimFilePayload extends BaseActionPayload {
  claimType?: string;
  draftReply?: string;
  reference?: string;
}

export interface SaveClaimFileData {
  issueKey: string;
  commentId: string;
}

export async function saveClaimFileAction(
  payload: SaveClaimFilePayload | undefined,
  ports: ActionPorts,
): Promise<ActionResult<SaveClaimFileData>> {
  const keyResult = resolveIssueKey(payload);
  if (!keyResult.ok) {
    return keyResult;
  }

  const rawClaimType = typeof payload?.claimType === 'string' ? payload.claimType.trim() : '';
  if (!isClaimType(rawClaimType)) {
    return {
      ok: false,
      error: `Invalid claimType "${rawClaimType}". Must be one of: ${CLAIM_TYPES.join(', ')}.`,
    };
  }

  const rawDraftReply = typeof payload?.draftReply === 'string' ? payload.draftReply.trim() : '';
  if (rawDraftReply.length === 0) {
    return {
      ok: false,
      error: 'draftReply is required and cannot be empty.',
    };
  }
  if (rawDraftReply.length > MAX_DRAFT_REPLY_LENGTH) {
    return {
      ok: false,
      error: `draftReply exceeds the maximum length of ${MAX_DRAFT_REPLY_LENGTH} characters (got ${rawDraftReply.length}).`,
    };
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

  const missingItems: string[] = [];
  let reference: string | null = null;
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
    reference = extracted.reference;
    if (!reference) {
      missingItems.push('No booking reference found in the request text.');
    }
  }

  const settings = await loadSettings(ports.settings);
  let booking: Booking | null = null;
  let history: JiraSearchHit[] = [];

  if (reference) {
    const connectorResult = await resolveConnector(settings, ports, ports.connectorOverride);
    if (!connectorResult.ok) {
      missingItems.push(connectorResult.error);
    } else {
      try {
        booking = await connectorResult.connector.getBooking(reference);
        if (!booking) {
          missingItems.push(`Booking ${reference} was not found in the rental system.`);
        }
      } catch (err) {
        if (err instanceof RentalConnectorError) {
          missingItems.push(err.message);
        } else {
          missingItems.push(`The rental system could not be reached for booking ${reference}.`);
        }
      }
    }
  }

  if (booking) {
    if (
      (rawClaimType === 'damage' || rawClaimType === 'charge-dispute') &&
      booking.depositHeld === null
    ) {
      missingItems.push(`No deposit is recorded for booking ${booking.reference} in the rental system.`);
    }
    if (booking.paymentStatus !== 'paid') {
      missingItems.push(
        `Booking ${booking.reference} payment status is ${booking.paymentStatus}, not paid.`,
      );
    }

    if (!booking.plate) {
      missingItems.push(`Booking ${booking.reference} has no car linked, so car history cannot be searched.`);
    } else {
      const plate = searchablePlate(booking.plate);
      if (!plate) {
        missingItems.push(`Booking ${booking.reference} has a plate Fleet Desk cannot search for.`);
      } else {
        try {
          const hits = await ports.jira.searchIssues(
            historyJql(plate, keyResult.issueKey),
            MAX_HISTORY_RESULTS,
          );
          history = hits
            .filter((item) => item.key !== keyResult.issueKey)
            .slice(0, MAX_HISTORY_RESULTS);
        } catch {
          missingItems.push(`Past claims for plate ${booking.plate} could not be fetched from Jira.`);
        }
      }
    }
  }

  let policyPageTitle: string | undefined;
  let clauses: PolicyClause[] = [];
  if (!settings.policyPageId) {
    missingItems.push('No policy page ID is configured in Fleet Desk settings.');
  } else {
    try {
      const page = await ports.confluence.getPage(settings.policyPageId);
      if (!page) {
        missingItems.push(`Policy page ${settings.policyPageId} was not found in Confluence.`);
      } else {
        policyPageTitle = page.title;
        const policyResult = policyClauses(page.storageHtml, rawClaimType);
        clauses = policyResult.clauses;
        if (policyResult.clauses.length === 0 && policyResult.message) {
          missingItems.push(policyResult.message);
        }
      }
    } catch {
      missingItems.push(`Policy page ${settings.policyPageId} could not be read from Confluence.`);
    }
  }

  const noteBody = buildClaimFile({
    issue,
    booking,
    history,
    policyPageTitle,
    policyClauses: clauses,
    missingItems,
    draftReply: rawDraftReply,
  });

  try {
    const posted = await ports.jira.addInternalComment(keyResult.issueKey, noteBody);
    return {
      ok: true,
      issueKey: keyResult.issueKey,
      commentId: posted.id,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      error: `Failed to post internal claim file comment on ${keyResult.issueKey}: ${message}`,
    };
  }
}
