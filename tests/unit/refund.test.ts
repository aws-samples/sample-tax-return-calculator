import { describe, it, expect } from 'vitest';
import {
  computeRefundOrOwed,
  computeFederalWithholding,
  computeStateWithholding,
} from '../../src/refund';
import type { W2Data } from '../../src/types';

describe('computeRefundOrOwed', () => {
  it('returns refund when withholding exceeds liability', () => {
    const result = computeRefundOrOwed(5000, 8000);
    expect(result.refund).toBe(3000);
    expect(result.owed).toBe(0);
  });

  it('returns owed when liability exceeds withholding', () => {
    const result = computeRefundOrOwed(8000, 5000);
    expect(result.refund).toBe(0);
    expect(result.owed).toBe(3000);
  });

  it('returns both zero when liability equals withholding', () => {
    const result = computeRefundOrOwed(5000, 5000);
    expect(result.refund).toBe(0);
    expect(result.owed).toBe(0);
  });

  it('returns refund equal to withholding when liability is zero', () => {
    const result = computeRefundOrOwed(0, 3000);
    expect(result.refund).toBe(3000);
    expect(result.owed).toBe(0);
  });

  it('returns owed equal to liability when withholding is zero', () => {
    const result = computeRefundOrOwed(4000, 0);
    expect(result.refund).toBe(0);
    expect(result.owed).toBe(4000);
  });
});

describe('computeFederalWithholding', () => {
  const makeW2 = (federalTaxWithheld: number): W2Data => ({
    employerName: 'Employer',
    grossWages: 50000,
    federalTaxWithheld,
    stateTaxWithheld: 0,
    socialSecurityWages: 50000,
    medicareWages: 50000,
  });

  it('sums federal withholding from multiple W-2s plus estimated payments', () => {
    const w2s = [makeW2(3000), makeW2(2000)];
    const result = computeFederalWithholding(w2s, 1000);
    expect(result).toBe(6000);
  });

  it('returns only estimated payments when no W-2s', () => {
    const result = computeFederalWithholding([], 500);
    expect(result).toBe(500);
  });

  it('returns zero when no W-2s and no estimated payments', () => {
    const result = computeFederalWithholding([], 0);
    expect(result).toBe(0);
  });
});

describe('computeStateWithholding', () => {
  const makeW2 = (stateTaxWithheld: number): W2Data => ({
    employerName: 'Employer',
    grossWages: 50000,
    federalTaxWithheld: 0,
    stateTaxWithheld,
    socialSecurityWages: 50000,
    medicareWages: 50000,
  });

  it('sums state withholding from multiple W-2s plus estimated payments', () => {
    const w2s = [makeW2(1500), makeW2(1000)];
    const result = computeStateWithholding(w2s, 500);
    expect(result).toBe(3000);
  });

  it('returns only estimated payments when no W-2s', () => {
    const result = computeStateWithholding([], 200);
    expect(result).toBe(200);
  });
});
