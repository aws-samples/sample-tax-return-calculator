import { describe, it, expect } from 'vitest';
import { computeNetRentalIncome, computeTotalRentalIncome } from '../../src/rental';
import type { RentalPropertyData } from '../../src/types';

function makeProperty(overrides: Partial<RentalPropertyData> = {}): RentalPropertyData {
  return {
    propertyName: 'Test Property',
    grossRentalIncome: 0,
    mortgageInterest: 0,
    propertyTaxes: 0,
    insurance: 0,
    repairs: 0,
    maintenance: 0,
    depreciation: 0,
    propertyManagementFees: 0,
    costBasis: 275000,
    ...overrides,
  };
}

describe('computeNetRentalIncome', () => {
  it('computes positive net income when income exceeds expenses', () => {
    const property = makeProperty({
      grossRentalIncome: 24000,
      mortgageInterest: 6000,
      propertyTaxes: 3000,
      insurance: 1200,
      repairs: 500,
      maintenance: 300,
      depreciation: 10000, // costBasis/27.5 = 275000/27.5 = 10000
      propertyManagementFees: 1000,
    });
    // 24000 - (6000 + 3000 + 1200 + 500 + 300 + 10000 + 1000) = 24000 - 22000 = 2000
    expect(computeNetRentalIncome(property)).toBeCloseTo(2000);
  });

  it('computes negative net income (loss) when expenses exceed income', () => {
    const property = makeProperty({
      grossRentalIncome: 12000,
      mortgageInterest: 8000,
      propertyTaxes: 4000,
      insurance: 1500,
      repairs: 1000,
      maintenance: 500,
      depreciation: 5000,
      propertyManagementFees: 500,
      costBasis: 275000,
    });
    // 12000 - (8000 + 4000 + 1500 + 1000 + 500 + 5000 + 500) = 12000 - 20500 = -8500
    expect(computeNetRentalIncome(property)).toBeCloseTo(-8500);
  });

  it('caps depreciation at costBasis / 27.5', () => {
    const property = makeProperty({
      grossRentalIncome: 20000,
      depreciation: 20000, // way above costBasis/27.5 = 275000/27.5 = 10000
      costBasis: 275000,
    });
    // Capped depreciation = 10000
    // 20000 - 10000 = 10000
    expect(computeNetRentalIncome(property)).toBeCloseTo(10000);
  });
});

describe('computeTotalRentalIncome', () => {
  it('allows full $25,000 loss when AGI <= $100,000', () => {
    const property = makeProperty({
      grossRentalIncome: 10000,
      mortgageInterest: 20000,
      costBasis: 275000,
    });
    // net = 10000 - 20000 = -10000
    const result = computeTotalRentalIncome([property], 80000);
    expect(result.totalNet).toBeCloseTo(-10000);
    expect(result.allowableLoss).toBeCloseTo(10000); // min(10000, 25000)
  });

  it('phases out loss allowance at AGI = $125,000 → $12,500 limit', () => {
    const property = makeProperty({
      grossRentalIncome: 10000,
      mortgageInterest: 40000,
      costBasis: 275000,
    });
    // net = 10000 - 40000 = -30000
    // phaseout: 25000 - (125000 - 100000)/2 = 25000 - 12500 = 12500
    const result = computeTotalRentalIncome([property], 125000);
    expect(result.totalNet).toBeCloseTo(-30000);
    expect(result.allowableLoss).toBeCloseTo(12500);
  });

  it('allows $0 loss when AGI >= $150,000', () => {
    const property = makeProperty({
      grossRentalIncome: 10000,
      mortgageInterest: 40000,
      costBasis: 275000,
    });
    const result = computeTotalRentalIncome([property], 150000);
    expect(result.totalNet).toBeCloseTo(-30000);
    expect(result.allowableLoss).toBe(0);
  });

  it('handles multiple properties with mixed income and loss', () => {
    const profitable = makeProperty({
      propertyName: 'Profitable',
      grossRentalIncome: 30000,
      mortgageInterest: 5000,
      costBasis: 275000,
    });
    const losing = makeProperty({
      propertyName: 'Losing',
      grossRentalIncome: 5000,
      mortgageInterest: 20000,
      costBasis: 275000,
    });
    // profitable net = 30000 - 5000 = 25000
    // losing net = 5000 - 20000 = -15000
    // totalNet = 25000 + (-15000) = 10000 (positive, so no loss allowance needed)
    const result = computeTotalRentalIncome([profitable, losing], 80000);
    expect(result.totalNet).toBeCloseTo(10000);
    expect(result.allowableLoss).toBe(0);
    expect(result.perProperty).toHaveLength(2);
  });

  it('returns zero totals when no properties are provided', () => {
    const result = computeTotalRentalIncome([], 50000);
    expect(result.totalNet).toBe(0);
    expect(result.allowableLoss).toBe(0);
    expect(result.perProperty).toHaveLength(0);
  });
});
