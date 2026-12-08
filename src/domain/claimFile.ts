import type { Booking, JiraIssue, JiraSearchHit } from '../platform';
import { formatDate, formatPeriod } from './dates';
import type { PolicyClause } from './policy';

export const MAX_CLAIM_FILE_LENGTH = 30_000;

export interface ClaimFileInput {
  issue: JiraIssue;
  booking: Booking | null;
  history: JiraSearchHit[];
  policyPageTitle?: string;
  policyClauses: PolicyClause[];
  missingItems: string[];
  draftReply: string;
}

function escapeWikiLineStart(text: string): string {
  return text.replace(/^(\s*)(h[1-6]\.|[*#\-{|\[])/gm, '$1\\$2');
}

function formatBookingLines(booking: Booking | null): string[] {
  if (!booking) {
    return ['Booking details unavailable.'];
  }
  const src = `(${booking.source})`;
  const vehicle = booking.car
    ? `${booking.car.year} ${booking.car.make} ${booking.car.model}`
    : 'not recorded';
  const plate = booking.plate ?? 'not recorded';
  const pickup = booking.pickup ?? 'not recorded';
  const amount =
    booking.amount !== null
      ? `${booking.currency} ${booking.amount} (${booking.paymentStatus}) ${src}`
      : `not recorded ${src}`;
  const deposit =
    booking.depositHeld !== null
      ? `${booking.currency} ${booking.depositHeld} ${src}`
      : `none recorded ${src}`;
  return [
    `* Reference: ${booking.reference} ${src}`,
    `* Status: ${booking.status} ${src}`,
    `* Vehicle: ${vehicle} ${src}`,
    `* Plate: ${plate} ${src}`,
    `* Renter: ${booking.renterName} ${src}`,
    `* Rental period: ${formatPeriod(booking.start, booking.end)} ${src}`,
    `* Pickup: ${pickup} ${src}`,
    `* Amount: ${amount}`,
    `* Deposit held: ${deposit}`,
  ];
}

function formatHistoryLines(history: JiraSearchHit[], truncatedCount: number): string[] {
  if (history.length === 0 && truncatedCount === 0) {
    return ['None found.'];
  }
  const lines = history.map(
    (item) => `* ${item.key} | ${formatDate(item.created)} | ${item.summary} [${item.status}]`,
  );
  if (truncatedCount > 0) {
    lines.push(`... (${truncatedCount} older claim(s) omitted to stay within size limit)`);
  }
  return lines;
}

function formatPolicyLines(clauses: PolicyClause[], pageTitle?: string): string[] {
  if (clauses.length === 0) {
    return ['None found.'];
  }
  const header = pageTitle ? `Source page: ${pageTitle}` : 'Source page: Operator policy';
  const lines = [header];
  for (const clause of clauses) {
    lines.push(`* ${clause.heading}:`);
    const paragraphs = clause.text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    for (const paragraph of paragraphs) {
      lines.push(`** ${escapeWikiLineStart(paragraph)}`);
    }
  }
  return lines;
}

function formatMissingLines(missingItems: string[]): string[] {
  if (missingItems.length === 0) {
    return ['None.'];
  }
  return missingItems.map((item) => `* ${item}`);
}

function renderClaimFile(
  input: ClaimFileInput,
  historySubset: JiraSearchHit[],
  truncatedCount: number,
  options?: { maxDescription?: number; maxPolicyText?: number },
): string {
  const rawDescription =
    options?.maxDescription !== undefined && input.issue.description.length > options.maxDescription
      ? `${input.issue.description.slice(0, options.maxDescription)}... (truncated)`
      : input.issue.description;

  const summary = escapeWikiLineStart(input.issue.summary);
  const description = escapeWikiLineStart(rawDescription);
  const draftReply = escapeWikiLineStart(input.draftReply);

  const clauses =
    options?.maxPolicyText !== undefined
      ? input.policyClauses.map((clause) => ({
          heading: clause.heading,
          text:
            clause.text.length > options.maxPolicyText!
              ? `${clause.text.slice(0, options.maxPolicyText!)}...`
              : clause.text,
        }))
      : input.policyClauses;

  const sections = [
    [
      'h3. Request',
      `* Key: ${input.issue.key}`,
      `* Summary: ${summary}`,
      `* Description: ${description || '(empty)'}`,
    ].join('\n'),
    ['h3. Booking facts', ...formatBookingLines(input.booking)].join('\n'),
    ['h3. Past claims on this car', ...formatHistoryLines(historySubset, truncatedCount)].join('\n'),
    ['h3. Policy clauses', ...formatPolicyLines(clauses, input.policyPageTitle)].join('\n'),
    ['h3. Missing items', ...formatMissingLines(input.missingItems)].join('\n'),
    ['h3. Draft reply (edit before sending)', draftReply].join('\n'),
  ];

  return sections.join('\n\n');
}

export function buildClaimFile(input: ClaimFileInput): string {
  const full = renderClaimFile(input, input.history, 0);
  if (full.length <= MAX_CLAIM_FILE_LENGTH) {
    return full;
  }

  for (let keep = input.history.length - 1; keep >= 0; keep--) {
    const truncatedCount = input.history.length - keep;
    const candidate = renderClaimFile(input, input.history.slice(0, keep), truncatedCount);
    if (candidate.length <= MAX_CLAIM_FILE_LENGTH) {
      return candidate;
    }
  }

  const trimmedPolicy = renderClaimFile(input, [], input.history.length, {
    maxPolicyText: 400,
    maxDescription: 2_000,
  });
  if (trimmedPolicy.length <= MAX_CLAIM_FILE_LENGTH) {
    return trimmedPolicy;
  }

  return renderClaimFile(input, [], input.history.length, {
    maxPolicyText: 100,
    maxDescription: 500,
  });
}
