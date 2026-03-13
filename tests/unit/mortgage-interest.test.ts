import { describe, it, expect } from 'vitest';
import { computeMortgageInterestDeduction } from '../../src/mortgage';
import type { Form1098Data } from '../../src/types';

describe('computeMortgageInterestDeduction', () => {
  it('returns zero for empty input', () => {
    const result = computeMortgageInterestDeduction([]);
    expect(result.totalDeductible).toBe(0);
    expect(result.perMortgage).toEqual([]);
  });

  it('fully deducts interest when principal is below post-2017 limit', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank A',
        mortgageInterestReceived: 15000,
        outstandingMortgagePrincipal: 500000,
        loanOriginationDate: '2020-01-15',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    expect(result.totalDeductible).toBe(15000);
    expect(result.perMortgage[0].deductibleInterest).toBe(15000);
    expect(result.perMortgage[0].qualifiedDebtLimit).toBe(750000);
  });

  it('pro-rates interest when principal exceeds post-2017 limit', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank B',
        mortgageInterestReceived: 30000,
        outstandingMortgagePrincipal: 1000000,
        loanOriginationDate: '2020-06-01',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    // ratio = 750000 / 1000000 = 0.75
    expect(result.totalDeductible).toBe(22500);
    expect(result.perMortgage[0].deductibleInterest).toBe(22500);
  });

  it('uses $1M limit for pre-2017 loans', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank C',
        mortgageInterestReceived: 40000,
        outstandingMortgagePrincipal: 900000,
        loanOriginationDate: '2015-03-20',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    // 900k < 1M limit, so full deduction
    expect(result.totalDeductible).toBe(40000);
    expect(result.perMortgage[0].qualifiedDebtLimit).toBe(1000000);
  });

  it('uses $1M limit for loan originated exactly on cutoff date', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank D',
        mortgageInterestReceived: 20000,
        outstandingMortgagePrincipal: 800000,
        loanOriginationDate: '2017-12-15',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    expect(result.totalDeductible).toBe(20000);
    expect(result.perMortgage[0].qualifiedDebtLimit).toBe(1000000);
  });

  it('subtracts refund of overpaid interest', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank E',
        mortgageInterestReceived: 10000,
        outstandingMortgagePrincipal: 400000,
        loanOriginationDate: '2020-01-01',
        refundOfOverpaidInterest: 2000,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    // net interest = 10000 - 2000 = 8000, principal under limit so ratio = 1
    expect(result.totalDeductible).toBe(8000);
  });

  it('handles multiple mortgages with combined principal under limit', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank F',
        mortgageInterestReceived: 10000,
        outstandingMortgagePrincipal: 300000,
        loanOriginationDate: '2020-01-01',
        refundOfOverpaidInterest: 0,
      },
      {
        lenderName: 'Bank G',
        mortgageInterestReceived: 5000,
        outstandingMortgagePrincipal: 200000,
        loanOriginationDate: '2021-06-01',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    // combined = 500k < 750k, ratio = 1
    expect(result.totalDeductible).toBe(15000);
    expect(result.perMortgage[0].deductibleInterest).toBe(10000);
    expect(result.perMortgage[1].deductibleInterest).toBe(5000);
  });

  it('pro-rates multiple mortgages when combined principal exceeds limit', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank H',
        mortgageInterestReceived: 20000,
        outstandingMortgagePrincipal: 600000,
        loanOriginationDate: '2020-01-01',
        refundOfOverpaidInterest: 0,
      },
      {
        lenderName: 'Bank I',
        mortgageInterestReceived: 10000,
        outstandingMortgagePrincipal: 400000,
        loanOriginationDate: '2020-06-01',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    // combined = 1M, limit = 750k, ratio = 0.75
    expect(result.perMortgage[0].deductibleInterest).toBe(15000);
    expect(result.perMortgage[1].deductibleInterest).toBe(7500);
    expect(result.totalDeductible).toBe(22500);
  });

  it('uses $1M limit when mixing pre and post-2017 loans', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Old Bank',
        mortgageInterestReceived: 25000,
        outstandingMortgagePrincipal: 600000,
        loanOriginationDate: '2015-01-01',
        refundOfOverpaidInterest: 0,
      },
      {
        lenderName: 'New Bank',
        mortgageInterestReceived: 15000,
        outstandingMortgagePrincipal: 500000,
        loanOriginationDate: '2020-01-01',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    // combined = 1.1M, limit = 1M (pre-2017 present), ratio = 1M/1.1M ≈ 0.9091
    const ratio = 1000000 / 1100000;
    expect(result.perMortgage[0].deductibleInterest).toBeCloseTo(25000 * ratio, 2);
    expect(result.perMortgage[1].deductibleInterest).toBeCloseTo(15000 * ratio, 2);
    expect(result.perMortgage[0].qualifiedDebtLimit).toBe(1000000);
  });

  it('returns zero deductible interest when principal is zero', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank Z',
        mortgageInterestReceived: 5000,
        outstandingMortgagePrincipal: 0,
        loanOriginationDate: '2020-01-01',
        refundOfOverpaidInterest: 0,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    expect(result.totalDeductible).toBe(0);
    expect(result.perMortgage[0].deductibleInterest).toBe(0);
  });

  it('does not produce negative deductible interest when refund exceeds interest', () => {
    const form1098s: Form1098Data[] = [
      {
        lenderName: 'Bank Refund',
        mortgageInterestReceived: 1000,
        outstandingMortgagePrincipal: 300000,
        loanOriginationDate: '2020-01-01',
        refundOfOverpaidInterest: 1500,
      },
    ];
    const result = computeMortgageInterestDeduction(form1098s);
    expect(result.totalDeductible).toBe(0);
    expect(result.perMortgage[0].deductibleInterest).toBe(0);
  });
});
