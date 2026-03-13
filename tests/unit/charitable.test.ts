import { describe, it, expect } from 'vitest';
import { computeCharitableDeduction } from '../../src/charitable';
import type { CharitableContribution } from '../../src/types';

describe('computeCharitableDeduction', () => {
  it('returns all zeros for empty contributions', () => {
    const result = computeCharitableDeduction([], 100000);
    expect(result).toEqual({
      deductibleCash: 0,
      deductibleProperty: 0,
      totalDeductible: 0,
      form8283Required: [],
    });
  });

  it('deducts full cash amount when under 60% AGI cap', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Red Cross', amount: 5000, donationType: 'cash' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.deductibleCash).toBe(5000);
    expect(result.deductibleProperty).toBe(0);
    expect(result.totalDeductible).toBe(5000);
    expect(result.form8283Required).toEqual([]);
  });

  it('caps cash contributions at 60% of AGI', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Charity A', amount: 70000, donationType: 'cash' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.deductibleCash).toBe(60000); // 60% of 100k
    expect(result.totalDeductible).toBe(60000);
  });

  it('deducts full property amount when under 30% AGI cap', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Museum', amount: 10000, donationType: 'property' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.deductibleProperty).toBe(10000);
    expect(result.totalDeductible).toBe(10000);
  });

  it('caps property/securities contributions at 30% of AGI', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Museum', amount: 20000, donationType: 'property' },
      { organizationName: 'University', amount: 20000, donationType: 'securities' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.deductibleProperty).toBe(30000); // 30% of 100k
    expect(result.totalDeductible).toBe(30000);
  });

  it('handles mixed cash and property contributions with both caps', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Red Cross', amount: 70000, donationType: 'cash' },
      { organizationName: 'Museum', amount: 40000, donationType: 'property' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.deductibleCash).toBe(60000);    // capped at 60%
    expect(result.deductibleProperty).toBe(30000); // capped at 30%
    expect(result.totalDeductible).toBe(90000);
  });

  it('flags non-cash contributions over $500 for Form 8283', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Museum', amount: 501, donationType: 'property' },
      { organizationName: 'University', amount: 1000, donationType: 'securities' },
      { organizationName: 'Shelter', amount: 400, donationType: 'property' },
      { organizationName: 'Red Cross', amount: 5000, donationType: 'cash' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.form8283Required).toHaveLength(2);
    expect(result.form8283Required[0].organizationName).toBe('Museum');
    expect(result.form8283Required[1].organizationName).toBe('University');
  });

  it('does not flag non-cash contributions at exactly $500', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Museum', amount: 500, donationType: 'property' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.form8283Required).toHaveLength(0);
  });

  it('does not flag cash contributions over $500 for Form 8283', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Red Cross', amount: 10000, donationType: 'cash' },
    ];
    const result = computeCharitableDeduction(contributions, 100000);
    expect(result.form8283Required).toHaveLength(0);
  });

  it('handles zero AGI — all caps are zero', () => {
    const contributions: CharitableContribution[] = [
      { organizationName: 'Red Cross', amount: 1000, donationType: 'cash' },
      { organizationName: 'Museum', amount: 1000, donationType: 'property' },
    ];
    const result = computeCharitableDeduction(contributions, 0);
    expect(result.deductibleCash).toBe(0);
    expect(result.deductibleProperty).toBe(0);
    expect(result.totalDeductible).toBe(0);
  });
});
