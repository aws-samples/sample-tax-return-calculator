import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbCarLoanInterest } from './generators';
import { computeCarLoanInterestDeduction, routeCarLoanInterest } from '../../src/car-loan';
import { parseInput } from '../../src/parser';

describe('Car loan interest property tests', () => {
  // Feature: tax-return-calculator, Property 34: Car loan interest deduction computation
  // **Validates: Requirements 15.2, 15.3**
  it('Property 34: Car loan interest deduction computation', () => {
    fc.assert(
      fc.property(arbCarLoanInterest, (vehicle) => {
        const result = computeCarLoanInterestDeduction([vehicle]);

        const businessUsePercentage =
          vehicle.totalMilesDriven === 0
            ? 0
            : vehicle.businessMilesDriven / vehicle.totalMilesDriven;

        const expectedDeductible = vehicle.annualLoanInterestPaid * businessUsePercentage;

        expect(result.perVehicle).toHaveLength(1);
        expect(result.perVehicle[0].deductibleInterest).toBeCloseTo(expectedDeductible, 5);
        expect(result.perVehicle[0].businessUsePercentage).toBeCloseTo(businessUsePercentage, 5);
        expect(result.totalDeductible).toBeCloseTo(expectedDeductible, 5);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 35: Multiple vehicle car loan interest aggregation
  // **Validates: Requirements 15.5**
  it('Property 35: Multiple vehicle car loan interest aggregation', () => {
    fc.assert(
      fc.property(
        fc.array(arbCarLoanInterest, { minLength: 1, maxLength: 5 }),
        (vehicles) => {
          const result = computeCarLoanInterestDeduction(vehicles);

          // Compute expected total by summing individual deductible amounts
          let expectedTotal = 0;
          for (const v of vehicles) {
            const pct = v.totalMilesDriven === 0 ? 0 : v.businessMilesDriven / v.totalMilesDriven;
            expectedTotal += v.annualLoanInterestPaid * pct;
          }

          expect(result.perVehicle).toHaveLength(vehicles.length);
          expect(result.totalDeductible).toBeCloseTo(expectedTotal, 5);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 36: Car loan interest routing based on business data
  // **Validates: Requirements 15.6, 15.7**
  it('Property 36: Car loan interest routing based on business data', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100_000, noNaN: true, noDefaultInfinity: true }),
        fc.boolean(),
        (deductibleInterest, hasSmallBusiness) => {
          const result = routeCarLoanInterest(deductibleInterest, hasSmallBusiness);

          if (hasSmallBusiness) {
            expect(result.scheduleC).toBeCloseTo(deductibleInterest, 5);
            expect(result.itemized).toBe(0);
          } else {
            expect(result.scheduleC).toBe(0);
            expect(result.itemized).toBeCloseTo(deductibleInterest, 5);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 37: Business miles cannot exceed total miles
  // **Validates: Requirements 15.9**
  it('Property 37: Business miles cannot exceed total miles', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0.01, max: 100_000, noNaN: true, noDefaultInfinity: true }),
        (totalMiles, excess) => {
          // businessMiles > totalMiles
          const businessMiles = totalMiles + excess;

          const input = {
            filingStatus: 'Single',
            state: 'California',
            carLoanInterest: [
              {
                vehicleDescription: 'Test Car',
                annualLoanInterestPaid: 1000,
                totalMilesDriven: totalMiles,
                businessMilesDriven: businessMiles,
              },
            ],
          };

          const result = parseInput(JSON.stringify(input));

          expect(result.ok).toBe(false);
          if (!result.ok) {
            const hasBusinessMilesError = result.errors.some(
              (e) =>
                e.field.includes('businessMilesDriven') &&
                e.message.includes('exceed'),
            );
            expect(hasBusinessMilesError).toBe(true);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
