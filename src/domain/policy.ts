export const CLAIM_TYPES = [
  'damage',
  'late-return',
  'fuel',
  'cleaning',
  'charge-dispute',
  'other',
] as const;

export type ClaimType = (typeof CLAIM_TYPES)[number];

export interface PolicyClause {
  heading: string;
  text: string;
}

export interface PolicyClausesResult {
  clauses: PolicyClause[];
  message?: string;
}

const KEYWORDS: Record<Exclude<ClaimType, 'other'>, readonly string[]> = {
  damage: ['damage', 'scratch', 'dent', 'accident', 'collision', 'repair', 'excess', 'bumper', 'windscreen'],
  'late-return': ['late', 'overdue', 'return', 'grace', 'extension', 'delay', 'hourly'],
  fuel: ['fuel', 'petrol', 'diesel', 'tank', 'refuel', 'gas'],
  cleaning: ['clean', 'cleaning', 'smoke', 'smoking', 'odor', 'odour', 'stain', 'pet', 'valet'],
  'charge-dispute': ['charge', 'dispute', 'billing', 'refund', 'deposit', 'fee', 'invoice', 'payment'],
};

const MAX_CLAUSES = 5;

export function isClaimType(value: string): value is ClaimType {
  return (CLAIM_TYPES as readonly string[]).includes(value);
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'");
}

function stripHtml(html: string): string {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n');
  const withoutTags = withBreaks.replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(withoutTags)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function splitByHeadings(storageHtml: string): PolicyClause[] {
  const headingRegex = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi;
  const matches = Array.from(storageHtml.matchAll(headingRegex));
  if (matches.length === 0) {
    const body = stripHtml(storageHtml);
    return body ? [{ heading: 'Policy', text: body }] : [];
  }

  const sections: PolicyClause[] = [];
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i]!;
    const next = matches[i + 1];
    const heading = stripHtml(current[1] ?? '');
    const bodyStart = (current.index ?? 0) + current[0].length;
    const bodyEnd = next?.index ?? storageHtml.length;
    const text = stripHtml(storageHtml.slice(bodyStart, bodyEnd));
    if (heading || text) {
      sections.push({
        heading: heading || 'Untitled section',
        text,
      });
    }
  }
  return sections;
}

export function policyClauses(storageHtml: string, claimType: ClaimType): PolicyClausesResult {
  if (claimType === 'other') {
    return {
      clauses: [],
      message: 'No policy clauses are automatically matched for claim type "other".',
    };
  }

  const keywords = KEYWORDS[claimType];
  const sections = splitByHeadings(storageHtml);
  const matched: PolicyClause[] = [];

  for (const section of sections) {
    const haystack = `${section.heading}\n${section.text}`.toLowerCase();
    if (keywords.some((keyword) => haystack.includes(keyword))) {
      matched.push(section);
      if (matched.length >= MAX_CLAUSES) {
        break;
      }
    }
  }

  if (matched.length === 0) {
    return {
      clauses: [],
      message: `No policy sections matched claim type "${claimType}".`,
    };
  }

  return { clauses: matched };
}
