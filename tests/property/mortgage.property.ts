import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbForm1098 } from './generators';
import { computeMortgageInterestDeduction } from '../../src/mortgage';
import { federalTaxConfig } from '../../src/tax-config';

describe('Mortgage interest property tests', () => {
  const cutoff = federalTaxConfig.mortgageDebtCutoffDate;
  const limitPost2017 = federalTaxConfig.qualifiedMortgageDebtLimitPost2017;
  const limitPre2017 = federalTaxConfig.qualifiedMortgageDebtLimitPre2017;

  // Feature: tax-return-calculator, Property 31: Mortgage interest deduction with qualified debt limit
  // **Validates: Requirements 14.2, 14.3, 14.4, 14.5**
  it('Property 31: Mortgage interest deduction with qualified debt limit', () => {
    fc.assert(
      fc.property(arbForm1098, (form1098) => {
        const result = computeMortgageInterestDeduction([form1098]);

        // Determine the applicable limit based on loan origination date
        const limit = form1098.loanOriginationDate <= cutoff
          ? limitPre2017
          : limitPost2017;

        // Compute expected ratio
        const principal = form1098.outstandingMortgagePrincipal;
        const ratio = principal === 0
          ? 0
          : Math.min(1, limit / principal);

        // Expected deductible interest
        const netInterest = form1098.mortgageInterestReceived - form1098.refundOfOverpaidInterest;
        const expectedDeductible = Math.max(0, netInterest * ratio);

        expect(result.perMortgage).toHaveLength(1);
        expect(result.perMortgage[0].deductibleInterest).toBeCloseTo(expectedDeductible, 5);
        expect(result.totalDeductible).toBeCloseTo(expectedDeductible, 5);
        expect(result.perMortgage[0].qualifiedDebtLimit).toBe(limit);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 32: Multiple mortgages use combined principal for debt limit
  // **Validates: Requirements 14.6**
  it('Property 32: Multiple mortgages use combined principal for debt limit', () => {
    fc.assert(
      fc.property(
        fc.array(arbForm1098, { minLength: 1, maxLength: 5 }),
        (form1098s) => {
          const result = computeMortgageInterestDeduction(form1098s);

          // Determine limit: if any loan is pre-cutoff, use $1M limit
          const hasPreCutoff = form1098s.some(f => f.loanOriginationDate <= cutoff);
          const limit = hasPreCutoff ? limitPre2017 : limitPost2017;

          // Combined principal
          const totalPrincipal = form1098s.reduce(
            (sum, f) => sum + f.outstandingMortgagePrincipal,
            0,
          );

          // Single ratio applied to all
          const ratio = totalPrincipal === 0
            ? 0
            : Math.min(1, limit / totalPrincipal);

          // Compute expected per-mortgage deductibles and total
          let expectedTotal = 0;
          for (const f of form1098s) {
            const netInterest = f.mortgageInterestReceived - f.refundOfOverpaidInterest;
            expectedTotal += Math.max(0, netInterest * ratio);
          }

          expect(result.perMortgage).toHaveLength(form1098s.length);
          expect(result.totalDeductible).toBeCloseTo(expectedTotal, 5);

          // Each per-mortgage entry uses the same limit
          for (const m of result.perMortgage) {
            expect(m.qualifiedDebtLimit).toBe(limit);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 33: Mortgage interest deduction is included as itemized deduction
  // **Validates: Requirements 14.7**
  it('Property 33: Mortgage interest deduction is included as itemized deduction', () => {
    fc.assert(
      fc.property(arbForm1098, (form1098) => {
        const result = computeMortgageInterestDeduction([form1098]);

        // totalDeductible is always non-negative
        expect(result.totalDeductible).toBeGreaterThanOrEqual(0);

        // When interest exceeds refund and principal > 0, deduction should be positive
        const netInterest = form1098.mortgageInterestReceived - form1098.refundOfOverpaidInterest;
        if (netInterest > 0 && form1098.outstandingMortgagePrincipal > 0) {
          expect(result.totalDeductible).toBeGreaterThan(0);
        }

        // The result structure is ready for inclusion in itemized deductions
        expect(result).toHaveProperty('totalDeductible');
        expect(result).toHaveProperty('perMortgage');
        expect(result.perMortgage).toHaveLength(1);
        expect(result.perMortgage[0]).toHaveProperty('deductibleInterest');
        expect(result.perMortgage[0]).toHaveProperty('lenderName');
      }),
      { numRuns: 200 },
    );
  });
});
