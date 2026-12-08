export interface ActionContext {
  jira?: {
    issueKey?: string;
  };
}

export interface BaseActionPayload {
  context?: ActionContext;
  issueKey?: string;
}

export type ActionResult<T extends object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

const JIRA_KEY_PATTERN = /^[A-Z][A-Z0-9_]*-[0-9]+$/;

export function resolveIssueKey(
  payload: BaseActionPayload | undefined,
): { ok: true; issueKey: string } | { ok: false; error: string } {
  const fromContext = payload?.context?.jira?.issueKey?.trim();
  const candidate = fromContext && fromContext.length > 0 ? fromContext : payload?.issueKey?.trim();

  if (!candidate) {
    return {
      ok: false,
      error: 'No Jira issue key was found in context and no issueKey input was provided.',
    };
  }

  if (!JIRA_KEY_PATTERN.test(candidate)) {
    return {
      ok: false,
      error: `Invalid Jira issue key "${candidate}". Expected a key like PROJ-123.`,
    };
  }

  return { ok: true, issueKey: candidate };
}
