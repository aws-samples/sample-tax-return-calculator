import { TaxCredit } from './types';

/**
 * Apply tax credits to federal liability.
 * Non-refundable credits are applied first (liability floored at zero),
 * then refundable credits (excess recorded as additional refund).
 */
export function applyCredits(
  federalLiability: number,
  credits: TaxCredit[]
): { adjustedLiability: number; refundableCreditsExcess: number } {
  // Step 1: Apply non-refundable credits — floor liability at zero
  let liability = federalLiability;
  for (const credit of credits) {
    if (!credit.refundable) {
      liability = Math.max(0, liability - credit.amount);
    }
  }

  // Step 2: Apply refundable credits — excess becomes additional refund
  for (const credit of credits) {
    if (credit.refundable) {
      liability -= credit.amount;
    }
  }

  return {
    adjustedLiability: Math.max(0, liability),
    refundableCreditsExcess: Math.max(0, -liability),
  };
}
