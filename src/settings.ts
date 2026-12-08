import { z } from 'zod';
import type { SettingsPort } from './platform';

export const SettingsSchema = z.object({
  connector: z.enum(['demo', 'rentUrRide']),
  policyPageId: z.string().trim().min(1).optional(),
});

export type Settings = z.infer<typeof SettingsSchema>;

const DEFAULT_SETTINGS: Settings = { connector: 'demo' };

export async function loadSettings(port: SettingsPort): Promise<Settings> {
  try {
    const raw = await port.getRawSettings();
    const parsed = SettingsSchema.safeParse(raw);
    if (!parsed.success) {
      return DEFAULT_SETTINGS;
    }
    return parsed.data;
  } catch {
    return DEFAULT_SETTINGS;
  }
}
