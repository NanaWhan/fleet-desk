import api, { fetch, route } from '@forge/api';
import { kvs } from '@forge/kvs';

export interface JiraIssue {
  key: string;
  summary: string;
  description: string;
}

export interface JiraSearchHit {
  key: string;
  created: string;
  summary: string;
  status: string;
}

export interface ConfluencePage {
  id: string;
  title: string;
  storageHtml: string;
}

export interface BookingCar {
  make: string;
  model: string;
  year: number;
}

export interface Booking {
  reference: string;
  status: string;
  plate: string | null;
  car: BookingCar | null;
  renterName: string;
  start: string;
  end: string;
  pickup: string | null;
  amount: number | null;
  currency: string;
  paymentStatus: string;
  depositHeld: number | null;
  source: string;
}

export class RentalConnectorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RentalConnectorError';
  }
}

export interface HttpPort {
  getJson(
    url: string,
    headers: Record<string, string>,
    timeoutMs: number,
  ): Promise<{ status: number; body: unknown }>;
}

export interface JiraPort {
  getIssue(issueKey: string): Promise<JiraIssue | null>;
  searchIssues(jql: string, maxResults: number): Promise<JiraSearchHit[]>;
  addInternalComment(issueKey: string, body: string): Promise<{ id: string }>;
}

export interface ConfluencePort {
  getPage(pageId: string): Promise<ConfluencePage | null>;
}

export interface SettingsPort {
  getRawSettings(): Promise<unknown>;
  saveRawSettings(value: unknown): Promise<void>;
  getToken(): Promise<string | undefined>;
  saveToken(token: string): Promise<void>;
}

export interface RentalConnector {
  getBooking(reference: string): Promise<Booking | null>;
}

export interface ActionPorts {
  jira: JiraPort;
  confluence: ConfluencePort;
  settings: SettingsPort;
  http?: HttpPort;
  connectorOverride?: RentalConnector;
}

function extractAdfText(node: unknown): string {
  if (typeof node === 'string') {
    return node;
  }
  if (!node || typeof node !== 'object') {
    return '';
  }
  const record = node as Record<string, unknown>;
  if (typeof record.text === 'string') {
    return record.text;
  }
  if (Array.isArray(record.content)) {
    return record.content
      .map((child) => extractAdfText(child))
      .filter((part) => part.length > 0)
      .join('\n');
  }
  return '';
}

export class HttpStatusError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

export function createForgeJiraPort(): JiraPort {
  return {
    async getIssue(issueKey: string): Promise<JiraIssue | null> {
      const response = await api
        .asUser()
        .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description`, {
          headers: { Accept: 'application/json' },
        });
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new HttpStatusError(
          `Jira returned HTTP ${response.status} when reading ${issueKey}.`,
          response.status,
        );
      }
      const data = (await response.json()) as {
        key?: string;
        fields?: { summary?: unknown; description?: unknown };
      };
      const summary = typeof data.fields?.summary === 'string' ? data.fields.summary : '';
      const rawDescription = data.fields?.description;
      const description =
        typeof rawDescription === 'string' ? rawDescription : extractAdfText(rawDescription);
      return {
        key: data.key ?? issueKey,
        summary,
        description,
      };
    },

    async searchIssues(jql: string, maxResults: number): Promise<JiraSearchHit[]> {
      const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jql,
          maxResults,
          fields: ['summary', 'created', 'status'],
        }),
      });
      if (!response.ok) {
        throw new HttpStatusError(
          `Jira search returned HTTP ${response.status}.`,
          response.status,
        );
      }
      const data = (await response.json()) as {
        issues?: Array<{
          key?: string;
          fields?: {
            created?: unknown;
            summary?: unknown;
            status?: { name?: unknown };
          };
        }>;
      };
      const issues = Array.isArray(data.issues) ? data.issues : [];
      return issues
        .filter((item): item is { key: string; fields?: typeof item.fields } => typeof item.key === 'string')
        .map((item) => ({
          key: item.key,
          created: typeof item.fields?.created === 'string' ? item.fields.created : '',
          summary: typeof item.fields?.summary === 'string' ? item.fields.summary : '',
          status: typeof item.fields?.status?.name === 'string' ? item.fields.status.name : '',
        }));
    },

    async addInternalComment(issueKey: string, body: string): Promise<{ id: string }> {
      const response = await api
        .asApp()
        .requestJira(route`/rest/servicedeskapi/request/${issueKey}/comment`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            body,
            public: false,
          }),
        });
      if (!response.ok) {
        throw new HttpStatusError(
          `Jira Service Management returned HTTP ${response.status} when posting internal comment.`,
          response.status,
        );
      }
      const data = (await response.json()) as { id?: string | number };
      return { id: String(data.id ?? '') };
    },
  };
}

export function createForgeConfluencePort(): ConfluencePort {
  return {
    async getPage(pageId: string): Promise<ConfluencePage | null> {
      const response = await api
        .asUser()
        .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`, {
          headers: { Accept: 'application/json' },
        });
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new HttpStatusError(
          `Confluence returned HTTP ${response.status} when reading page ${pageId}.`,
          response.status,
        );
      }
      const data = (await response.json()) as {
        id?: string;
        title?: string;
        body?: { storage?: { value?: string } };
      };
      return {
        id: data.id ?? pageId,
        title: data.title ?? '',
        storageHtml: data.body?.storage?.value ?? '',
      };
    },
  };
}

export function createForgeSettingsPort(): SettingsPort {
  return {
    async getRawSettings(): Promise<unknown> {
      return kvs.get('settings');
    },
    async saveRawSettings(value: unknown): Promise<void> {
      await kvs.set('settings', value);
    },
    async getToken(): Promise<string | undefined> {
      const value = await kvs.getSecret('rentUrRideToken');
      return typeof value === 'string' ? value : undefined;
    },
    async saveToken(token: string): Promise<void> {
      await kvs.setSecret('rentUrRideToken', token);
    },
  };
}

export function createForgeHttpPort(): HttpPort {
  return {
    async getJson(
      url: string,
      headers: Record<string, string>,
      timeoutMs: number,
    ): Promise<{ status: number; body: unknown }> {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const response = await Promise.race([
          fetch(url, { method: 'GET', headers }),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('Request timed out')), timeoutMs);
          }),
        ]);
        let body: unknown = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }
        return { status: response.status, body };
      } catch {
        throw new RentalConnectorError(
          'Could not reach the rental system. Try again in a minute.',
        );
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    },
  };
}
