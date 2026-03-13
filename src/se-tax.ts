import type { FilingStatus } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute self-employment tax for a given net SE income and filing status.
 *
 * Formula:
 *   taxableIncome = netSEIncome * 0.9235
 *   socialSecurity = 12.4% * min(taxableIncome, socialSecurityWageBase)
 *   medicare = 2.9% * taxableIncome
 *   medicareSurtax = 0.9% * max(0, netSEIncome - surtaxThreshold)
 *   seTax = socialSecurity + medicare + medicareSurtax
 *   deductibleHalf = seTax / 2
 */
export function computeSelfEmploymentTax(
  netSEIncome: number,
  filingStatus: FilingStatus
): {
  seTax: number;
  deductibleHalf: number;
  socialSecurity: number;
  medicare: number;
  medicareSurtax: number;
} {
  if (netSEIncome <= 0) {
    return { seTax: 0, deductibleHalf: 0, socialSecurity: 0, medicare: 0, medicareSurtax: 0 };
  }

  const {
    seIncomeMultiplier,
    socialSecurityWageBase,
    medicareSurtaxThresholds,
    medicareSurtaxRate,
  } = federalTaxConfig;

  const taxableIncome = netSEIncome * seIncomeMultiplier;

  // Social Security: 12.4% on taxable income up to the wage base
  const socialSecurity = 0.124 * Math.min(taxableIncome, socialSecurityWageBase);

  // Medicare: 2.9% on all taxable income (no cap)
  const medicare = 0.029 * taxableIncome;

  // Medicare surtax: 0.9% on net SE income above the filing-status threshold
  const surtaxThreshold = medicareSurtaxThresholds[filingStatus];
  const medicareSurtax = medicareSurtaxRate * Math.max(0, netSEIncome - surtaxThreshold);

  const seTax = socialSecurity + medicare + medicareSurtax;
  const deductibleHalf = seTax / 2;

  return { seTax, deductibleHalf, socialSecurity, medicare, medicareSurtax };
}
