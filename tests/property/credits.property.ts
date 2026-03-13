import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbTaxCredit } from './generators';
import { applyCredits } from '../../src/credits';

describe('Credits property tests', () => {
  // Feature: tax-return-calculator, Property 17: Non-refundable credits floor liability at zero; refundable credits generate refund
  // **Validates: Requirements 5.1, 5.2, 5.3**
  it('Property 17: Non-refundable credits floor liability at zero; refundable credits generate refund', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.array(arbTaxCredit, { maxLength: 10 }),
        (federalLiability, credits) => {
          const result = applyCredits(federalLiability, credits);

          // Adjusted liability must never be negative
          expect(result.adjustedLiability).toBeGreaterThanOrEqual(0);

          // Refundable credits excess must never be negative
          expect(result.refundableCreditsExcess).toBeGreaterThanOrEqual(0);

          // Manually compute expected values to verify
          const nonRefundableTotal = credits
            .filter((c) => !c.refundable)
            .reduce((sum, c) => sum + c.amount, 0);
          const refundableTotal = credits
            .filter((c) => c.refundable)
            .reduce((sum, c) => sum + c.amount, 0);

          // After non-refundable credits, liability floors at zero
          const afterNonRefundable = Math.max(0, federalLiability - nonRefundableTotal);

          // After refundable credits, excess becomes refund
          const afterRefundable = afterNonRefundable - refundableTotal;
          const expectedAdjustedLiability = Math.max(0, afterRefundable);
          const expectedExcess = Math.max(0, -afterRefundable);

          expect(result.adjustedLiability).toBeCloseTo(expectedAdjustedLiability, 5);
          expect(result.refundableCreditsExcess).toBeCloseTo(expectedExcess, 5);

          // Non-refundable credits alone cannot reduce liability below zero
          if (refundableTotal === 0) {
            expect(result.adjustedLiability).toBeGreaterThanOrEqual(0);
            expect(result.refundableCreditsExcess).toBe(0);
          }

          // If there are only refundable credits and they exceed liability,
          // the excess should be recorded
          if (nonRefundableTotal === 0 && refundableTotal > federalLiability) {
            expect(result.refundableCreditsExcess).toBeGreaterThan(0);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
