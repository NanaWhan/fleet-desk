import type {
  ActionPorts,
  ConfluencePage,
  JiraIssue,
  JiraSearchHit,
  RentalConnector,
} from '../../src/platform';

export interface FakePortsOptions {
  issues?: Record<string, JiraIssue>;
  searchHits?: JiraSearchHit[];
  onSearch?: (jql: string, maxResults: number) => JiraSearchHit[] | Promise<JiraSearchHit[]>;
  onAddComment?: (issueKey: string, body: string) => { id: string } | Promise<{ id: string }>;
  pages?: Record<string, ConfluencePage>;
  onGetPage?: (pageId: string) => ConfluencePage | null | Promise<ConfluencePage | null>;
  rawSettings?: unknown;
  onSaveSettings?: (value: unknown) => void | Promise<void>;
  connectorOverride?: RentalConnector;
}

export function createFakePorts(options: FakePortsOptions = {}): {
  ports: ActionPorts;
  postedComments: Array<{ issueKey: string; body: string }>;
  searchedJqls: string[];
  savedSettings: unknown[];
} {
  const postedComments: Array<{ issueKey: string; body: string }> = [];
  const searchedJqls: string[] = [];
  const savedSettings: unknown[] = [];

  const ports: ActionPorts = {
    jira: {
      async getIssue(issueKey: string): Promise<JiraIssue | null> {
        return options.issues?.[issueKey] ?? null;
      },
      async searchIssues(jql: string, maxResults: number): Promise<JiraSearchHit[]> {
        searchedJqls.push(jql);
        if (options.onSearch) {
          return options.onSearch(jql, maxResults);
        }
        return (options.searchHits ?? []).slice(0, maxResults);
      },
      async addInternalComment(issueKey: string, body: string): Promise<{ id: string }> {
        postedComments.push({ issueKey, body });
        if (options.onAddComment) {
          return options.onAddComment(issueKey, body);
        }
        return { id: 'comment-1001' };
      },
    },
    confluence: {
      async getPage(pageId: string): Promise<ConfluencePage | null> {
        if (options.onGetPage) {
          return options.onGetPage(pageId);
        }
        return options.pages?.[pageId] ?? null;
      },
    },
    settings: {
      async getRawSettings(): Promise<unknown> {
        return options.rawSettings;
      },
      async saveRawSettings(value: unknown): Promise<void> {
        savedSettings.push(value);
        if (options.onSaveSettings) {
          await options.onSaveSettings(value);
        }
      },
    },
    ...(options.connectorOverride ? { connectorOverride: options.connectorOverride } : {}),
  };

  return { ports, postedComments, searchedJqls, savedSettings };
}
