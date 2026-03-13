import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbState } from './generators';
import { computeStateTax } from '../../src/state-tax';
import { stateTaxConfigs } from '../../src/state-tax-config';
import { computeProgressiveTax } from '../../src/bracket-calculator';

const NO_INCOME_TAX_STATES = [
  'Alaska', 'Florida', 'Nevada', 'New Hampshire',
  'South Dakota', 'Tennessee', 'Texas', 'Washington', 'Wyoming',
];

const arbNoIncomeTaxState = fc.constantFrom(...NO_INCOME_TAX_STATES);

const arbPositiveIncome = fc.double({ min: 0.01, max: 2_000_000, noNaN: true, noDefaultInfinity: true });
const arbNonNegIncome = fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true });

describe('State tax property tests', () => {
  // Feature: tax-return-calculator, Property 14: State tax for no-income-tax states is zero
  // **Validates: Requirements 4.4**
  it('Property 14: State tax for no-income-tax states is zero', () => {
    fc.assert(
      fc.property(
        arbNonNegIncome,
        arbNoIncomeTaxState,
        (taxableIncome, state) => {
          const result = computeStateTax(taxableIncome, state);
          expect(result.liability).toBe(0);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 15: State tax computation matches config type
  // **Validates: Requirements 4.2, 4.3**
  it('Property 15: State tax computation matches config type', () => {
    fc.assert(
      fc.property(
        arbPositiveIncome,
        arbState,
        (taxableIncome, state) => {
          const config = stateTaxConfigs[state];
          const result = computeStateTax(taxableIncome, state);

          switch (config.type) {
            case 'none':
              expect(result.liability).toBe(0);
              break;

            case 'flat': {
              const expected = taxableIncome * (config.rate ?? 0);
              expect(result.liability).toBeCloseTo(expected, 5);
              break;
            }

            case 'graduated': {
              const { total } = computeProgressiveTax(taxableIncome, config.brackets ?? []);
              expect(result.liability).toBeCloseTo(total, 5);
              expect(result.bracketBreakdown).toBeDefined();
              break;
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
