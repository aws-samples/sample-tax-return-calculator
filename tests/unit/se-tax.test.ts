import { describe, it, expect } from 'vitest';
import { computeSelfEmploymentTax } from '../../src/se-tax';

describe('computeSelfEmploymentTax', () => {
  it('returns all zeros for zero income', () => {
    const result = computeSelfEmploymentTax(0, 'Single');
    expect(result).toEqual({
      seTax: 0,
      deductibleHalf: 0,
      socialSecurity: 0,
      medicare: 0,
      medicareSurtax: 0,
    });
  });

  it('returns all zeros for negative income', () => {
    const result = computeSelfEmploymentTax(-5000, 'Single');
    expect(result).toEqual({
      seTax: 0,
      deductibleHalf: 0,
      socialSecurity: 0,
      medicare: 0,
      medicareSurtax: 0,
    });
  });

  it('computes SE tax for $100k Single — no surtax', () => {
    const result = computeSelfEmploymentTax(100000, 'Single');
    const taxable = 100000 * 0.9235; // 92350
    const ss = 0.124 * taxable;       // 11451.40
    const med = 0.029 * taxable;      // 2678.15
    const seTax = ss + med;
    expect(result.socialSecurity).toBeCloseTo(ss, 2);
    expect(result.medicare).toBeCloseTo(med, 2);
    expect(result.medicareSurtax).toBe(0);
    expect(result.seTax).toBeCloseTo(seTax, 2);
    expect(result.deductibleHalf).toBeCloseTo(seTax / 2, 2);
  });

  it('computes SE tax for $300k Single — surtax kicks in', () => {
    const result = computeSelfEmploymentTax(300000, 'Single');
    const taxable = 300000 * 0.9235;
    const ss = 0.124 * Math.min(taxable, 176100);
    const med = 0.029 * taxable;
    // Surtax: 0.9% on income above $200k threshold for Single
    const surtax = 0.009 * (300000 - 200000);
    const seTax = ss + med + surtax;
    expect(result.socialSecurity).toBeCloseTo(ss, 2);
    expect(result.medicare).toBeCloseTo(med, 2);
    expect(result.medicareSurtax).toBeCloseTo(surtax, 2);
    expect(result.seTax).toBeCloseTo(seTax, 2);
    expect(result.deductibleHalf).toBeCloseTo(seTax / 2, 2);
  });

  it('caps Social Security at wage base for income above $176,100', () => {
    // Use income high enough that 92.35% exceeds the wage base
    const income = 200000;
    const result = computeSelfEmploymentTax(income, 'Single');
    const taxable = income * 0.9235; // 184700 > 176100
    const ss = 0.124 * 176100; // capped at wage base
    const med = 0.029 * taxable;
    expect(result.socialSecurity).toBeCloseTo(ss, 2);
    expect(result.medicare).toBeCloseTo(med, 2);
  });

  it('applies MFJ surtax threshold of $250k', () => {
    const result = computeSelfEmploymentTax(300000, 'Married Filing Jointly');
    // Surtax: 0.9% on income above $250k for MFJ
    const surtax = 0.009 * (300000 - 250000);
    expect(result.medicareSurtax).toBeCloseTo(surtax, 2);
  });

  it('no surtax when income is below MFJ threshold', () => {
    const result = computeSelfEmploymentTax(240000, 'Married Filing Jointly');
    expect(result.medicareSurtax).toBe(0);
  });

  it('deductible half is exactly half of total SE tax', () => {
    const result = computeSelfEmploymentTax(150000, 'Single');
    expect(result.deductibleHalf).toBeCloseTo(result.seTax / 2, 10);
  });
});
