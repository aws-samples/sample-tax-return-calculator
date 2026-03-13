import { describe, it, expect } from 'vitest';
import { computeNetBusinessIncome, applyExcessBusinessLossLimit } from '../../src/business';
import type { SmallBusinessData, BusinessExpenses } from '../../src/types';

function makeExpenses(overrides: Partial<BusinessExpenses> = {}): BusinessExpenses {
  return {
    advertising: 0,
    carAndTruck: 0,
    contractLabor: 0,
    insurance: 0,
    legalAndProfessional: 0,
    officeExpenses: 0,
    rentOrLease: 0,
    supplies: 0,
    taxesAndLicenses: 0,
    travel: 0,
    meals: 0,
    utilities: 0,
    other: 0,
    ...overrides,
  };
}

function makeBusiness(overrides: Partial<SmallBusinessData> = {}): SmallBusinessData {
  return {
    businessName: 'Test Business',
    grossRevenue: 0,
    expenses: makeExpenses(),
    ...overrides,
  };
}

describe('computeNetBusinessIncome', () => {
  it('computes net income with all expense categories', () => {
    const business = makeBusiness({
      grossRevenue: 200000,
      expenses: makeExpenses({
        advertising: 5000,
        carAndTruck: 3000,
        contractLabor: 10000,
        insurance: 2000,
        legalAndProfessional: 1500,
        officeExpenses: 1000,
        rentOrLease: 12000,
        supplies: 800,
        taxesAndLicenses: 500,
        travel: 2000,
        meals: 4000, // 50% = 2000
        utilities: 1800,
        other: 400,
      }),
    });
    // Total expenses = 5000+3000+10000+2000+1500+1000+12000+800+500+2000+2000(meals@50%)+1800+400 = 42000
    // Net = 200000 - 42000 = 158000
    expect(computeNetBusinessIncome(business)).toBeCloseTo(158000);
  });

  it('applies 50% deductibility to meals', () => {
    const business = makeBusiness({
      grossRevenue: 100000,
      expenses: makeExpenses({ meals: 10000 }),
    });
    // Only 5000 of meals deducted → net = 100000 - 5000 = 95000
    expect(computeNetBusinessIncome(business)).toBeCloseTo(95000);
  });

  it('returns grossRevenue when all expenses are zero', () => {
    const business = makeBusiness({ grossRevenue: 75000 });
    expect(computeNetBusinessIncome(business)).toBe(75000);
  });
});

describe('applyExcessBusinessLossLimit', () => {
  it('caps Single filer loss at $305,000 with carryforward', () => {
    const result = applyExcessBusinessLossLimit(400000, 'Single');
    expect(result.deductibleLoss).toBe(305000);
    expect(result.carryforward).toBe(95000);
  });

  it('caps MFJ filer loss at $610,000 with carryforward', () => {
    const result = applyExcessBusinessLossLimit(700000, 'Married Filing Jointly');
    expect(result.deductibleLoss).toBe(610000);
    expect(result.carryforward).toBe(90000);
  });

  it('allows full deduction when loss is below threshold', () => {
    const result = applyExcessBusinessLossLimit(200000, 'Single');
    expect(result.deductibleLoss).toBe(200000);
    expect(result.carryforward).toBe(0);
  });
});
