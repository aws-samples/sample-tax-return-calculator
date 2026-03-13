import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbFilingStatus } from './generators';
import { computeSelfEmploymentTax } from '../../src/se-tax';
import { federalTaxConfig } from '../../src/tax-config';

describe('Self-employment tax property tests', () => {
  // Feature: tax-return-calculator, Property 21: Self-employment tax computation
  // **Validates: Requirements 9.1, 9.2, 9.4**
  it('Property 21: Self-employment tax computation', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        arbFilingStatus,
        (netSEIncome, filingStatus) => {
          const result = computeSelfEmploymentTax(netSEIncome, filingStatus);

          if (netSEIncome <= 0) {
            expect(result.seTax).toBe(0);
            expect(result.deductibleHalf).toBe(0);
            expect(result.socialSecurity).toBe(0);
            expect(result.medicare).toBe(0);
            expect(result.medicareSurtax).toBe(0);
            return;
          }

          const { socialSecurityWageBase, seIncomeMultiplier, medicareSurtaxThresholds, medicareSurtaxRate } =
            federalTaxConfig;

          const taxableIncome = netSEIncome * seIncomeMultiplier;
          const surtaxThreshold = medicareSurtaxThresholds[filingStatus];

          // Social Security: 12.4% on taxable income up to wage base
          const expectedSS = 0.124 * Math.min(taxableIncome, socialSecurityWageBase);
          expect(result.socialSecurity).toBeCloseTo(expectedSS, 5);

          // Medicare: 2.9% on all taxable income
          const expectedMedicare = 0.029 * taxableIncome;
          expect(result.medicare).toBeCloseTo(expectedMedicare, 5);

          // Medicare surtax: 0.9% on net SE income above threshold
          const expectedSurtax = medicareSurtaxRate * Math.max(0, netSEIncome - surtaxThreshold);
          expect(result.medicareSurtax).toBeCloseTo(expectedSurtax, 5);

          // Total SE tax
          const expectedSeTax = expectedSS + expectedMedicare + expectedSurtax;
          expect(result.seTax).toBeCloseTo(expectedSeTax, 5);

          // Deductible half
          expect(result.deductibleHalf).toBeCloseTo(expectedSeTax / 2, 5);
        },
      ),
      { numRuns: 200 },
    );
  });
});
