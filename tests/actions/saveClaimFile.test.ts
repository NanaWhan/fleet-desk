import { describe, expect, it } from 'vitest';
import { HttpStatusError, RentalConnectorError } from '../../src/platform';
import { MAX_DRAFT_REPLY_LENGTH, saveClaimFileAction } from '../../src/actions/saveClaimFile';
import { createFakePorts } from './fakes';

describe('saveClaimFileAction', () => {
  it('re-fetches facts from ports, posts an internal comment, and returns its id', async () => {
    const { ports, postedComments } = createFakePorts({
      issues: {
        'CLM-50': {
          key: 'CLM-50',
          summary: 'Bumper scratch on BK-FF21',
          description: 'Renter disputes the charge.',
        },
      },
      searchHits: [
        { key: 'CLM-12', created: '2026-10-01T08:00:00Z', summary: 'Prior scratch', status: 'Done' },
      ],
      rawSettings: { connector: 'demo', policyPageId: '555' },
      pages: {
        '555': {
          id: '555',
          title: 'Fleet Policy',
          storageHtml: '<h2>Damage Excess</h2><p>Deposit covers up to USD 300.</p>',
        },
      },
    });

    const result = await saveClaimFileAction(
      {
        context: { jira: { issueKey: 'CLM-50' } },
        claimType: 'damage',
        draftReply: 'Hello Kwame, we have received your message and are reviewing the photos.',
      },
      ports,
    );

    expect(result).toEqual({
      ok: true,
      issueKey: 'CLM-50',
      commentId: 'comment-1001',
    });
    expect(postedComments).toHaveLength(1);
    const body = postedComments[0]!.body;
    expect(body).toContain('h3. Booking facts');
    expect(body).toContain('* Plate: GR 4821-24 (demo data)');
    expect(body).toContain('* CLM-12 | 2026-10-01T08:00:00Z | Prior scratch [Done]');
    expect(body).toContain('Source page: Fleet Policy');
    expect(body).toContain('h3. Draft reply (edit before sending)');
    expect(body).toContain('Hello Kwame, we have received your message and are reviewing the photos.');
  });

  it('returns error when draftReply is empty or over 2,000 characters', async () => {
    const { ports, postedComments } = createFakePorts({
      issues: {
        'CLM-51': { key: 'CLM-51', summary: 'BK-FF21', description: '' },
      },
    });

    const empty = await saveClaimFileAction(
      { context: { jira: { issueKey: 'CLM-51' } }, claimType: 'damage', draftReply: '   ' },
      ports,
    );
    expect(empty.ok).toBe(false);

    const tooLong = await saveClaimFileAction(
      {
        context: { jira: { issueKey: 'CLM-51' } },
        claimType: 'damage',
        draftReply: 'a'.repeat(MAX_DRAFT_REPLY_LENGTH + 1),
      },
      ports,
    );
    expect(tooLong.ok).toBe(false);
    expect(postedComments).toHaveLength(0);
  });

  it('returns a specific error when posting the internal comment fails with 403 or 500', async () => {
    for (const status of [403, 500]) {
      const { ports } = createFakePorts({
        issues: {
          'CLM-52': { key: 'CLM-52', summary: 'BK-FF21', description: '' },
        },
        onAddComment() {
          throw new HttpStatusError(`JSM returned HTTP ${status}`, status);
        },
      });

      const result = await saveClaimFileAction(
        {
          context: { jira: { issueKey: 'CLM-52' } },
          claimType: 'damage',
          draftReply: 'Hello, we are reviewing your claim.',
        },
        ports,
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain(String(status));
      }
    }
  });

  it('surfaces RentalConnectorError in missing items and never leaks sentinel token in claim file', async () => {
    const sentinel = 'SENTINELTOKEN554433';
    const { ports, postedComments } = createFakePorts({
      rawSettings: { connector: 'rentUrRide' },
      token: sentinel,
      http: {
        async getJson() {
          return { status: 401, body: { message: 'Unauthorized' } };
        },
      },
      issues: {
        'CLM-53': { key: 'CLM-53', summary: 'BK-79B1', description: '' },
      },
    });

    const result = await saveClaimFileAction(
      {
        context: { jira: { issueKey: 'CLM-53' } },
        claimType: 'damage',
        draftReply: 'Hello, we are reviewing your claim.',
      },
      ports,
    );

    expect(result.ok).toBe(true);
    expect(postedComments).toHaveLength(1);
    expect(postedComments[0]!.body).toContain(
      'The rental system rejected the Fleet Desk token. Check it in Apps > Fleet Desk.',
    );
    expect(postedComments[0]!.body).not.toContain(sentinel);
  });

  it('surfaces RentalConnectorError when connectorOverride throws it', async () => {
    const { ports, postedComments } = createFakePorts({
      issues: {
        'CLM-54': { key: 'CLM-54', summary: 'BK-79B1', description: '' },
      },
      connectorOverride: {
        async getBooking() {
          throw new RentalConnectorError('More than one booking matches BK-79B1');
        },
      },
    });

    const result = await saveClaimFileAction(
      {
        context: { jira: { issueKey: 'CLM-54' } },
        claimType: 'damage',
        draftReply: 'Hello, we are reviewing your claim.',
      },
      ports,
    );

    expect(result.ok).toBe(true);
    expect(postedComments[0]!.body).toContain('More than one booking matches BK-79B1');
  });
});
