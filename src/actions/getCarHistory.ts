import { RentalConnectorError, type ActionPorts, type Booking, type JiraSearchHit } from '../platform';
import { loadSettings } from '../settings';
import { resolveConnector } from '../connector/index';
import { normalizeReference } from '../domain/reference';
import { historyJql, searchablePlate } from '../domain/jql';
import { resolveIssueKey, type ActionResult, type BaseActionPayload } from './common';

export interface GetCarHistoryPayload extends BaseActionPayload {
  reference?: string;
}

export interface GetCarHistoryData {
  reference: string;
  plate: string;
  history: JiraSearchHit[];
}

const MAX_HISTORY_RESULTS = 10;

export async function getCarHistoryAction(
  payload: GetCarHistoryPayload | undefined,
  ports: ActionPorts,
): Promise<ActionResult<GetCarHistoryData>> {
  const keyResult = resolveIssueKey(payload);
  if (!keyResult.ok) {
    return keyResult;
  }

  const rawRef = typeof payload?.reference === 'string' ? payload.reference.trim() : '';
  if (!rawRef) {
    return {
      ok: false,
      error: 'A booking reference is required to look up car history.',
    };
  }

  const reference = normalizeReference(rawRef);
  if (!reference) {
    return {
      ok: false,
      error: `Booking reference "${rawRef}" is malformed. Expected format BK-XXXX (4 hex characters).`,
    };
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

  if (!booking.plate) {
    return {
      ok: false,
      error: `Booking ${reference} has no car linked, so car history cannot be searched.`,
    };
  }

  const plate = searchablePlate(booking.plate);
  if (!plate) {
    return {
      ok: false,
      error: `Booking ${reference} has a plate Fleet Desk cannot search for.`,
    };
  }

  const jql = historyJql(plate, keyResult.issueKey);
  let hits: JiraSearchHit[];
  try {
    hits = await ports.jira.searchIssues(jql, MAX_HISTORY_RESULTS);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      error: `Could not search Jira for car history on plate ${booking.plate}: ${message}`,
    };
  }

  const filtered = hits
    .filter((item) => item.key !== keyResult.issueKey)
    .slice(0, MAX_HISTORY_RESULTS);

  return {
    ok: true,
    reference,
    plate: booking.plate,
    history: filtered,
  };
}
