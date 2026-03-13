import type { FilingStatus, BracketLine } from './types';
import { computeProgressiveTax } from './bracket-calculator';
import { federalTaxConfig } from './tax-config';

/**
 * Compute federal tax liability using 2025 progressive brackets.
 *
 * - If taxableIncome <= 0, returns zero liability with empty breakdown.
 * - Otherwise applies the filing-status-specific brackets progressively,
 *   determines the marginal rate from the highest bracket with taxable income,
 *   and returns the liability with a per-bracket breakdown.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7
 */
export function computeFederalTax(
  taxableIncome: number,
  filingStatus: FilingStatus
): { liability: number; bracketBreakdown: BracketLine[]; marginalRate: number } {
  if (taxableIncome <= 0) {
    return { liability: 0, bracketBreakdown: [], marginalRate: 0 };
  }

  const brackets = federalTaxConfig.brackets[filingStatus];
  const { total, breakdown } = computeProgressiveTax(taxableIncome, brackets);

  // Marginal rate is the rate of the highest bracket that has taxable income
  const marginalRate = breakdown.length > 0
    ? breakdown[breakdown.length - 1].rate
    : 0;

  return {
    liability: total,
    bracketBreakdown: breakdown,
    marginalRate,
  };
}
