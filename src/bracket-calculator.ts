import type { TaxBracket, BracketLine } from './types';

/**
 * Computes progressive (graduated) tax for a given taxable income and set of brackets.
 * Generic utility reusable for both federal and state graduated taxes.
 *
 * For each bracket, the taxable amount in that bracket is:
 *   max(0, min(taxableIncome, bracket.max) - bracket.min)
 * multiplied by the bracket rate.
 *
 * Returns the total tax and a per-bracket breakdown.
 */
export function computeProgressiveTax(
  taxableIncome: number,
  brackets: TaxBracket[]
): { total: number; breakdown: BracketLine[] } {
  if (taxableIncome <= 0 || brackets.length === 0) {
    return { total: 0, breakdown: [] };
  }

  let total = 0;
  const breakdown: BracketLine[] = [];

  for (const bracket of brackets) {
    const taxableInBracket = Math.max(0, Math.min(taxableIncome, bracket.max) - bracket.min);
    if (taxableInBracket <= 0) continue;

    const taxForBracket = taxableInBracket * bracket.rate;
    total += taxForBracket;

    breakdown.push({
      bracketMin: bracket.min,
      bracketMax: bracket.max,
      rate: bracket.rate,
      taxableInBracket,
      taxForBracket,
    });
  }

  return { total, breakdown };
}
