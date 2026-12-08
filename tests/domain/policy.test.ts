import { describe, expect, it } from 'vitest';
import { policyClauses } from '../../src/domain/policy';

const SAMPLE_HTML = `
  <h2>1. Vehicle Damage &amp; Excess</h2>
  <p>Renters are responsible for bodywork scratch or dent repair up to the GHS 1,000 deposit.</p>
  <h2>2. Late Return</h2>
  <p>A 30-minute grace period applies. Overdue returns incur an hourly fee.</p>
  <h2>3. Fuel Policy</h2>
  <p>Return the vehicle with the same petrol tank level as at pickup.</p>
  <h2>4. Cleaning &amp; Smoking</h2>
  <p>Heavy stains or smoking odour incur a valet cleaning charge.</p>
  <h2>5. Billing &amp; Charge Disputes</h2>
  <p>Deposit refunds are processed within 5 business days after inspection.</p>
`;

describe('policyClauses', () => {
  it('strips HTML and returns matching sections with headings', () => {
    const result = policyClauses(SAMPLE_HTML, 'damage');
    expect(result.clauses).toHaveLength(1);
    expect(result.clauses[0]?.heading).toBe('1. Vehicle Damage & Excess');
    expect(result.clauses[0]?.text).toContain('GHS 1,000 deposit');
    expect(result.clauses[0]?.text).not.toContain('<p>');
  });

  it('returns no clauses and explains why for claimType other', () => {
    const result = policyClauses(SAMPLE_HTML, 'other');
    expect(result.clauses).toEqual([]);
    expect(result.message).toContain('other');
  });

  it('returns no clauses and a message when no section matches', () => {
    const html = '<h2>Office Hours</h2><p>We are open Monday to Saturday.</p>';
    const result = policyClauses(html, 'fuel');
    expect(result.clauses).toEqual([]);
    expect(result.message).toContain('fuel');
  });

  it('caps matched clauses at 5', () => {
    const manySections = Array.from(
      { length: 8 },
      (_, i) => `<h3>Damage rule ${i + 1}</h3><p>Scratch policy detail ${i + 1}.</p>`,
    ).join('\n');
    const result = policyClauses(manySections, 'damage');
    expect(result.clauses).toHaveLength(5);
  });
});
