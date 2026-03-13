import type { Form1099BData, FilingStatus, TaxBracket } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute capital gains/losses from 1099-B transactions.
 * Classifies each transaction as short-term or long-term,
 * computes per-transaction gain/loss, and aggregates by holding period.
 */
export function computeCapitalGains(transactions: Form1099BData[]): {
  shortTermGains: number;
  shortTermLosses: number;
  longTermGains: number;
  longTermLosses: number;
  netShortTerm: number;
  netLongTerm: number;
  netCapitalGain: number;
} {
  let shortTermGains = 0;
  let shortTermLosses = 0;
  let longTermGains = 0;
  let longTermLosses = 0;

  for (const tx of transactions) {
    const gainLoss = tx.proceeds - tx.costBasis;

    if (tx.holdingPeriod === 'short-term') {
      if (gainLoss >= 0) {
        shortTermGains += gainLoss;
      } else {
        shortTermLosses += Math.abs(gainLoss);
      }
    } else {
      if (gainLoss >= 0) {
        longTermGains += gainLoss;
      } else {
        longTermLosses += Math.abs(gainLoss);
      }
    }
  }

  const netShortTerm = shortTermGains - shortTermLosses;
  const netLongTerm = longTermGains - longTermLosses;
  const netCapitalGain = netShortTerm + netLongTerm;

  return {
    shortTermGains,
    shortTermLosses,
    longTermGains,
    longTermLosses,
    netShortTerm,
    netLongTerm,
    netCapitalGain,
  };
}


/**
 * Apply capital loss deduction limit.
 * Only applies when netCapitalGain < 0 (net loss).
 * Limit: $3,000 for all statuses except Married Filing Separately ($1,500).
 */
export function applyCapitalLossLimit(
  netCapitalGain: number,
  filingStatus: FilingStatus
): { allowableDeduction: number; carryforward: number } {
  if (netCapitalGain >= 0) {
    return { allowableDeduction: 0, carryforward: 0 };
  }

  const limit =
    filingStatus === 'Married Filing Separately'
      ? federalTaxConfig.capitalLossLimit.MarriedFilingSeparately
      : federalTaxConfig.capitalLossLimit.default;

  const absLoss = Math.abs(netCapitalGain);
  const allowableDeduction = Math.min(absLoss, limit);
  const carryforward = Math.max(0, absLoss - limit);

  return { allowableDeduction, carryforward };
}

/**
 * Compute long-term capital gains tax at preferential rates (0%/15%/20%).
 * The LTCG is "stacked on top" of ordinary income for bracket purposes.
 *
 * ordinaryIncome = taxableIncome - netLongTermGains (the ordinary portion)
 * The LTCG fills brackets starting from where ordinary income ends.
 */
export function computeLongTermCapitalGainsTax(
  netLongTermGains: number,
  taxableIncome: number,
  filingStatus: FilingStatus
): { tax: number; rate: number } {
  if (netLongTermGains <= 0) {
    return { tax: 0, rate: 0 };
  }

  const brackets = federalTaxConfig.longTermCapitalGainsBrackets[filingStatus];

  // Ordinary income is the portion of taxable income that isn't LTCG
  const ordinaryIncome = Math.max(0, taxableIncome - netLongTermGains);

  // LTCG stacks on top of ordinary income
  const ltcgStart = ordinaryIncome;
  const ltcgEnd = ordinaryIncome + netLongTermGains;

  let tax = 0;
  let highestRate = 0;

  for (const bracket of brackets) {
    // Find the overlap between [ltcgStart, ltcgEnd] and [bracket.min, bracket.max]
    const overlapStart = Math.max(ltcgStart, bracket.min);
    const overlapEnd = Math.min(ltcgEnd, bracket.max);

    if (overlapStart < overlapEnd) {
      const taxableInBracket = overlapEnd - overlapStart;
      tax += taxableInBracket * bracket.rate;
      highestRate = bracket.rate;
    }
  }

  return { tax, rate: highestRate };
}
