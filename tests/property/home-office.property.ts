import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbHomeOffice } from './generators';
import { applyHomeOfficeDeduction } from '../../src/business';
import { parseInput } from '../../src/parser';

describe('Home office property tests', () => {
  // Feature: tax-return-calculator, Property 26: Home office deduction — simplified method
  // **Validates: Requirements 13.2**
  it('Property 26: Home office deduction — simplified method', () => {
    fc.assert(
      fc.property(
        arbHomeOffice,
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (homeOffice, netBusinessIncome) => {
          const simplified = { ...homeOffice, method: 'simplified' as const };
          const { deduction } = applyHomeOfficeDeduction(simplified, netBusinessIncome);

          const rawDeduction = Math.min(simplified.dedicatedOfficeSquareFootage, 300) * 5;
          const expected = Math.min(rawDeduction, Math.max(0, netBusinessIncome));

          expect(deduction).toBeCloseTo(expected, 5);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 27: Home office deduction — regular method
  // **Validates: Requirements 13.3, 13.4**
  it('Property 27: Home office deduction — regular method', () => {
    fc.assert(
      fc.property(
        arbHomeOffice,
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (homeOffice, netBusinessIncome) => {
          const regular = { ...homeOffice, method: 'regular' as const };
          const expenses = regular.actualExpenses!;
          const { deduction } = applyHomeOfficeDeduction(regular, netBusinessIncome);

          const totalExpenses =
            expenses.mortgageInterestOrRent +
            expenses.insurance +
            expenses.utilities +
            expenses.repairs +
            expenses.depreciation;

          const businessUsePercent =
            regular.dedicatedOfficeSquareFootage / regular.totalHomeSquareFootage;

          const rawDeduction = totalExpenses * businessUsePercent;
          const expected = Math.min(rawDeduction, Math.max(0, netBusinessIncome));

          expect(deduction).toBeCloseTo(expected, 5);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 28: Home office deduction capped at net business income
  // **Validates: Requirements 13.6, 13.7**
  it('Property 28: Home office deduction capped at net business income', () => {
    fc.assert(
      fc.property(
        arbHomeOffice,
        fc.double({ min: -500_000, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (homeOffice, netBusinessIncome) => {
          const { deduction, adjustedNetBusinessIncome } = applyHomeOfficeDeduction(
            homeOffice,
            netBusinessIncome,
          );

          // Deduction shall not exceed max(0, netBusinessIncome)
          expect(deduction).toBeLessThanOrEqual(Math.max(0, netBusinessIncome) + 1e-9);
          expect(deduction).toBeGreaterThanOrEqual(0);

          // adjustedNetBusinessIncome = netBusinessIncome - deduction
          expect(adjustedNetBusinessIncome).toBeCloseTo(netBusinessIncome - deduction, 5);

          // When netBusinessIncome >= 0, adjusted should be >= 0
          if (netBusinessIncome >= 0) {
            expect(adjustedNetBusinessIncome).toBeGreaterThanOrEqual(-1e-9);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 29: Office square footage validation
  // **Validates: Requirements 13.5**
  it('Property 29: Office square footage validation', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 10_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 1, max: 10_000, noNaN: true, noDefaultInfinity: true }),
        (totalHome, extraSqFt) => {
          // Ensure dedicatedOffice > totalHome
          const dedicatedOffice = totalHome + extraSqFt;

          const invalidInput = {
            filingStatus: 'Single',
            state: 'California',
            w2s: [],
            form1099s: [],
            form1099Bs: [],
            form1098s: [],
            carLoanInterest: [],
            rentalProperties: [],
            charitableContributions: [],
            credits: [],
            estimatedFederalPayments: 0,
            estimatedStatePayments: 0,
            homeOffice: {
              totalHomeSquareFootage: totalHome,
              dedicatedOfficeSquareFootage: dedicatedOffice,
              method: 'simplified',
            },
          };

          const result = parseInput(JSON.stringify(invalidInput));

          expect(result.ok).toBe(false);
          if (!result.ok) {
            const hasOfficeError = result.errors.some(
              (e) =>
                e.field.includes('dedicatedOfficeSquareFootage') ||
                e.message.includes('totalHomeSquareFootage'),
            );
            expect(hasOfficeError).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
