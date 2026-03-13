import type { CharitableContribution } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute charitable contribution deduction with AGI-based caps.
 * Cash donations are capped at 60% of AGI; property/securities at 30% of AGI.
 * Non-cash contributions over $500 are flagged for Form 8283.
 */
export function computeCharitableDeduction(
  contributions: CharitableContribution[],
  agi: number
): {
  deductibleCash: number;
  deductibleProperty: number;
  totalDeductible: number;
  form8283Required: CharitableContribution[];
} {
  if (contributions.length === 0) {
    return {
      deductibleCash: 0,
      deductibleProperty: 0,
      totalDeductible: 0,
      form8283Required: [],
    };
  }

  const totalCash = contributions
    .filter(c => c.donationType === 'cash')
    .reduce((sum, c) => sum + c.amount, 0);

  const totalProperty = contributions
    .filter(c => c.donationType === 'property' || c.donationType === 'securities')
    .reduce((sum, c) => sum + c.amount, 0);

  const deductibleCash = Math.min(totalCash, agi * federalTaxConfig.charitableCashCapRate);
  const deductibleProperty = Math.min(totalProperty, agi * federalTaxConfig.charitablePropertyCapRate);
  const totalDeductible = deductibleCash + deductibleProperty;

  const form8283Required = contributions.filter(
    c =>
      (c.donationType === 'property' || c.donationType === 'securities') &&
      c.amount > federalTaxConfig.form8283Threshold
  );

  return {
    deductibleCash,
    deductibleProperty,
    totalDeductible,
    form8283Required,
  };
}
