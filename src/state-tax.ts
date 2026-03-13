import type { BracketLine } from './types';
import { stateTaxConfigs } from './state-tax-config';
import { computeProgressiveTax } from './bracket-calculator';

/**
 * Computes state tax liability for a given taxable income and state.
 *
 * - 'none' states: returns zero liability
 * - 'flat' states: returns taxableIncome * flat rate
 * - 'graduated' states: uses computeProgressiveTax with the state's brackets
 * - Zero or negative taxable income: returns zero liability
 */
export function computeStateTax(
  taxableIncome: number,
  state: string
): { liability: number; bracketBreakdown?: BracketLine[] } {
  if (taxableIncome <= 0) {
    return { liability: 0 };
  }

  const config = stateTaxConfigs[state];
  if (!config) {
    return { liability: 0 };
  }

  switch (config.type) {
    case 'none':
      return { liability: 0 };

    case 'flat':
      return { liability: taxableIncome * (config.rate ?? 0) };

    case 'graduated': {
      const { total, breakdown } = computeProgressiveTax(taxableIncome, config.brackets ?? []);
      return { liability: total, bracketBreakdown: breakdown };
    }
  }
}
