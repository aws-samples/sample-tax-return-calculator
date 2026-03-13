import type { CarLoanInterestData, CarLoanDeductionResult } from './types';

/**
 * Compute car loan interest deduction for business-use vehicles.
 * For each vehicle, deductible interest = annualLoanInterestPaid × (businessMilesDriven / totalMilesDriven).
 * Aggregates per-vehicle results into a total deductible amount.
 */
export function computeCarLoanInterestDeduction(
  vehicles: CarLoanInterestData[]
): { perVehicle: CarLoanDeductionResult[]; totalDeductible: number } {
  if (vehicles.length === 0) {
    return { perVehicle: [], totalDeductible: 0 };
  }

  const perVehicle: CarLoanDeductionResult[] = vehicles.map(v => {
    const businessUsePercentage =
      v.totalMilesDriven === 0 ? 0 : v.businessMilesDriven / v.totalMilesDriven;

    const deductibleInterest = v.annualLoanInterestPaid * businessUsePercentage;

    return {
      vehicleDescription: v.vehicleDescription,
      annualInterest: v.annualLoanInterestPaid,
      businessUsePercentage,
      deductibleInterest,
      routedTo: 'itemized' as const,
    };
  });

  const totalDeductible = perVehicle.reduce(
    (sum, v) => sum + v.deductibleInterest,
    0
  );

  return { perVehicle, totalDeductible };
}

/**
 * Route deductible car loan interest to Schedule C or itemized deductions.
 * If the taxpayer has a small business, all deductible interest goes to Schedule C.
 * Otherwise, it goes to itemized deductions.
 */
export function routeCarLoanInterest(
  deductibleInterest: number,
  hasSmallBusiness: boolean
): { scheduleC: number; itemized: number } {
  if (hasSmallBusiness) {
    return { scheduleC: deductibleInterest, itemized: 0 };
  }
  return { scheduleC: 0, itemized: deductibleInterest };
}
