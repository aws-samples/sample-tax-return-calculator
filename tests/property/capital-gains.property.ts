import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbForm1099B, arbFilingStatus } from './generators';
import {
  computeCapitalGains,
  applyCapitalLossLimit,
  computeLongTermCapitalGainsTax,
} from '../../src/capital-gains';
import { federalTaxConfig } from '../../src/tax-config';

describe('Capital gains property tests', () => {
  // Feature: tax-return-calculator, Property 38: Capital gain/loss per transaction
  // **Validates: Requirements 16.2**
  it('Property 38: Capital gain/loss per transaction', () => {
    fc.assert(
      fc.property(arbForm1099B, (tx) => {
        const result = computeCapitalGains([tx]);
        const expectedGainLoss = tx.proceeds - tx.costBasis;

        if (tx.holdingPeriod === 'short-term') {
          expect(result.netShortTerm).toBeCloseTo(expectedGainLoss, 5);
          expect(result.netLongTerm).toBe(0);
        } else {
          expect(result.netLongTerm).toBeCloseTo(expectedGainLoss, 5);
          expect(result.netShortTerm).toBe(0);
        }

        expect(result.netCapitalGain).toBeCloseTo(expectedGainLoss, 5);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 39: Capital gains aggregation by holding period
  // **Validates: Requirements 16.1, 16.3, 16.4, 16.5**
  it('Property 39: Capital gains aggregation by holding period', () => {
    fc.assert(
      fc.property(
        fc.array(arbForm1099B, { minLength: 0, maxLength: 10 }),
        (transactions) => {
          const result = computeCapitalGains(transactions);

          // Compute expected values from raw transactions
          let expectedNetShortTerm = 0;
          let expectedNetLongTerm = 0;

          for (const tx of transactions) {
            const gainLoss = tx.proceeds - tx.costBasis;
            if (tx.holdingPeriod === 'short-term') {
              expectedNetShortTerm += gainLoss;
            } else {
              expectedNetLongTerm += gainLoss;
            }
          }

          expect(result.netShortTerm).toBeCloseTo(expectedNetShortTerm, 5);
          expect(result.netLongTerm).toBeCloseTo(expectedNetLongTerm, 5);
          expect(result.netCapitalGain).toBeCloseTo(
            result.netShortTerm + result.netLongTerm,
            5,
          );
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 40: Long-term capital gains preferential tax rates
  // **Validates: Requirements 16.7**
  it('Property 40: Long-term capital gains preferential tax rates', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        arbFilingStatus,
        (netLongTermGains, taxableIncome, filingStatus) => {
          const { tax, rate } = computeLongTermCapitalGainsTax(
            netLongTermGains,
            taxableIncome,
            filingStatus,
          );

          // Tax is always non-negative
          expect(tax).toBeGreaterThanOrEqual(0);

          if (netLongTermGains <= 0) {
            expect(tax).toBe(0);
          } else {
            // Rate must be one of the preferential rates
            expect([0, 0.15, 0.20]).toContain(rate);

            // Tax must not exceed 20% of the gains (max rate)
            expect(tax).toBeLessThanOrEqual(netLongTermGains * 0.20 + 1e-6);

            // Verify tax by recomputing using bracket stacking
            const brackets = federalTaxConfig.longTermCapitalGainsBrackets[filingStatus];
            const ordinaryIncome = Math.max(0, taxableIncome - netLongTermGains);
            const ltcgStart = ordinaryIncome;
            const ltcgEnd = ordinaryIncome + netLongTermGains;

            let expectedTax = 0;
            for (const bracket of brackets) {
              const overlapStart = Math.max(ltcgStart, bracket.min);
              const overlapEnd = Math.min(ltcgEnd, bracket.max);
              if (overlapStart < overlapEnd) {
                expectedTax += (overlapEnd - overlapStart) * bracket.rate;
              }
            }

            expect(tax).toBeCloseTo(expectedTax, 5);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: tax-return-calculator, Property 41: Capital loss deduction limit and carryforward
  // **Validates: Requirements 16.8, 16.9**
  it('Property 41: Capital loss deduction limit and carryforward', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1_000_000, max: 1_000_000, noNaN: true, noDefaultInfinity: true }),
        arbFilingStatus,
        (netCapitalGain, filingStatus) => {
          const { allowableDeduction, carryforward } = applyCapitalLossLimit(
            netCapitalGain,
            filingStatus,
          );

          if (netCapitalGain >= 0) {
            // No loss → no deduction, no carryforward
            expect(allowableDeduction).toBe(0);
            expect(carryforward).toBe(0);
          } else {
            const limit =
              filingStatus === 'Married Filing Separately' ? 1500 : 3000;
            const absLoss = Math.abs(netCapitalGain);

            // Allowable deduction capped at limit
            expect(allowableDeduction).toBeLessThanOrEqual(limit);
            expect(allowableDeduction).toBeGreaterThanOrEqual(0);
            expect(allowableDeduction).toBeCloseTo(Math.min(absLoss, limit), 5);

            // Carryforward is the excess
            expect(carryforward).toBeGreaterThanOrEqual(0);
            expect(carryforward).toBeCloseTo(Math.max(0, absLoss - limit), 5);

            // Conservation: allowableDeduction + carryforward = |netCapitalGain|
            expect(allowableDeduction + carryforward).toBeCloseTo(absLoss, 5);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
