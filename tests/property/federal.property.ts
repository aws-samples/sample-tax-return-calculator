import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbFilingStatus } from './generators';
import { computeFederalTax } from '../../src/federal-tax';
import { federalTaxConfig } from '../../src/tax-config';

const FEDERAL_BRACKET_RATES = [0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];

describe('Federal tax property tests', () => {
  // Feature: tax-return-calculator, Property 10: Progressive bracket tax is monotonically non-decreasing
  // **Validates: Requirements 3.4, 3.5**
  it('Property 10: Progressive bracket tax is monotonically non-decreasing', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (filingStatus, incomeA, incomeB) => {
          const lo = Math.min(incomeA, incomeB);
          const hi = Math.max(incomeA, incomeB);

          const resultLo = computeFederalTax(lo, filingStatus);
          const resultHi = computeFederalTax(hi, filingStatus);

          expect(resultLo.liability).toBeLessThanOrEqual(resultHi.liability);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 11: Zero or negative taxable income yields zero federal tax
  // **Validates: Requirements 3.3**
  it('Property 11: Zero or negative taxable income yields zero federal tax', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        fc.double({ min: -1_000_000, max: 0, noNaN: true, noDefaultInfinity: true }),
        (filingStatus, taxableIncome) => {
          const result = computeFederalTax(taxableIncome, filingStatus);

          expect(result.liability).toBe(0);
          expect(result.bracketBreakdown).toHaveLength(0);
          expect(result.marginalRate).toBe(0);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 12: Bracket breakdown sums to total liability
  // **Validates: Requirements 3.4, 3.5**
  it('Property 12: Bracket breakdown sums to total liability', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        fc.double({ min: 0.01, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (filingStatus, taxableIncome) => {
          const result = computeFederalTax(taxableIncome, filingStatus);

          // Sum of taxForBracket across all BracketLine entries shall equal the total liability
          const sumOfBrackets = result.bracketBreakdown.reduce(
            (sum, line) => sum + line.taxForBracket,
            0,
          );

          expect(sumOfBrackets).toBeCloseTo(result.liability, 5);

          // Each bracket line should have non-negative values
          for (const line of result.bracketBreakdown) {
            expect(line.taxableInBracket).toBeGreaterThanOrEqual(0);
            expect(line.taxForBracket).toBeGreaterThanOrEqual(0);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 13: Effective and marginal rate correctness
  // **Validates: Requirements 3.6, 3.7**
  it('Property 13: Effective and marginal rate correctness', () => {
    fc.assert(
      fc.property(
        arbFilingStatus,
        fc.double({ min: 0.01, max: 2_000_000, noNaN: true, noDefaultInfinity: true }),
        (filingStatus, taxableIncome) => {
          const result = computeFederalTax(taxableIncome, filingStatus);

          // Effective rate (liability / taxableIncome) shall be <= marginal rate
          const effectiveRate = result.liability / taxableIncome;
          expect(effectiveRate).toBeLessThanOrEqual(result.marginalRate + 1e-10);

          // Marginal rate shall be one of the defined bracket rates
          expect(FEDERAL_BRACKET_RATES).toContain(result.marginalRate);

          // Marginal rate should match the rate of the last bracket with taxable income
          if (result.bracketBreakdown.length > 0) {
            const lastBracket = result.bracketBreakdown[result.bracketBreakdown.length - 1];
            expect(result.marginalRate).toBe(lastBracket.rate);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
