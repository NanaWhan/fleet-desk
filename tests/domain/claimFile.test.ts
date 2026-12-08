import { describe, expect, it } from 'vitest';
import { buildClaimFile, MAX_CLAIM_FILE_LENGTH } from '../../src/domain/claimFile';
import type { Booking, JiraIssue, JiraSearchHit } from '../../src/platform';

const ISSUE: JiraIssue = {
  key: 'CLM-101',
  summary: 'Bumper scratch on BK-FF21',
  description: 'Renter disputes the scratch charge on return.',
};

const BOOKING: Booking = {
  reference: 'BK-FF21',
  status: 'completed',
  plate: 'GR 4821-24',
  car: { make: 'Toyota', model: 'Corolla', year: 2022 },
  renterName: 'Kwame Mensah',
  start: '2026-11-18T09:00:00Z',
  end: '2026-11-21T17:00:00Z',
  pickup: 'Kotoka International Airport, Terminal 3, Accra',
  amount: 180,
  currency: 'USD',
  paymentStatus: 'paid',
  depositHeld: 300,
  source: 'demo data',
};

describe('buildClaimFile', () => {
  it('renders all sections with source tags on booking facts and draft reply marker', () => {
    const text = buildClaimFile({
      issue: ISSUE,
      booking: BOOKING,
      history: [
        {
          key: 'CLM-88',
          created: '2026-10-12T10:00:00Z',
          summary: 'Rear bumper scuff',
          status: 'Done',
        },
      ],
      policyPageTitle: 'Accra Fleet Rental Policy',
      policyClauses: [{ heading: 'Damage', text: 'Excess is USD 300.' }],
      missingItems: [],
      draftReply: 'Hello Kwame, thank you for reaching out.',
    });

    expect(text).toContain('h3. Request');
    expect(text).toContain('h3. Booking facts');
    expect(text).toContain('* Reference: BK-FF21 (demo data)');
    expect(text).toContain('* Plate: GR 4821-24 (demo data)');
    expect(text).toContain(
      '* Rental period: 18 Nov 2026, 09:00 UTC to 21 Nov 2026, 17:00 UTC (demo data)',
    );
    expect(text).toContain('* CLM-88 | 12 Oct 2026, 10:00 UTC | Rear bumper scuff [Done]');
    expect(text).toContain('Source page: Accra Fleet Rental Policy');
    expect(text).toContain('* Damage:\n** Excess is USD 300.');
    expect(text).toContain('h3. Draft reply (edit before sending)');
    expect(text).toContain('Hello Kwame, thank you for reaching out.');
  });

  it('splits multi-paragraph policy clauses into nested bullets and escapes wiki line starts', () => {
    const text = buildClaimFile({
      issue: ISSUE,
      booking: BOOKING,
      history: [],
      policyPageTitle: 'Accra Fleet Rental Policy',
      policyClauses: [
        {
          heading: 'Damage',
          text: 'First paragraph.\n\n* bullet line\nh1. heading line\n',
        },
      ],
      missingItems: [],
      draftReply: 'Hello Kwame.',
    });

    const policySection = text.split('h3. Policy clauses\n')[1]!.split('\n\nh3. Missing items')[0]!;
    const clauseLines = policySection.split('\n').slice(1);
    expect(clauseLines).toEqual([
      '* Damage:',
      '** First paragraph.',
      '** \\* bullet line',
      '** \\h1. heading line',
    ]);
  });

  it('uses Jira wiki markup with no line starting with # or - ', () => {
    const text = buildClaimFile({
      issue: ISSUE,
      booking: BOOKING,
      history: [
        {
          key: 'CLM-88',
          created: '2026-10-12T10:00:00Z',
          summary: 'Rear bumper scuff',
          status: 'Done',
        },
      ],
      policyPageTitle: 'Accra Fleet Rental Policy',
      policyClauses: [{ heading: 'Damage', text: 'Excess is USD 300.' }],
      missingItems: ['Photos of return inspection'],
      draftReply: 'Hello Kwame, thank you for reaching out.',
    });

    for (const line of text.split('\n')) {
      expect(line.startsWith('#')).toBe(false);
      expect(line.startsWith('- ')).toBe(false);
    }
  });

  it('escapes line-starting wiki markup in renter text and draft reply', () => {
    const text = buildClaimFile({
      issue: {
        key: 'CLM-102',
        summary: 'Dispute\nh2. Fake summary',
        description: 'Line 1\nh3. Booking facts\n* Status: refunded\n# numbered\n- bullet\n{panel}\n|cell|\n[link]',
      },
      booking: BOOKING,
      history: [],
      policyClauses: [],
      missingItems: [],
      draftReply: 'Hello\nh1. Fake heading\n* fake bullet',
    });

    expect(text).toContain('\\h2. Fake summary');
    expect(text).toContain('\\h3. Booking facts');
    expect(text).toContain('\\* Status: refunded');
    expect(text).toContain('\\# numbered');
    expect(text).toContain('\\- bullet');
    expect(text).toContain('\\{panel}');
    expect(text).toContain('\\|cell|');
    expect(text).toContain('\\[link]');
    expect(text).toContain('\\h1. Fake heading');
    expect(text).toContain('\\* fake bullet');
  });

  it('truncates history first when over the 30,000 char cap and keeps booking facts intact', () => {
    const hugeHistory: JiraSearchHit[] = Array.from({ length: 400 }, (_, i) => ({
      key: `CLM-${i + 1}`,
      created: '2026-11-01T00:00:00Z',
      summary: `Long historical claim description ${'x'.repeat(120)} #${i + 1}`,
      status: 'Closed',
    }));

    const text = buildClaimFile({
      issue: ISSUE,
      booking: BOOKING,
      history: hugeHistory,
      policyPageTitle: 'Accra Fleet Rental Policy',
      policyClauses: [{ heading: 'Damage', text: 'Excess is USD 300.' }],
      missingItems: [],
      draftReply: 'Hello Kwame, we are reviewing your claim.',
    });

    expect(text.length).toBeLessThanOrEqual(MAX_CLAIM_FILE_LENGTH);
    expect(text).toContain('older claim(s) omitted');
    expect(text).toContain('* Reference: BK-FF21 (demo data)');
    expect(text).toContain('* Deposit held: USD 300 (demo data)');
  });

  it('renders null pickup, deposit, amount, plate, and car safely', () => {
    const text = buildClaimFile({
      issue: ISSUE,
      booking: {
        reference: 'BK-79B1',
        status: 'confirmed',
        plate: null,
        car: null,
        renterName: 'Nana Wan',
        start: '2026-12-09T00:00:00Z',
        end: '2026-12-12T00:00:00Z',
        pickup: null,
        amount: null,
        currency: 'GHS',
        paymentStatus: 'unpaid',
        depositHeld: null,
        source: 'RentUrRide',
      },
      history: [],
      policyClauses: [],
      missingItems: [],
      draftReply: 'Hello Nana, we are reviewing your claim.',
    });

    expect(text).toContain('* Vehicle: not recorded (RentUrRide)');
    expect(text).toContain('* Plate: not recorded (RentUrRide)');
    expect(text).toContain('* Pickup: not recorded (RentUrRide)');
    expect(text).toContain('* Amount: not recorded (RentUrRide)');
    expect(text).toContain('* Deposit held: none recorded (RentUrRide)');
  });
});
