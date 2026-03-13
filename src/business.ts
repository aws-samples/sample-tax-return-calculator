import type { SmallBusinessData, HomeOfficeData, FilingStatus } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute net business income (Schedule C).
 * All expenses are summed, with meals counted at 50% deductibility.
 */
export function computeNetBusinessIncome(business: SmallBusinessData): number {
  const { expenses } = business;

  const totalExpenses =
    expenses.advertising +
    expenses.carAndTruck +
    expenses.contractLabor +
    expenses.insurance +
    expenses.legalAndProfessional +
    expenses.officeExpenses +
    expenses.rentOrLease +
    expenses.supplies +
    expenses.taxesAndLicenses +
    expenses.travel +
    expenses.meals * 0.5 +
    expenses.utilities +
    expenses.other;

  return business.grossRevenue - totalExpenses;
}

/**
 * Apply excess business loss limitation.
 * Loss is a positive number representing the magnitude of the business loss.
 * Threshold: $305,000 for Single / $610,000 for Married Filing Jointly or Qualifying Surviving Spouse.
 */
export function applyExcessBusinessLossLimit(
  loss: number,
  filingStatus: FilingStatus
): { deductibleLoss: number; carryforward: number } {
  const { excessBusinessLossLimit } = federalTaxConfig;

  const threshold =
    filingStatus === 'Married Filing Jointly' || filingStatus === 'Qualifying Surviving Spouse'
      ? excessBusinessLossLimit.Joint
      : excessBusinessLossLimit.Single;

  const deductibleLoss = Math.min(loss, threshold);
  const carryforward = Math.max(0, loss - threshold);

  return { deductibleLoss, carryforward };
}


/**
 * Apply home office deduction using either simplified or regular method.
 *
 * Simplified: $5/sqft, max 300 sqft ($1,500 max).
 * Regular: sum(actualExpenses) × (dedicatedOfficeSquareFootage / totalHomeSquareFootage).
 *
 * The deduction is capped at netBusinessIncome — it cannot create or increase a business loss.
 */
export function applyHomeOfficeDeduction(
  homeOffice: HomeOfficeData,
  netBusinessIncome: number
): { deduction: number; adjustedNetBusinessIncome: number } {
  const { homeOfficeSimplifiedRate, homeOfficeMaxSquareFeet } = federalTaxConfig;

  let deduction: number;

  if (homeOffice.method === 'simplified') {
    const cappedSqFt = Math.min(homeOffice.dedicatedOfficeSquareFootage, homeOfficeMaxSquareFeet);
    deduction = cappedSqFt * homeOfficeSimplifiedRate;
  } else {
    // Regular method
    const businessUsePercent =
      homeOffice.dedicatedOfficeSquareFootage / homeOffice.totalHomeSquareFootage;

    const expenses = homeOffice.actualExpenses!;
    const totalExpenses =
      expenses.mortgageInterestOrRent +
      expenses.insurance +
      expenses.utilities +
      expenses.repairs +
      expenses.depreciation;

    deduction = totalExpenses * businessUsePercent;
  }

  // Cap deduction at net business income (cannot create or increase a loss)
  deduction = Math.min(deduction, Math.max(0, netBusinessIncome));

  const adjustedNetBusinessIncome = netBusinessIncome - deduction;

  return { deduction, adjustedNetBusinessIncome };
}
