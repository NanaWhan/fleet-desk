import type { ConfluencePort, SettingsPort } from '../platform';
import { DEFAULT_SETTINGS, SettingsSchema, loadSettings, type Settings } from '../settings';

export interface SettingsResolverPorts {
  settings: SettingsPort;
  confluence: ConfluencePort;
}

export interface GetSettingsResult {
  settings: Settings;
  isDefault: boolean;
  hasToken: boolean;
}

export type SaveSettingsResult =
  | { ok: true; settings: Settings; hasToken: boolean; pageTitle?: string }
  | { ok: false; error: string };

const TOKEN_ERROR = 'Token must be letters and digits only, up to 200 characters.';
const TOKEN_REGEX = /^[A-Za-z0-9]{1,200}$/;

async function readHasToken(port: SettingsPort): Promise<boolean> {
  try {
    const token = await port.getToken();
    return typeof token === 'string' && token.trim().length > 0;
  } catch {
    return false;
  }
}

export async function getSettings(
  ports: Pick<SettingsResolverPorts, 'settings'>,
): Promise<GetSettingsResult> {
  const hasToken = await readHasToken(ports.settings);
  try {
    const raw = await ports.settings.getRawSettings();
    const parsed = SettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return { settings: DEFAULT_SETTINGS, isDefault: true, hasToken };
    }
    const clean: Settings = parsed.data.policyPageId
      ? { connector: parsed.data.connector, policyPageId: parsed.data.policyPageId }
      : { connector: parsed.data.connector };
    return { settings: clean, isDefault: false, hasToken };
  } catch {
    const fallback = await loadSettings(ports.settings);
    return { settings: fallback, isDefault: true, hasToken };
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

  let newToken: string | undefined;
  if (input && typeof input === 'object' && 'token' in input) {
    const rawToken = (input as { token?: unknown }).token;
    if (rawToken !== undefined) {
      if (typeof rawToken !== 'string') {
        return { ok: false, error: TOKEN_ERROR };
      }
      const trimmed = rawToken.trim();
      if (trimmed.length > 0) {
        if (!TOKEN_REGEX.test(trimmed)) {
          return { ok: false, error: TOKEN_ERROR };
        }
        newToken = trimmed;
      }
    }
  }

  const { connector, policyPageId } = parsed.data;
  const existingHasToken = await readHasToken(ports.settings);

  if (connector === 'rentUrRide' && !newToken && !existingHasToken) {
    return {
      ok: false,
      error: 'Enter the RentUrRide token to use the RentUrRide connector.',
    };
  }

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
    if (newToken) {
      await ports.settings.saveToken(newToken);
    }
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
    hasToken: Boolean(newToken) || existingHasToken,
    ...(pageTitle !== undefined ? { pageTitle } : {}),
  };
}
