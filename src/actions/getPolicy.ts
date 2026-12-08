import type { ActionPorts, ConfluencePage } from '../platform';
import { loadSettings } from '../settings';
import { CLAIM_TYPES, isClaimType, policyClauses, type ClaimType, type PolicyClause } from '../domain/policy';
import type { ActionResult } from './common';

export interface GetPolicyPayload {
  claimType?: string;
}

export interface GetPolicyData {
  claimType: ClaimType;
  pageTitle: string;
  clauses: PolicyClause[];
  message?: string;
}

export async function getPolicyAction(
  payload: GetPolicyPayload | undefined,
  ports: ActionPorts,
): Promise<ActionResult<GetPolicyData>> {
  const rawClaimType = typeof payload?.claimType === 'string' ? payload.claimType.trim() : '';
  if (!isClaimType(rawClaimType)) {
    return {
      ok: false,
      error: `Invalid claimType "${rawClaimType}". Must be one of: ${CLAIM_TYPES.join(', ')}.`,
    };
  }

  const settings = await loadSettings(ports.settings);
  if (!settings.policyPageId) {
    return {
      ok: false,
      error: 'No policy page ID is configured in Fleet Desk settings.',
    };
  }

  let page: ConfluencePage | null;
  try {
    page = await ports.confluence.getPage(settings.policyPageId);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      error: `Could not read policy page ${settings.policyPageId} from Confluence: ${message}`,
    };
  }

  if (!page) {
    return {
      ok: false,
      error: `Policy page ${settings.policyPageId} was not found in Confluence (404).`,
    };
  }

  const result = policyClauses(page.storageHtml, rawClaimType);
  return {
    ok: true,
    claimType: rawClaimType,
    pageTitle: page.title,
    clauses: result.clauses,
    ...(result.message ? { message: result.message } : {}),
  };
}
