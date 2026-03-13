import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { arbTaxInput } from './generators';
import { parseInput, printInput } from '../../src/parser';

describe('Round-trip property tests', () => {
  // Feature: tax-return-calculator, Property 1: JSON round-trip
  // **Validates: Requirements 8.2, 8.4, 8.5**
  it('Property 1: JSON round-trip — serialize then parse produces equivalent TaxInput', () => {
    fc.assert(
      fc.property(arbTaxInput, (input) => {
        const json = printInput(input);
        const result = parseInput(json);
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.value).toEqual(input);
        }
      }),
      { numRuns: 100 },
    );
  });
});
