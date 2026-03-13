import type { Form1098Data, MortgageDeductionResult } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute mortgage interest deduction from Form 1098 data.
 * Applies qualified debt limits ($750k post-2017, $1M pre-2017),
 * pro-rates when combined principal exceeds the limit,
 * and subtracts refund of overpaid interest.
 */
export function computeMortgageInterestDeduction(
  form1098s: Form1098Data[]
): { totalDeductible: number; perMortgage: MortgageDeductionResult[] } {
  if (form1098s.length === 0) {
    return { totalDeductible: 0, perMortgage: [] };
  }

  const cutoff = federalTaxConfig.mortgageDebtCutoffDate;

  // Determine the applicable qualified debt limit.
  // When mixing pre/post-2017 loans, use the most favorable (highest) limit.
  // In practice, if any loan is pre-2017, the $1M limit applies to the combined total.
  const hasPreCutoff = form1098s.some(f => f.loanOriginationDate <= cutoff);
  const qualifiedDebtLimit = hasPreCutoff
    ? federalTaxConfig.qualifiedMortgageDebtLimitPre2017
    : federalTaxConfig.qualifiedMortgageDebtLimitPost2017;

  // Sum all outstanding principals
  const totalPrincipal = form1098s.reduce(
    (sum, f) => sum + f.outstandingMortgagePrincipal,
    0
  );

  // Compute the ratio: min(1, limit / totalPrincipal)
  // Guard against division by zero when total principal is 0
  const ratio = totalPrincipal === 0
    ? 0
    : Math.min(1, qualifiedDebtLimit / totalPrincipal);

  const perMortgage: MortgageDeductionResult[] = form1098s.map(f => {
    const netInterest = f.mortgageInterestReceived - f.refundOfOverpaidInterest;
    const deductibleInterest = Math.max(0, netInterest * ratio);

    return {
      lenderName: f.lenderName,
      interestPaid: f.mortgageInterestReceived,
      qualifiedDebtLimit,
      outstandingPrincipal: f.outstandingMortgagePrincipal,
      deductibleInterest,
    };
  });

  const totalDeductible = perMortgage.reduce(
    (sum, m) => sum + m.deductibleInterest,
    0
  );

  return { totalDeductible, perMortgage };
}
