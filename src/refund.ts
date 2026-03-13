import type { W2Data } from './types';

/**
 * Compute whether the taxpayer receives a refund or owes additional tax.
 *
 * If withholding exceeds liability, the difference is a refund (owed = 0).
 * If liability exceeds withholding, the difference is owed (refund = 0).
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6
 */
export function computeRefundOrOwed(
  liability: number,
  withholding: number
): { refund: number; owed: number } {
  if (withholding > liability) {
    return { refund: withholding - liability, owed: 0 };
  }
  return { refund: 0, owed: liability - withholding };
}

/**
 * Sum federal withholding from all W-2s plus estimated federal payments.
 *
 * Requirements: 6.1
 */
export function computeFederalWithholding(
  w2s: W2Data[],
  estimatedFederalPayments: number
): number {
  const w2Total = w2s.reduce((sum, w2) => sum + w2.federalTaxWithheld, 0);
  return w2Total + estimatedFederalPayments;
}

/**
 * Sum state withholding from all W-2s plus estimated state payments.
 *
 * Requirements: 6.2
 */
export function computeStateWithholding(
  w2s: W2Data[],
  estimatedStatePayments: number
): number {
  const w2Total = w2s.reduce((sum, w2) => sum + w2.stateTaxWithheld, 0);
  return w2Total + estimatedStatePayments;
}
