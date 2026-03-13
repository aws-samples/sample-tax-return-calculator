import type { RentalPropertyData, RentalResult } from './types';
import { federalTaxConfig } from './tax-config';

/**
 * Compute net rental income for a single property.
 * Depreciation is capped at costBasis / 27.5 (straight-line residential).
 */
export function computeNetRentalIncome(property: RentalPropertyData): number {
  const cappedDepreciation = Math.min(property.depreciation, property.costBasis / 27.5);

  return (
    property.grossRentalIncome -
    (property.mortgageInterest +
      property.propertyTaxes +
      property.insurance +
      property.repairs +
      property.maintenance +
      cappedDepreciation +
      property.propertyManagementFees)
  );
}

/**
 * Compute total rental income across all properties with passive activity loss rules.
 *
 * Passive activity loss rules:
 * - AGI <= $100,000: allowable loss = min(|totalNet|, $25,000)
 * - AGI > $100,000 and < $150,000: phaseout — allowable = min(|totalNet|, max(0, 25000 - (AGI - 100000) / 2))
 * - AGI >= $150,000: allowable loss = 0
 */
export function computeTotalRentalIncome(
  properties: RentalPropertyData[],
  agi: number
): { perProperty: RentalResult[]; totalNet: number; allowableLoss: number } {
  const { rentalLossLimit, rentalLossPhaseoutStart, rentalLossPhaseoutEnd } = federalTaxConfig;

  const perProperty: RentalResult[] = properties.map((property) => {
    const cappedDepreciation = Math.min(property.depreciation, property.costBasis / 27.5);
    const totalExpenses =
      property.mortgageInterest +
      property.propertyTaxes +
      property.insurance +
      property.repairs +
      property.maintenance +
      property.propertyManagementFees;
    const netIncome = property.grossRentalIncome - totalExpenses - cappedDepreciation;

    return {
      propertyName: property.propertyName,
      grossIncome: property.grossRentalIncome,
      totalExpenses,
      depreciation: cappedDepreciation,
      netIncome,
    };
  });

  const totalNet = perProperty.reduce((sum, p) => sum + p.netIncome, 0);

  let allowableLoss = 0;
  if (totalNet < 0) {
    const absLoss = Math.abs(totalNet);
    if (agi <= rentalLossPhaseoutStart) {
      allowableLoss = Math.min(absLoss, rentalLossLimit);
    } else if (agi < rentalLossPhaseoutEnd) {
      const phaseoutReduction = (agi - rentalLossPhaseoutStart) / 2;
      const reducedLimit = Math.max(0, rentalLossLimit - phaseoutReduction);
      allowableLoss = Math.min(absLoss, reducedLimit);
    }
    // agi >= rentalLossPhaseoutEnd → allowableLoss stays 0
  }

  return { perProperty, totalNet, allowableLoss };
}
