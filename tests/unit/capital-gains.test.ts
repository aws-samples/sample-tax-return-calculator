import { describe, it, expect } from 'vitest';
import {
  computeCapitalGains,
  applyCapitalLossLimit,
  computeLongTermCapitalGainsTax,
} from '../../src/capital-gains';
import type { Form1099BData, FilingStatus } from '../../src/types';

describe('computeCapitalGains', () => {
  it('returns all zeros for empty transactions', () => {
    const result = computeCapitalGains([]);
    expect(result).toEqual({
      shortTermGains: 0,
      shortTermLosses: 0,
      longTermGains: 0,
      longTermLosses: 0,
      netShortTerm: 0,
      netLongTerm: 0,
      netCapitalGain: 0,
    });
  });

  it('computes a single short-term gain', () => {
    const txs: Form1099BData[] = [
      {
        description: 'AAPL',
        dateAcquired: '2025-01-01',
        dateSold: '2025-06-01',
        proceeds: 10000,
        costBasis: 8000,
        holdingPeriod: 'short-term',
      },
    ];
    const result = computeCapitalGains(txs);
    expect(result.shortTermGains).toBe(2000);
    expect(result.shortTermLosses).toBe(0);
    expect(result.netShortTerm).toBe(2000);
    expect(result.netCapitalGain).toBe(2000);
  });

  it('computes a single long-term loss', () => {
    const txs: Form1099BData[] = [
      {
        description: 'TSLA',
        dateAcquired: '2023-01-01',
        dateSold: '2025-06-01',
        proceeds: 5000,
        costBasis: 8000,
        holdingPeriod: 'long-term',
      },
    ];
    const result = computeCapitalGains(txs);
    expect(result.longTermLosses).toBe(3000);
    expect(result.longTermGains).toBe(0);
    expect(result.netLongTerm).toBe(-3000);
    expect(result.netCapitalGain).toBe(-3000);
  });

  it('handles mixed short and long-term transactions with gains and losses', () => {
    const txs: Form1099BData[] = [
      {
        description: 'AAPL',
        dateAcquired: '2025-01-01',
        dateSold: '2025-06-01',
        proceeds: 10000,
        costBasis: 8000,
        holdingPeriod: 'short-term',
      },
      {
        description: 'GOOG',
        dateAcquired: '2025-02-01',
        dateSold: '2025-07-01',
        proceeds: 3000,
        costBasis: 5000,
        holdingPeriod: 'short-term',
      },
      {
        description: 'MSFT',
        dateAcquired: '2022-01-01',
        dateSold: '2025-06-01',
        proceeds: 20000,
        costBasis: 12000,
        holdingPeriod: 'long-term',
      },
      {
        description: 'AMZN',
        dateAcquired: '2021-01-01',
        dateSold: '2025-06-01',
        proceeds: 4000,
        costBasis: 7000,
        holdingPeriod: 'long-term',
      },
    ];
    const result = computeCapitalGains(txs);
    expect(result.shortTermGains).toBe(2000);
    expect(result.shortTermLosses).toBe(2000);
    expect(result.netShortTerm).toBe(0);
    expect(result.longTermGains).toBe(8000);
    expect(result.longTermLosses).toBe(3000);
    expect(result.netLongTerm).toBe(5000);
    expect(result.netCapitalGain).toBe(5000);
  });

  it('handles all short-term transactions', () => {
    const txs: Form1099BData[] = [
      {
        description: 'Stock A',
        dateAcquired: '2025-03-01',
        dateSold: '2025-06-01',
        proceeds: 15000,
        costBasis: 10000,
        holdingPeriod: 'short-term',
      },
      {
        description: 'Stock B',
        dateAcquired: '2025-04-01',
        dateSold: '2025-07-01',
        proceeds: 6000,
        costBasis: 9000,
        holdingPeriod: 'short-term',
      },
    ];
    const result = computeCapitalGains(txs);
    expect(result.shortTermGains).toBe(5000);
    expect(result.shortTermLosses).toBe(3000);
    expect(result.netShortTerm).toBe(2000);
    expect(result.longTermGains).toBe(0);
    expect(result.longTermLosses).toBe(0);
    expect(result.netLongTerm).toBe(0);
    expect(result.netCapitalGain).toBe(2000);
  });

  it('handles all long-term transactions', () => {
    const txs: Form1099BData[] = [
      {
        description: 'Stock C',
        dateAcquired: '2022-01-01',
        dateSold: '2025-06-01',
        proceeds: 25000,
        costBasis: 20000,
        holdingPeriod: 'long-term',
      },
      {
        description: 'Stock D',
        dateAcquired: '2021-06-01',
        dateSold: '2025-06-01',
        proceeds: 8000,
        costBasis: 12000,
        holdingPeriod: 'long-term',
      },
    ];
    const result = computeCapitalGains(txs);
    expect(result.shortTermGains).toBe(0);
    expect(result.shortTermLosses).toBe(0);
    expect(result.netShortTerm).toBe(0);
    expect(result.longTermGains).toBe(5000);
    expect(result.longTermLosses).toBe(4000);
    expect(result.netLongTerm).toBe(1000);
    expect(result.netCapitalGain).toBe(1000);
  });
});

describe('applyCapitalLossLimit', () => {
  it('returns zero deduction and carryforward for net gain', () => {
    const result = applyCapitalLossLimit(5000, 'Single');
    expect(result.allowableDeduction).toBe(0);
    expect(result.carryforward).toBe(0);
  });

  it('allows full deduction for net loss under $3,000 limit', () => {
    const result = applyCapitalLossLimit(-2000, 'Single');
    expect(result.allowableDeduction).toBe(2000);
    expect(result.carryforward).toBe(0);
  });

  it('caps deduction at $3,000 and carries forward excess', () => {
    const result = applyCapitalLossLimit(-5000, 'Single');
    expect(result.allowableDeduction).toBe(3000);
    expect(result.carryforward).toBe(2000);
  });

  it('uses $1,500 limit for Married Filing Separately', () => {
    const result = applyCapitalLossLimit(-2000, 'Married Filing Separately');
    expect(result.allowableDeduction).toBe(1500);
    expect(result.carryforward).toBe(500);
  });

  it('returns zero deduction and carryforward for zero net', () => {
    const result = applyCapitalLossLimit(0, 'Single');
    expect(result.allowableDeduction).toBe(0);
    expect(result.carryforward).toBe(0);
  });
});

describe('computeLongTermCapitalGainsTax', () => {
  it('returns zero tax for zero LTCG', () => {
    const result = computeLongTermCapitalGainsTax(0, 50000, 'Single');
    expect(result.tax).toBe(0);
    expect(result.rate).toBe(0);
  });

  it('returns zero tax for negative LTCG', () => {
    const result = computeLongTermCapitalGainsTax(-5000, 50000, 'Single');
    expect(result.tax).toBe(0);
    expect(result.rate).toBe(0);
  });

  it('applies 0% rate when LTCG falls within 0% bracket (Single, low income)', () => {
    // taxableIncome = 30000, LTCG = 10000
    // ordinaryIncome = 30000 - 10000 = 20000
    // LTCG stacks from 20000 to 30000, entirely within 0% bracket (up to 48350)
    const result = computeLongTermCapitalGainsTax(10000, 30000, 'Single');
    expect(result.tax).toBe(0);
    expect(result.rate).toBe(0);
  });

  it('applies 15% rate for LTCG in 15% bracket (Single, moderate income)', () => {
    // taxableIncome = 100000, LTCG = 20000
    // ordinaryIncome = 100000 - 20000 = 80000
    // LTCG stacks from 80000 to 100000, entirely within 15% bracket (48350–533400)
    const result = computeLongTermCapitalGainsTax(20000, 100000, 'Single');
    expect(result.tax).toBe(3000); // 20000 * 0.15
    expect(result.rate).toBe(0.15);
  });

  it('applies 20% rate for LTCG in 20% bracket (Single, high income)', () => {
    // taxableIncome = 600000, LTCG = 50000
    // ordinaryIncome = 600000 - 50000 = 550000
    // LTCG stacks from 550000 to 600000, entirely within 20% bracket (above 533400)
    const result = computeLongTermCapitalGainsTax(50000, 600000, 'Single');
    expect(result.tax).toBe(10000); // 50000 * 0.20
    expect(result.rate).toBe(0.20);
  });
});
