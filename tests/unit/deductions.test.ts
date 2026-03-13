import { describe, it, expect } from 'vitest';
import { computeDeductions } from '../../src/deductions';
import type { ItemizedDeductions } from '../../src/types';

describe('computeDeductions', () => {
  const noCharitable: [] = [];
  const noForm1098s: [] = [];

  describe('SALT cap', () => {
    it('does not cap SALT at exactly $10,000', () => {
      const itemized: ItemizedDeductions = {
        mortgageInterest: 0,
        saltTaxes: 10000,
        medicalExpenses: 0,
        otherDeductions: 0,
      };
      const result = computeDeductions(
        'Single', itemized, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      // SALT at exactly $10k should not be capped
      expect(result.details.saltCapped).toBe(false);
    });

    it('caps SALT at $10,000 when above limit', () => {
      const itemized: ItemizedDeductions = {
        mortgageInterest: 0,
        saltTaxes: 15000,
        medicalExpenses: 0,
        otherDeductions: 0,
      };
      const result = computeDeductions(
        'Single', itemized, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      expect(result.details.saltCapped).toBe(true);
      // Itemized total should use $10k, not $15k
      expect(result.details.itemizedTotal).toBe(10000);
    });
  });

  describe('standard vs. itemized selection', () => {
    it('chooses itemized when itemized total exceeds standard deduction', () => {
      // Single standard deduction = $15,000
      const itemized: ItemizedDeductions = {
        mortgageInterest: 0,
        saltTaxes: 10000,
        medicalExpenses: 3000,
        otherDeductions: 5000,
      };
      // itemized total = 10000 + 3000 + 5000 = 18000 > 15000
      const result = computeDeductions(
        'Single', itemized, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      expect(result.type).toBe('itemized');
      expect(result.amount).toBe(18000);
    });

    it('chooses standard when itemized total is less than standard deduction', () => {
      const itemized: ItemizedDeductions = {
        mortgageInterest: 0,
        saltTaxes: 5000,
        medicalExpenses: 1000,
        otherDeductions: 500,
      };
      // itemized total = 6500 < 15000 standard
      const result = computeDeductions(
        'Single', itemized, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      expect(result.type).toBe('standard');
      expect(result.amount).toBe(15000);
    });

    it('uses standard deduction when no itemized deductions provided', () => {
      const result = computeDeductions(
        'Single', undefined, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      expect(result.type).toBe('standard');
      expect(result.amount).toBe(15000);
    });

    it('uses MFJ standard deduction of $30,000', () => {
      const result = computeDeductions(
        'Married Filing Jointly', undefined, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      expect(result.amount).toBe(30000);
    });
  });

  describe('info messages when standard deduction chosen', () => {
    it('generates charitable info message when standard deduction used with charitable data', () => {
      const contributions = [
        { organizationName: 'Red Cross', amount: 500, donationType: 'cash' as const },
      ];
      const result = computeDeductions(
        'Single', undefined, 100000, 0, 0, 0, contributions, noForm1098s
      );
      expect(result.standardDeductionInfoMessages).toContain(
        'Charitable contributions are only deductible when itemizing deductions.'
      );
    });

    it('generates mortgage info message when standard deduction used with Form 1098 data', () => {
      const form1098s = [
        {
          lenderName: 'Bank A',
          mortgageInterestReceived: 8000,
          outstandingMortgagePrincipal: 300000,
          loanOriginationDate: '2020-01-01',
          refundOfOverpaidInterest: 0,
        },
      ];
      const result = computeDeductions(
        'Single', undefined, 100000, 0, 0, 0, noCharitable, form1098s
      );
      expect(result.standardDeductionInfoMessages).toContain(
        'Mortgage interest deduction (Form 1098) is only deductible when itemizing deductions.'
      );
    });

    it('generates car loan info message when standard deduction used with car loan interest', () => {
      const result = computeDeductions(
        'Single', undefined, 100000, 0, 0, 500, noCharitable, noForm1098s
      );
      expect(result.standardDeductionInfoMessages).toContain(
        'Car loan interest deduction is only deductible when itemizing deductions.'
      );
    });

    it('no info messages when standard deduction used with no extra data', () => {
      const result = computeDeductions(
        'Single', undefined, 100000, 0, 0, 0, noCharitable, noForm1098s
      );
      expect(result.standardDeductionInfoMessages).toHaveLength(0);
    });
  });

  describe('charitable and mortgage integration', () => {
    it('includes charitable deduction in itemized total', () => {
      const itemized: ItemizedDeductions = {
        mortgageInterest: 0,
        saltTaxes: 10000,
        medicalExpenses: 0,
        otherDeductions: 0,
      };
      // charitableDeduction = 6000 → total = 10000 + 6000 = 16000 > 15000 standard
      const result = computeDeductions(
        'Single', itemized, 100000, 6000, 0, 0, noCharitable, noForm1098s
      );
      expect(result.type).toBe('itemized');
      expect(result.amount).toBe(16000);
    });

    it('includes mortgage interest deduction in itemized total', () => {
      const itemized: ItemizedDeductions = {
        mortgageInterest: 0,
        saltTaxes: 5000,
        medicalExpenses: 0,
        otherDeductions: 0,
      };
      const form1098s = [
        {
          lenderName: 'Bank',
          mortgageInterestReceived: 12000,
          outstandingMortgagePrincipal: 300000,
          loanOriginationDate: '2020-01-01',
          refundOfOverpaidInterest: 0,
        },
      ];
      // itemized = 5000 + 12000 = 17000 > 15000
      const result = computeDeductions(
        'Single', itemized, 100000, 0, 12000, 0, noCharitable, form1098s
      );
      expect(result.type).toBe('itemized');
      expect(result.amount).toBe(17000);
    });
  });
});
