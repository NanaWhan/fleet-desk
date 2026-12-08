import { z } from 'zod';
import type { SettingsPort } from './platform';

const policyPageIdSchema = z
  .string()
  .transform((val) => val.trim())
  .refine((val) => val.length === 0 || /^\d+$/.test(val), {
    message: 'Policy page ID must contain digits only.',
  })
  .refine((val) => val.length <= 20, {
    message: 'Policy page ID must be at most 20 digits.',
  })
  .transform((val) => (val.length === 0 ? undefined : val))
  .optional();

export const SettingsSchema = z.object({
  connector: z.enum(['demo', 'rentUrRide'], {
    errorMap: () => ({ message: 'Rental connector must be Demo data or RentUrRide.' }),
  }),
  policyPageId: policyPageIdSchema,
});

export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = { connector: 'demo' };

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
