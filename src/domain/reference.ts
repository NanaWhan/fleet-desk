const REFERENCE_IN_TEXT = /\bBK-[0-9a-fA-F]{4}\b/gi;
const EXACT_REFERENCE = /^BK-[0-9a-fA-F]{4}$/i;

export type ReferenceResult =
  | { ok: true; reference: string | null }
  | { ok: false; error: string };

export function normalizeReference(value: string): string | null {
  const trimmed = value.trim();
  if (!EXACT_REFERENCE.test(trimmed)) {
    return null;
  }
  return trimmed.toUpperCase();
}

export function extractReference(text: string): ReferenceResult {
  const matches = text.match(REFERENCE_IN_TEXT);
  if (!matches || matches.length === 0) {
    return { ok: true, reference: null };
  }
  const unique: string[] = [];
  for (const match of matches) {
    const upper = match.toUpperCase();
    if (!unique.includes(upper)) {
      unique.push(upper);
    }
  }
  if (unique.length > 1) {
    return {
      ok: false,
      error: `Multiple booking references found: ${unique.join(', ')}. Please specify which reference to use.`,
    };
  }
  return { ok: true, reference: unique[0] ?? null };
}
