import { describe, it, expect } from 'vitest';
import { applyCredits } from '../../src/credits';
import type { TaxCredit } from '../../src/types';

describe('applyCredits', () => {
  describe('non-refundable credits', () => {
    it('reduces liability by credit amount', () => {
      const credits: TaxCredit[] = [
        { name: 'Child Tax Credit', amount: 2000, refundable: false },
      ];
      const result = applyCredits(5000, credits);
      expect(result.adjustedLiability).toBe(3000);
      expect(result.refundableCreditsExcess).toBe(0);
    });

    it('floors liability at zero when credits exceed liability', () => {
      const credits: TaxCredit[] = [
        { name: 'Child Tax Credit', amount: 8000, refundable: false },
      ];
      const result = applyCredits(5000, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(0);
    });

    it('handles multiple non-refundable credits exceeding liability', () => {
      const credits: TaxCredit[] = [
        { name: 'Credit A', amount: 3000, refundable: false },
        { name: 'Credit B', amount: 4000, refundable: false },
      ];
      const result = applyCredits(5000, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(0);
    });
  });

  describe('refundable credits', () => {
    it('reduces liability and records excess as refundable', () => {
      const credits: TaxCredit[] = [
        { name: 'EITC', amount: 6000, refundable: true },
      ];
      const result = applyCredits(4000, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(2000);
    });

    it('reduces liability without excess when credit equals liability', () => {
      const credits: TaxCredit[] = [
        { name: 'EITC', amount: 3000, refundable: true },
      ];
      const result = applyCredits(3000, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(0);
    });
  });

  describe('mix of non-refundable and refundable credits', () => {
    it('applies non-refundable first, then refundable with excess', () => {
      const credits: TaxCredit[] = [
        { name: 'Child Tax Credit', amount: 3000, refundable: false },
        { name: 'EITC', amount: 4000, refundable: true },
      ];
      // Liability 5000 → non-refundable: max(0, 5000-3000) = 2000
      // Refundable: 2000 - 4000 = -2000 → adjustedLiability=0, excess=2000
      const result = applyCredits(5000, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(2000);
    });

    it('non-refundable floors at zero before refundable applied', () => {
      const credits: TaxCredit[] = [
        { name: 'Credit A', amount: 6000, refundable: false },
        { name: 'EITC', amount: 2000, refundable: true },
      ];
      // Liability 5000 → non-refundable: max(0, 5000-6000) = 0
      // Refundable: 0 - 2000 = -2000 → adjustedLiability=0, excess=2000
      const result = applyCredits(5000, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(2000);
    });
  });

  describe('no credits', () => {
    it('returns original liability with no credits', () => {
      const result = applyCredits(5000, []);
      expect(result.adjustedLiability).toBe(5000);
      expect(result.refundableCreditsExcess).toBe(0);
    });
  });

  describe('zero liability', () => {
    it('refundable credits on zero liability produce full excess', () => {
      const credits: TaxCredit[] = [
        { name: 'EITC', amount: 3000, refundable: true },
      ];
      const result = applyCredits(0, credits);
      expect(result.adjustedLiability).toBe(0);
      expect(result.refundableCreditsExcess).toBe(3000);
    });
  });
});
