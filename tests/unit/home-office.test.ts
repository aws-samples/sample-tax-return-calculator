import { describe, it, expect } from 'vitest';
import { applyHomeOfficeDeduction } from '../../src/business';
import type { HomeOfficeData } from '../../src/types';

describe('applyHomeOfficeDeduction', () => {
  it('simplified method: 200 sqft → $1,000 deduction', () => {
    const homeOffice: HomeOfficeData = {
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 200,
      method: 'simplified',
    };
    const result = applyHomeOfficeDeduction(homeOffice, 50000);
    expect(result.deduction).toBe(1000); // 200 * $5
    expect(result.adjustedNetBusinessIncome).toBe(49000);
  });

  it('simplified method: 400 sqft capped at 300 sqft → $1,500', () => {
    const homeOffice: HomeOfficeData = {
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 400,
      method: 'simplified',
    };
    const result = applyHomeOfficeDeduction(homeOffice, 50000);
    expect(result.deduction).toBe(1500); // min(400, 300) * $5
    expect(result.adjustedNetBusinessIncome).toBe(48500);
  });

  it('regular method: 200/2000 sqft = 10% of expenses', () => {
    const homeOffice: HomeOfficeData = {
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 200,
      method: 'regular',
      actualExpenses: {
        mortgageInterestOrRent: 12000,
        insurance: 1200,
        utilities: 3000,
        repairs: 2000,
        depreciation: 1800,
      },
    };
    // Total expenses = 12000 + 1200 + 3000 + 2000 + 1800 = 20000
    // 10% of 20000 = 2000
    const result = applyHomeOfficeDeduction(homeOffice, 50000);
    expect(result.deduction).toBeCloseTo(2000);
    expect(result.adjustedNetBusinessIncome).toBeCloseTo(48000);
  });

  it('caps deduction at net business income', () => {
    const homeOffice: HomeOfficeData = {
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 200,
      method: 'simplified',
    };
    // Deduction would be 200 * $5 = $1,000 but net income is only $500
    const result = applyHomeOfficeDeduction(homeOffice, 500);
    expect(result.deduction).toBe(500);
    expect(result.adjustedNetBusinessIncome).toBe(0);
  });

  it('deduction is $0 when net business income is negative', () => {
    const homeOffice: HomeOfficeData = {
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 200,
      method: 'simplified',
    };
    const result = applyHomeOfficeDeduction(homeOffice, -5000);
    expect(result.deduction).toBe(0);
    expect(result.adjustedNetBusinessIncome).toBe(-5000);
  });

  it('deduction is $0 when dedicated square footage is zero', () => {
    const homeOffice: HomeOfficeData = {
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 0,
      method: 'simplified',
    };
    const result = applyHomeOfficeDeduction(homeOffice, 50000);
    expect(result.deduction).toBe(0);
    expect(result.adjustedNetBusinessIncome).toBe(50000);
  });
});
