import { describe, it, expect } from 'vitest';
import { computeStateTax } from '../../src/state-tax';

describe('computeStateTax', () => {
  describe('no-income-tax states', () => {
    it('returns zero for Texas', () => {
      const result = computeStateTax(100000, 'Texas');
      expect(result.liability).toBe(0);
      expect(result.bracketBreakdown).toBeUndefined();
    });

    it('returns zero for Florida', () => {
      const result = computeStateTax(50000, 'Florida');
      expect(result.liability).toBe(0);
    });

    it('returns zero for Wyoming', () => {
      const result = computeStateTax(200000, 'Wyoming');
      expect(result.liability).toBe(0);
    });
  });

  describe('flat-tax states', () => {
    it('computes Colorado tax at 4.4%', () => {
      const result = computeStateTax(100000, 'Colorado');
      expect(result.liability).toBeCloseTo(4400, 2);
      expect(result.bracketBreakdown).toBeUndefined();
    });

    it('computes Illinois tax at 4.95%', () => {
      const result = computeStateTax(80000, 'Illinois');
      expect(result.liability).toBeCloseTo(3960, 2);
    });

    it('computes Pennsylvania tax at 3.07%', () => {
      const result = computeStateTax(50000, 'Pennsylvania');
      expect(result.liability).toBeCloseTo(1535, 2);
    });
  });

  describe('graduated-tax states', () => {
    it('computes California tax progressively for $60,000', () => {
      // CA brackets:
      // 1% on $0–$10,412 = $104.12
      // 2% on $10,412–$24,684 = $285.44
      // 4% on $24,684–$38,959 = $571.00
      // 6% on $38,959–$54,081 = $907.32
      // 8% on $54,081–$60,000 = $473.52
      // Total = $2,341.40
      const result = computeStateTax(60000, 'California');
      expect(result.liability).toBeCloseTo(2341.40, 2);
      expect(result.bracketBreakdown).toBeDefined();
      expect(result.bracketBreakdown!.length).toBeGreaterThan(1);
    });

    it('computes New York tax for $50,000', () => {
      // NY brackets:
      // 4% on $0–$8,500 = $340.00
      // 4.5% on $8,500–$11,700 = $144.00
      // 5.25% on $11,700–$13,900 = $115.50
      // 5.5% on $13,900–$50,000 = $1,985.50
      // Total = $2,585.00
      const result = computeStateTax(50000, 'New York');
      expect(result.liability).toBeCloseTo(2585, 2);
      expect(result.bracketBreakdown).toBeDefined();
    });
  });

  describe('zero and negative income', () => {
    it('returns zero for zero income in a flat state', () => {
      const result = computeStateTax(0, 'Colorado');
      expect(result.liability).toBe(0);
    });

    it('returns zero for negative income in a graduated state', () => {
      const result = computeStateTax(-1000, 'California');
      expect(result.liability).toBe(0);
    });
  });
});
