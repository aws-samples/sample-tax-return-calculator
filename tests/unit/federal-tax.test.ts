import { describe, it, expect } from 'vitest';
import { computeFederalTax } from '../../src/federal-tax';

describe('computeFederalTax', () => {
  describe('$50k Single filer', () => {
    it('computes correct tax for $50,000 taxable income', () => {
      // 10% on $0–$11,925 = $1,192.50
      // 12% on $11,925–$48,475 = $4,386.00
      // 22% on $48,475–$50,000 = $335.50
      // Total = $5,914.00
      const result = computeFederalTax(50000, 'Single');
      expect(result.liability).toBeCloseTo(5914, 2);
      expect(result.marginalRate).toBe(0.22);
      expect(result.bracketBreakdown).toHaveLength(3);
    });
  });

  describe('zero income', () => {
    it('returns zero liability for zero taxable income', () => {
      const result = computeFederalTax(0, 'Single');
      expect(result.liability).toBe(0);
      expect(result.bracketBreakdown).toHaveLength(0);
      expect(result.marginalRate).toBe(0);
    });

    it('returns zero liability for negative taxable income', () => {
      const result = computeFederalTax(-5000, 'Single');
      expect(result.liability).toBe(0);
      expect(result.bracketBreakdown).toHaveLength(0);
      expect(result.marginalRate).toBe(0);
    });
  });

  describe('bracket boundary', () => {
    it('computes correct tax at exact top of 10% bracket for Single', () => {
      // Exactly $11,925 → all in 10% bracket
      // 10% on $11,925 = $1,192.50
      const result = computeFederalTax(11925, 'Single');
      expect(result.liability).toBeCloseTo(1192.5, 2);
      expect(result.marginalRate).toBe(0.10);
      expect(result.bracketBreakdown).toHaveLength(1);
    });

    it('spills into 12% bracket at $11,926', () => {
      // 10% on $11,925 = $1,192.50
      // 12% on $1 = $0.12
      const result = computeFederalTax(11926, 'Single');
      expect(result.liability).toBeCloseTo(1192.62, 2);
      expect(result.marginalRate).toBe(0.12);
      expect(result.bracketBreakdown).toHaveLength(2);
    });
  });

  describe('effective and marginal rates', () => {
    it('marginal rate is 37% for income in top bracket (Single)', () => {
      // $700,000 exceeds $626,350 → top bracket is 37%
      const result = computeFederalTax(700000, 'Single');
      expect(result.marginalRate).toBe(0.37);
      expect(result.liability).toBeGreaterThan(0);
    });

    it('bracket breakdown sums to total liability', () => {
      const result = computeFederalTax(150000, 'Married Filing Jointly');
      const sumOfBrackets = result.bracketBreakdown.reduce(
        (sum, b) => sum + b.taxForBracket, 0
      );
      expect(sumOfBrackets).toBeCloseTo(result.liability, 2);
    });
  });

  describe('other filing statuses', () => {
    it('computes tax for Married Filing Jointly at $100,000', () => {
      // 10% on $0–$23,850 = $2,385.00
      // 12% on $23,850–$96,950 = $8,772.00
      // 22% on $96,950–$100,000 = $671.00
      // Total = $11,828.00
      const result = computeFederalTax(100000, 'Married Filing Jointly');
      expect(result.liability).toBeCloseTo(11828, 2);
      expect(result.marginalRate).toBe(0.22);
    });

    it('computes tax for Head of Household at $30,000', () => {
      // 10% on $0–$17,000 = $1,700.00
      // 12% on $17,000–$30,000 = $1,560.00
      // Total = $3,260.00
      const result = computeFederalTax(30000, 'Head of Household');
      expect(result.liability).toBeCloseTo(3260, 2);
      expect(result.marginalRate).toBe(0.12);
    });
  });
});
