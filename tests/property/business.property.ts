import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbSmallBusiness, arbFilingStatus } from './generators';
import { computeNetBusinessIncome, applyExcessBusinessLossLimit } from '../../src/business';

describe('Business income property tests', () => {
  // Feature: tax-return-calculator, Property 24: Net business income with meal adjustment
  // **Validates: Requirements 11.1, 11.6**
  it('Property 24: Net business income with meal adjustment', () => {
    fc.assert(
      fc.property(arbSmallBusiness, (business) => {
        const result = computeNetBusinessIncome(business);
        const { expenses } = business;
        const expected =
          business.grossRevenue -
          (expenses.advertising +
            expenses.carAndTruck +
            expenses.contractLabor +
            expenses.insurance +
            expenses.legalAndProfessional +
            expenses.officeExpenses +
            expenses.rentOrLease +
            expenses.supplies +
            expenses.taxesAndLicenses +
            expenses.travel +
            expenses.meals * 0.5 +
            expenses.utilities +
            expenses.other);

        expect(result).toBeCloseTo(expected, 5);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 25: Excess business loss limitation
  // **Validates: Requirements 11.4, 11.5**
  it('Property 25: Excess business loss limitation', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        arbFilingStatus,
        (loss, filingStatus) => {
          const { deductibleLoss, carryforward } = applyExcessBusinessLossLimit(loss, filingStatus);

          const threshold =
            filingStatus === 'Married Filing Jointly' || filingStatus === 'Qualifying Surviving Spouse'
              ? 610_000
              : 305_000;

          // deductibleLoss = min(loss, threshold)
          expect(deductibleLoss).toBeCloseTo(Math.min(loss, threshold), 5);

          // carryforward = max(0, loss - threshold)
          expect(carryforward).toBeCloseTo(Math.max(0, loss - threshold), 5);

          // deductibleLoss + carryforward = loss
          expect(deductibleLoss + carryforward).toBeCloseTo(loss, 5);
        },
      ),
      { numRuns: 200 },
    );
  });
});
