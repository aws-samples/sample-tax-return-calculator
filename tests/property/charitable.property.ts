import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbCharitableContribution } from './generators';
import { computeCharitableDeduction } from '../../src/charitable';
import { federalTaxConfig } from '../../src/tax-config';

describe('Charitable deduction property tests', () => {
  const cashCapRate = federalTaxConfig.charitableCashCapRate;     // 0.60
  const propertyCapRate = federalTaxConfig.charitablePropertyCapRate; // 0.30
  const form8283Threshold = federalTaxConfig.form8283Threshold;   // 500

  // Feature: tax-return-calculator, Property 8: Charitable contribution caps
  // **Validates: Requirements 2.8, 12.3, 12.4**
  it('Property 8: Charitable contribution caps', () => {
    fc.assert(
      fc.property(
        fc.array(arbCharitableContribution, { minLength: 0, maxLength: 5 }),
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (contributions, agi) => {
          const result = computeCharitableDeduction(contributions, agi);

          // Cash contributions shall not exceed 60% of AGI
          expect(result.deductibleCash).toBeLessThanOrEqual(agi * cashCapRate + 1e-6);
          expect(result.deductibleCash).toBeGreaterThanOrEqual(0);

          // Property/securities contributions shall not exceed 30% of AGI
          expect(result.deductibleProperty).toBeLessThanOrEqual(agi * propertyCapRate + 1e-6);
          expect(result.deductibleProperty).toBeGreaterThanOrEqual(0);

          // totalDeductible = deductibleCash + deductibleProperty
          expect(result.totalDeductible).toBeCloseTo(
            result.deductibleCash + result.deductibleProperty,
            5,
          );

          // Deductible cash should not exceed actual total cash contributed
          const totalCash = contributions
            .filter(c => c.donationType === 'cash')
            .reduce((sum, c) => sum + c.amount, 0);
          expect(result.deductibleCash).toBeLessThanOrEqual(totalCash + 1e-6);

          // Deductible property should not exceed actual total property/securities contributed
          const totalProperty = contributions
            .filter(c => c.donationType === 'property' || c.donationType === 'securities')
            .reduce((sum, c) => sum + c.amount, 0);
          expect(result.deductibleProperty).toBeLessThanOrEqual(totalProperty + 1e-6);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 9: Form 8283 flagging for non-cash donations over $500
  // **Validates: Requirements 12.5**
  it('Property 9: Form 8283 flagging for non-cash donations over $500', () => {
    fc.assert(
      fc.property(
        fc.array(arbCharitableContribution, { minLength: 0, maxLength: 5 }),
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (contributions, agi) => {
          const result = computeCharitableDeduction(contributions, agi);

          // Every non-cash contribution with amount > 500 must appear in form8283Required
          const expectedFlagged = contributions.filter(
            c =>
              (c.donationType === 'property' || c.donationType === 'securities') &&
              c.amount > form8283Threshold,
          );

          expect(result.form8283Required).toHaveLength(expectedFlagged.length);

          // Each flagged contribution should match one from the expected set
          for (const flagged of result.form8283Required) {
            expect(flagged.donationType).not.toBe('cash');
            expect(flagged.amount).toBeGreaterThan(form8283Threshold);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
