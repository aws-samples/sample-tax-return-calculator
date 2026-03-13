import { describe, it, expect } from 'vitest';
import { computeAGI } from '../../src/agi';

describe('computeAGI', () => {
  it('computes AGI as gross income minus above-the-line deductions', () => {
    expect(computeAGI(100000, 7000)).toBe(93000);
  });

  it('returns gross income when deductions are zero', () => {
    expect(computeAGI(85000, 0)).toBe(85000);
  });

  it('handles zero gross income', () => {
    expect(computeAGI(0, 0)).toBe(0);
  });

  it('can produce negative AGI when deductions exceed income', () => {
    expect(computeAGI(5000, 8000)).toBe(-3000);
  });

  it('handles large values', () => {
    expect(computeAGI(1000000, 50000)).toBe(950000);
  });
});
