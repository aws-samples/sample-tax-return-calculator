import type { FilingStatus, ItemizedDeductions, DeductionDetails, CharitableContribution, Form1098Data } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute deductions: compare standard deduction vs. itemized total, pick the greater.
 *
 * Itemized total = SALT (capped at $10k) + medicalExpenses + otherDeductions
 *   + charitableDeduction (pre-computed with AGI caps)
 *   + mortgageInterestDeduction (pre-computed from Form 1098 or manual entry)
 *   + carLoanInterestDeduction (pre-computed, routed to itemized)
 *   + manual mortgageInterest (only when no Form 1098 data overrides it)
 *
 * Generates info messages when standard deduction is chosen but
 * charitable contributions or mortgage/car loan interest data exists.
 */
export function computeDeductions(
  filingStatus: FilingStatus,
  itemizedDeductions: ItemizedDeductions | undefined,
  agi: number,
  charitableDeduction: number,
  mortgageInterestDeduction: number,
  carLoanInterestDeduction: number,
  charitableContributions: CharitableContribution[],
  form1098s: Form1098Data[]
): {
  type: 'standard' | 'itemized';
  amount: number;
  details: DeductionDetails;
  standardDeductionInfoMessages: string[];
} {
  const standardDeductionAmount = federalTaxConfig.standardDeduction[filingStatus];
  const infoMessages: string[] = [];

  // If no itemized deductions provided, use standard deduction
  if (!itemizedDeductions) {
    // Still generate info messages if charitable/mortgage/car loan data exists
    if (charitableContributions.length > 0) {
      infoMessages.push(
        'Charitable contributions are only deductible when itemizing deductions.'
      );
    }
    if (form1098s.length > 0) {
      infoMessages.push(
        'Mortgage interest deduction (Form 1098) is only deductible when itemizing deductions.'
      );
    }
    if (carLoanInterestDeduction > 0) {
      infoMessages.push(
        'Car loan interest deduction is only deductible when itemizing deductions.'
      );
    }

    return {
      type: 'standard',
      amount: standardDeductionAmount,
      details: {
        standardDeductionAmount,
      },
      standardDeductionInfoMessages: infoMessages,
    };
  }

  // Compute itemized total
  const saltCapped = itemizedDeductions.saltTaxes > federalTaxConfig.saltCap;
  const effectiveSalt = Math.min(itemizedDeductions.saltTaxes, federalTaxConfig.saltCap);

  // Manual mortgage interest is used only when no Form 1098 data overrides it
  const effectiveMortgageInterest = form1098s.length > 0
    ? mortgageInterestDeduction
    : itemizedDeductions.mortgageInterest + mortgageInterestDeduction;

  const itemizedTotal =
    effectiveSalt +
    itemizedDeductions.medicalExpenses +
    itemizedDeductions.otherDeductions +
    charitableDeduction +
    effectiveMortgageInterest +
    carLoanInterestDeduction;

  const details: DeductionDetails = {
    standardDeductionAmount,
    itemizedTotal,
    saltCapped,
    mortgageInterestDeduction: effectiveMortgageInterest > 0 ? effectiveMortgageInterest : undefined,
    carLoanInterestDeduction: carLoanInterestDeduction > 0 ? carLoanInterestDeduction : undefined,
  };

  // Pick the greater of standard vs. itemized
  if (itemizedTotal > standardDeductionAmount) {
    return {
      type: 'itemized',
      amount: itemizedTotal,
      details,
      standardDeductionInfoMessages: [],
    };
  }

  // Standard deduction wins — generate info messages for data that won't be used
  if (charitableContributions.length > 0) {
    infoMessages.push(
      'Charitable contributions are only deductible when itemizing deductions.'
    );
  }
  if (form1098s.length > 0 || itemizedDeductions.mortgageInterest > 0) {
    infoMessages.push(
      'Mortgage interest deduction (Form 1098) is only deductible when itemizing deductions.'
    );
  }
  if (carLoanInterestDeduction > 0) {
    infoMessages.push(
      'Car loan interest deduction is only deductible when itemizing deductions.'
    );
  }

  return {
    type: 'standard',
    amount: standardDeductionAmount,
    details,
    standardDeductionInfoMessages: infoMessages,
  };
}
