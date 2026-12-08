import type { ConfluencePort, SettingsPort } from '../platform';
import { DEFAULT_SETTINGS, SettingsSchema, loadSettings, type Settings } from '../settings';

export interface SettingsResolverPorts {
  settings: SettingsPort;
  confluence: ConfluencePort;
}

export interface GetSettingsResult {
  settings: Settings;
  isDefault: boolean;
}

export type SaveSettingsResult =
  | { ok: true; settings: Settings; pageTitle?: string }
  | { ok: false; error: string };

export async function getSettings(ports: Pick<SettingsResolverPorts, 'settings'>): Promise<GetSettingsResult> {
  try {
    const raw = await ports.settings.getRawSettings();
    const parsed = SettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return { settings: DEFAULT_SETTINGS, isDefault: true };
    }
    const clean: Settings = parsed.data.policyPageId
      ? { connector: parsed.data.connector, policyPageId: parsed.data.policyPageId }
      : { connector: parsed.data.connector };
    return { settings: clean, isDefault: false };
  } catch {
    const fallback = await loadSettings(ports.settings);
    return { settings: fallback, isDefault: true };
  }
}

export async function saveSettings(
  input: unknown,
  ports: SettingsResolverPorts,
): Promise<SaveSettingsResult> {
  const parsed = SettingsSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const field = firstIssue?.path.length ? firstIssue.path.join('.') : 'settings';
    const message = firstIssue?.message ?? 'Invalid settings input.';
    return {
      ok: false,
      error: message.includes(field) ? message : `Invalid ${field}: ${message}`,
    };
  }

  const { connector, policyPageId } = parsed.data;
  let pageTitle: string | undefined;

  if (policyPageId) {
    try {
      const page = await ports.confluence.getPage(policyPageId);
      if (!page) {
        return {
          ok: false,
          error: `Page ${policyPageId} was not found in Confluence.`,
        };
      }
      pageTitle = page.title;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      return {
        ok: false,
        error: `Could not verify Confluence page ${policyPageId}: ${message}`,
      };
    }
  }

  const toSave: Settings = policyPageId ? { connector, policyPageId } : { connector };

  try {
    await ports.settings.saveRawSettings(toSave);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      error: `Could not save settings: ${message}`,
    };
  }

  return {
    ok: true,
    settings: toSave,
    ...(pageTitle !== undefined ? { pageTitle } : {}),
  };
}
