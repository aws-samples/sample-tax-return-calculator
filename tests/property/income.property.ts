import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  arbTaxInput,
  arbInvalidFilingStatus,
  arbInvalidState,
  arbW2,
  arbForm1099,
} from './generators';
import { parseInput, printInput } from '../../src/parser';
import { aggregateGrossIncome } from '../../src/income';

// Feature: tax-return-calculator, Property 2: Income aggregation is sum of parts
// **Validates: Requirements 1.1, 1.2, 1.3, 1.5, 16.6, 16.10**
describe('Income aggregation property tests', () => {
  it('Property 2: totalGross equals sum of all individual breakdown fields', () => {
    fc.assert(
      fc.property(arbTaxInput, (input) => {
        const breakdown = aggregateGrossIncome(input);

        const expectedTotal =
          breakdown.w2Wages +
          breakdown.nec1099 +
          breakdown.int1099 +
          breakdown.div1099 +
          breakdown.misc1099 +
          breakdown.shortTermCapitalGains +
          breakdown.longTermCapitalGains +
          breakdown.netRentalIncome +
          breakdown.netBusinessIncome;

        expect(breakdown.totalGross).toBeCloseTo(expectedTotal, 6);
      }),
      { numRuns: 200 },
    );
  });
});

describe('Validation property tests', () => {
  // Feature: tax-return-calculator, Property 3: Validation rejects missing required fields
  // **Validates: Requirements 1.6, 2.9, 14.10, 15.10, 16.11**
  it('Property 3: Validation rejects missing required fields', () => {
    // Map of array field names to one required sub-field to remove
    const fieldRemovals: Record<string, string> = {
      w2s: 'grossWages',
      form1099s: 'amount',
      form1099Bs: 'proceeds',
      form1098s: 'lenderName',
      carLoanInterest: 'vehicleDescription',
      rentalProperties: 'propertyName',
      charitableContributions: 'organizationName',
    };

    fc.assert(
      fc.property(
        arbTaxInput,
        fc.constantFrom(...Object.keys(fieldRemovals)),
        (input, arrayField) => {
          const arr = input[arrayField as keyof typeof input] as unknown[];
          // Need at least one item to remove a field from
          if (!Array.isArray(arr) || arr.length === 0) return;

          const json = JSON.parse(printInput(input));
          // Remove the required field from the first item
          const fieldToRemove = fieldRemovals[arrayField];
          delete json[arrayField][0][fieldToRemove];

          const result = parseInput(JSON.stringify(json));
          expect(result.ok).toBe(false);
          if (!result.ok) {
            const hasFieldError = result.errors.some(
              (e) => e.field.includes(fieldToRemove) || e.field.includes(arrayField),
            );
            expect(hasFieldError).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: tax-return-calculator, Property 4: Validation rejects negative income amounts
  // **Validates: Requirements 1.7, 1.8, 1.9, 14.9, 15.8, 16.12**
  it('Property 4: Validation rejects negative income amounts', () => {
    const negativeFieldCases = [
      { arrayField: 'w2s', numericField: 'grossWages', arb: arbW2 },
      { arrayField: 'form1099s', numericField: 'amount', arb: arbForm1099 },
    ] as const;

    for (const { arrayField, numericField } of negativeFieldCases) {
      fc.assert(
        fc.property(
          arbTaxInput,
          fc.double({ min: -1_000_000, max: -0.01, noNaN: true, noDefaultInfinity: true }),
          (input, negValue) => {
            const json = JSON.parse(printInput(input));
            // Ensure at least one item exists
            if (!json[arrayField] || json[arrayField].length === 0) {
              json[arrayField] = [JSON.parse(JSON.stringify(
                arrayField === 'w2s'
                  ? { employerName: 'Test', grossWages: 100, federalTaxWithheld: 0, stateTaxWithheld: 0, socialSecurityWages: 100, medicareWages: 100 }
                  : { type: '1099-NEC', payerName: 'Test', amount: 100 }
              ))];
            }
            json[arrayField][0][numericField] = negValue;

            const result = parseInput(JSON.stringify(json));
            expect(result.ok).toBe(false);
            if (!result.ok) {
              const hasNegError = result.errors.some(
                (e) => e.field.includes(numericField) && e.message.includes('negative'),
              );
              expect(hasNegError).toBe(true);
            }
          },
        ),
        { numRuns: 100 },
      );
    }
  });

  // Feature: tax-return-calculator, Property 5: Invalid filing status is rejected
  // **Validates: Requirements 2.2**
  it('Property 5: Invalid filing status is rejected', () => {
    fc.assert(
      fc.property(arbTaxInput, arbInvalidFilingStatus, (input, badStatus) => {
        const json = JSON.parse(printInput(input));
        json.filingStatus = badStatus;

        const result = parseInput(JSON.stringify(json));
        expect(result.ok).toBe(false);
        if (!result.ok) {
          const hasStatusError = result.errors.some((e) => e.field === 'filingStatus');
          expect(hasStatusError).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: tax-return-calculator, Property 16: Invalid state is rejected
  // **Validates: Requirements 4.5**
  it('Property 16: Invalid state is rejected', () => {
    fc.assert(
      fc.property(arbTaxInput, arbInvalidState, (input, badState) => {
        const json = JSON.parse(printInput(input));
        json.state = badState;

        const result = parseInput(JSON.stringify(json));
        expect(result.ok).toBe(false);
        if (!result.ok) {
          const hasStateError = result.errors.some((e) => e.field === 'state');
          expect(hasStateError).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});
