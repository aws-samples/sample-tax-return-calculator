import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbW2 } from './generators';
import {
  computeRefundOrOwed,
  computeFederalWithholding,
  computeStateWithholding,
} from '../../src/refund';

describe('Refund property tests', () => {
  // Feature: tax-return-calculator, Property 18: Refund/owed is withholding minus liability
  // **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**
  it('Property 18: Refund/owed is withholding minus liability', () => {
    const arbNonNeg = fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true });

    fc.assert(
      fc.property(arbNonNeg, arbNonNeg, (liability, withholding) => {
        const result = computeRefundOrOwed(liability, withholding);

        // Refund and owed must never be negative
        expect(result.refund).toBeGreaterThanOrEqual(0);
        expect(result.owed).toBeGreaterThanOrEqual(0);

        // Exactly one of refund or owed is positive (or both zero when equal)
        if (withholding > liability) {
          expect(result.refund).toBeCloseTo(withholding - liability, 5);
          expect(result.owed).toBe(0);
        } else {
          expect(result.owed).toBeCloseTo(liability - withholding, 5);
          expect(result.refund).toBe(0);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Validates: Requirement 6.1 — federal withholding is sum of W-2 federal withheld + estimated payments
  it('Federal withholding sums W-2 federal tax withheld and estimated payments', () => {
    const arbNonNeg = fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true });

    fc.assert(
      fc.property(
        fc.array(arbW2, { maxLength: 5 }),
        arbNonNeg,
        (w2s, estimatedPayments) => {
          const result = computeFederalWithholding(w2s, estimatedPayments);
          const expected = w2s.reduce((sum, w2) => sum + w2.federalTaxWithheld, 0) + estimatedPayments;
          expect(result).toBeCloseTo(expected, 5);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Validates: Requirement 6.2 — state withholding is sum of W-2 state withheld + estimated payments
  it('State withholding sums W-2 state tax withheld and estimated payments', () => {
    const arbNonNeg = fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true });

    fc.assert(
      fc.property(
        fc.array(arbW2, { maxLength: 5 }),
        arbNonNeg,
        (w2s, estimatedPayments) => {
          const result = computeStateWithholding(w2s, estimatedPayments);
          const expected = w2s.reduce((sum, w2) => sum + w2.stateTaxWithheld, 0) + estimatedPayments;
          expect(result).toBeCloseTo(expected, 5);
        },
      ),
      { numRuns: 100 },
    );
  });
});
