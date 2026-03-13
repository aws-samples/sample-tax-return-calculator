import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbFilingStatus, arbItemizedDeductions, arbCharitableContribution, arbForm1098 } from './generators';
import { computeDeductions } from '../../src/deductions';
import { federalTaxConfig } from '../../src/tax-config';

describe('Deduction property tests', () => {
  // Feature: tax-return-calculator, Property 6: Deduction selection picks the greater amount
  // **Validates: Requirements 2.4, 2.5**
  it('Property 6: Deduction selection picks the greater amount', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        fc.option(arbItemizedDeductions, { nil: undefined }),
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (filingStatus, itemizedDeductions, agi) => {
          const charitableDeduction = 0;
          const mortgageInterestDeduction = 0;
          const carLoanInterestDeduction = 0;

          const result = computeDeductions(
            filingStatus,
            itemizedDeductions,
            agi,
            charitableDeduction,
            mortgageInterestDeduction,
            carLoanInterestDeduction,
            [],
            [],
          );

          const standardAmount = federalTaxConfig.standardDeduction[filingStatus];

          if (!itemizedDeductions) {
            // When no itemized deductions are provided, the standard deduction shall be used
            expect(result.type).toBe('standard');
            expect(result.amount).toBe(standardAmount);
          } else {
            // Compute the expected itemized total (SALT capped at $10,000)
            const effectiveSalt = Math.min(itemizedDeductions.saltTaxes, federalTaxConfig.saltCap);
            const itemizedTotal =
              effectiveSalt +
              itemizedDeductions.medicalExpenses +
              itemizedDeductions.otherDeductions +
              itemizedDeductions.mortgageInterest;

            // The deduction amount applied shall equal max(standardDeduction, computedItemizedTotal)
            const expectedAmount = Math.max(standardAmount, itemizedTotal);
            expect(result.amount).toBeCloseTo(expectedAmount, 5);

            if (itemizedTotal > standardAmount) {
              expect(result.type).toBe('itemized');
            } else {
              expect(result.type).toBe('standard');
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 7: SALT deduction is capped at $10,000
  // **Validates: Requirements 2.6**
  it('Property 7: SALT deduction is capped at $10,000', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        arbItemizedDeductions,
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (filingStatus, itemizedDeductions, agi) => {
          const result = computeDeductions(
            filingStatus,
            itemizedDeductions,
            agi,
            0, // charitableDeduction
            0, // mortgageInterestDeduction
            0, // carLoanInterestDeduction
            [],
            [],
          );

          // When itemized is chosen, verify the SALT cap is applied
          if (result.type === 'itemized' && result.details.itemizedTotal !== undefined) {
            // The effective SALT used shall equal min(saltTaxes, 10000)
            const effectiveSalt = Math.min(itemizedDeductions.saltTaxes, federalTaxConfig.saltCap);
            const expectedItemizedTotal =
              effectiveSalt +
              itemizedDeductions.medicalExpenses +
              itemizedDeductions.otherDeductions +
              itemizedDeductions.mortgageInterest;

            expect(result.details.itemizedTotal).toBeCloseTo(expectedItemizedTotal, 5);
          }

          // saltCapped flag should be true when saltTaxes exceeds the cap
          if (result.details.saltCapped !== undefined) {
            expect(result.details.saltCapped).toBe(itemizedDeductions.saltTaxes > federalTaxConfig.saltCap);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 30: Standard deduction info messages for itemized-only deductions
  // **Validates: Requirements 12.6, 14.8**
  it('Property 30: Standard deduction info messages for itemized-only deductions', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        fc.array(arbCharitableContribution, { minLength: 0, maxLength: 3 }),
        fc.array(arbForm1098, { minLength: 0, maxLength: 3 }),
        (filingStatus, charitableContributions, form1098s) => {
          // Use no itemized deductions so standard deduction is always chosen
          const result = computeDeductions(
            filingStatus,
            undefined, // no itemized deductions → standard deduction
            100_000,   // agi
            0,         // charitableDeduction
            0,         // mortgageInterestDeduction
            0,         // carLoanInterestDeduction
            charitableContributions,
            form1098s,
          );

          // Standard deduction should be applied
          expect(result.type).toBe('standard');

          const messages = result.standardDeductionInfoMessages;

          // When charitable contributions are present, an info message should be included
          if (charitableContributions.length > 0) {
            expect(messages.some(m => m.toLowerCase().includes('charitable'))).toBe(true);
          }

          // When Form 1098 mortgage interest data is present, an info message should be included
          if (form1098s.length > 0) {
            expect(messages.some(m => m.toLowerCase().includes('mortgage'))).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
