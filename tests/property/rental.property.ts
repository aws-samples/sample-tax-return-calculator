import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbRentalProperty } from './generators';
import { computeNetRentalIncome, computeTotalRentalIncome } from '../../src/rental';

describe('Rental property tests', () => {
  // Feature: tax-return-calculator, Property 22: Net rental income is gross minus expenses with depreciation cap
  // **Validates: Requirements 10.1, 10.6**
  it('Property 22: Net rental income is gross minus expenses with depreciation cap', () => {
    fc.assert(
      fc.property(arbRentalProperty, (property) => {
        const result = computeNetRentalIncome(property);
        const cappedDepreciation = Math.min(property.depreciation, property.costBasis / 27.5);
        const expected =
          property.grossRentalIncome -
          (property.mortgageInterest +
            property.propertyTaxes +
            property.insurance +
            property.repairs +
            property.maintenance +
            cappedDepreciation +
            property.propertyManagementFees);

        expect(result).toBeCloseTo(expected, 5);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 23: Rental loss passive activity limitation
  // **Validates: Requirements 10.3, 10.4**
  it('Property 23: Rental loss passive activity limitation', () => {
    fc.assert(
      fc.property(
        fc.array(arbRentalProperty, { minLength: 1, maxLength: 5 }),
        fc.double({ min: 0, max: 500_000, noNaN: true, noDefaultInfinity: true }),
        (properties, agi) => {
          const { totalNet, allowableLoss } = computeTotalRentalIncome(properties, agi);

          if (totalNet >= 0) {
            // No loss → no allowable loss
            expect(allowableLoss).toBe(0);
          } else {
            // Loss case: allowableLoss <= max(0, 25000 - max(0, (AGI - 100000) / 2))
            const maxAllowable = Math.max(0, 25000 - Math.max(0, (agi - 100000) / 2));
            expect(allowableLoss).toBeLessThanOrEqual(maxAllowable + 1e-9);
            // Also must not exceed the actual loss
            expect(allowableLoss).toBeLessThanOrEqual(Math.abs(totalNet) + 1e-9);
            // And must be non-negative
            expect(allowableLoss).toBeGreaterThanOrEqual(0);
            // Verify it equals min(|totalNet|, maxAllowable)
            const expectedLoss = Math.min(Math.abs(totalNet), maxAllowable);
            expect(allowableLoss).toBeCloseTo(expectedLoss, 5);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
