import { describe, it, expect } from 'vitest';
import {
  parseInput,
  printInput,
  validateW2,
  validateForm1099,
  validateForm1099B,
  validateForm1098,
  validateCarLoanInterest,
  validateRentalProperty,
  validateSmallBusiness,
  validateCharitableContributions,
  validateHomeOffice,
} from '../../src/parser';
import type { TaxInput } from '../../src/types';

// ============================================================
// Helper: minimal valid TaxInput object
// ============================================================

function validTaxInput(): TaxInput {
  return {
    filingStatus: 'Single',
    state: 'California',
    w2s: [
      {
        employerName: 'Acme Corp',
        grossWages: 75000,
        federalTaxWithheld: 12000,
        stateTaxWithheld: 4000,
        socialSecurityWages: 75000,
        medicareWages: 75000,
      },
    ],
    form1099s: [
      { type: '1099-INT', payerName: 'Bank of Test', amount: 500 },
    ],
    form1099Bs: [
      {
        description: 'AAPL',
        dateAcquired: '2023-01-15',
        dateSold: '2025-03-20',
        proceeds: 15000,
        costBasis: 10000,
        holdingPeriod: 'long-term',
      },
    ],
    form1098s: [
      {
        lenderName: 'Home Loans Inc',
        mortgageInterestReceived: 8500,
        outstandingMortgagePrincipal: 350000,
        loanOriginationDate: '2020-06-01',
        refundOfOverpaidInterest: 0,
      },
    ],
    carLoanInterest: [
      {
        vehicleDescription: '2022 Honda Civic',
        annualLoanInterestPaid: 1200,
        totalMilesDriven: 15000,
        businessMilesDriven: 5000,
      },
    ],
    rentalProperties: [],
    smallBusiness: undefined,
    homeOffice: undefined,
    charitableContributions: [
      { organizationName: 'Red Cross', amount: 1000, donationType: 'cash' },
    ],
    itemizedDeductions: undefined,
    credits: [],
    estimatedFederalPayments: 0,
    estimatedStatePayments: 0,
  };
}

// ============================================================
// 1. Valid JSON parsing
// ============================================================

describe('parseInput — valid JSON', () => {
  it('should parse a complete valid TaxInput JSON string successfully', () => {
    const input = validTaxInput();
    const json = JSON.stringify(input);
    const result = parseInput(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.filingStatus).toBe('Single');
      expect(result.value.state).toBe('California');
      expect(result.value.w2s).toHaveLength(1);
      expect(result.value.form1099s).toHaveLength(1);
      expect(result.value.form1099Bs).toHaveLength(1);
      expect(result.value.form1098s).toHaveLength(1);
      expect(result.value.carLoanInterest).toHaveLength(1);
      expect(result.value.charitableContributions).toHaveLength(1);
    }
  });
});

// ============================================================
// 2. Malformed JSON
// ============================================================

describe('parseInput — malformed JSON', () => {
  it('should return parse error with position info for malformed JSON', () => {
    const result = parseInput('{ "filingStatus": "Single", }');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('root');
      expect(result.errors[0].message).toContain('JSON parse error');
    }
  });
});

// ============================================================
// 3. Non-object input
// ============================================================

describe('parseInput — non-object input', () => {
  it('should reject null', () => {
    const result = parseInput('null');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0].message).toBe('Input must be a JSON object');
    }
  });

  it('should reject an array', () => {
    const result = parseInput('[1, 2, 3]');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0].message).toBe('Input must be a JSON object');
    }
  });

  it('should reject a string', () => {
    const result = parseInput('"hello"');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0].message).toBe('Input must be a JSON object');
    }
  });
});

// ============================================================
// 4. Missing filingStatus
// ============================================================

describe('parseInput — missing filingStatus', () => {
  it('should return validation error when filingStatus is missing', () => {
    const input = validTaxInput();
    const obj = JSON.parse(JSON.stringify(input));
    delete obj.filingStatus;
    const result = parseInput(JSON.stringify(obj));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'filingStatus');
      expect(err).toBeDefined();
      expect(err!.message).toContain('is required');
    }
  });
});

// ============================================================
// 5. Invalid filingStatus
// ============================================================

describe('parseInput — invalid filingStatus', () => {
  it('should return error listing valid options', () => {
    const obj = { filingStatus: 'Divorced', state: 'California' };
    const result = parseInput(JSON.stringify(obj));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'filingStatus');
      expect(err).toBeDefined();
      expect(err!.message).toContain('must be one of');
      expect(err!.message).toContain('Single');
      expect(err!.message).toContain('Married Filing Jointly');
    }
  });
});

// ============================================================
// 6. Missing state
// ============================================================

describe('parseInput — missing state', () => {
  it('should return validation error when state is missing', () => {
    const obj = { filingStatus: 'Single' };
    const result = parseInput(JSON.stringify(obj));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'state');
      expect(err).toBeDefined();
      expect(err!.message).toContain('is required');
    }
  });
});

// ============================================================
// 7. Invalid state
// ============================================================

describe('parseInput — invalid state', () => {
  it('should return error about recognized state', () => {
    const obj = { filingStatus: 'Single', state: 'Narnia' };
    const result = parseInput(JSON.stringify(obj));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'state');
      expect(err).toBeDefined();
      expect(err!.message).toContain('recognized state');
    }
  });
});

// ============================================================
// 8. W-2 with missing required fields
// ============================================================

describe('validateW2 — missing required fields', () => {
  it('should return errors for each missing field', () => {
    const result = validateW2({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const fields = result.errors.map(e => e.field);
      expect(fields).toContain('w2.employerName');
      expect(fields).toContain('w2.grossWages');
      expect(fields).toContain('w2.federalTaxWithheld');
      expect(fields).toContain('w2.stateTaxWithheld');
      expect(fields).toContain('w2.socialSecurityWages');
      expect(fields).toContain('w2.medicareWages');
    }
  });
});

// ============================================================
// 9. W-2 with negative grossWages
// ============================================================

describe('validateW2 — negative grossWages', () => {
  it('should return "must not be negative"', () => {
    const result = validateW2({
      employerName: 'Test',
      grossWages: -1000,
      federalTaxWithheld: 0,
      stateTaxWithheld: 0,
      socialSecurityWages: 0,
      medicareWages: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'w2.grossWages');
      expect(err).toBeDefined();
      expect(err!.message).toBe('must not be negative');
    }
  });
});

// ============================================================
// 10. Form 1099 with invalid type
// ============================================================

describe('validateForm1099 — invalid type', () => {
  it('should return error listing valid types', () => {
    const result = validateForm1099({
      type: '1099-INVALID',
      payerName: 'Test',
      amount: 100,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'form1099.type');
      expect(err).toBeDefined();
      expect(err!.message).toContain('must be one of');
      expect(err!.message).toContain('1099-NEC');
    }
  });
});

// ============================================================
// 11. Form 1099 with negative amount
// ============================================================

describe('validateForm1099 — negative amount', () => {
  it('should return "must not be negative"', () => {
    const result = validateForm1099({
      type: '1099-INT',
      payerName: 'Test',
      amount: -50,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'form1099.amount');
      expect(err).toBeDefined();
      expect(err!.message).toBe('must not be negative');
    }
  });
});

// ============================================================
// 12. Form 1099-B with negative proceeds
// ============================================================

describe('validateForm1099B — negative proceeds', () => {
  it('should return "must not be negative"', () => {
    const result = validateForm1099B({
      description: 'AAPL',
      dateAcquired: '2023-01-01',
      dateSold: '2025-01-01',
      proceeds: -500,
      costBasis: 1000,
      holdingPeriod: 'long-term',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'form1099B.proceeds');
      expect(err).toBeDefined();
      expect(err!.message).toBe('must not be negative');
    }
  });
});

// ============================================================
// 13. Form 1099-B with invalid holdingPeriod
// ============================================================

describe('validateForm1099B — invalid holdingPeriod', () => {
  it('should return error listing valid holding periods', () => {
    const result = validateForm1099B({
      description: 'AAPL',
      dateAcquired: '2023-01-01',
      dateSold: '2025-01-01',
      proceeds: 5000,
      costBasis: 1000,
      holdingPeriod: 'medium-term',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'form1099B.holdingPeriod');
      expect(err).toBeDefined();
      expect(err!.message).toContain('must be one of');
    }
  });
});

// ============================================================
// 14. Form 1098 with negative mortgageInterestReceived
// ============================================================

describe('validateForm1098 — negative mortgageInterestReceived', () => {
  it('should return "must not be negative"', () => {
    const result = validateForm1098({
      lenderName: 'Test Lender',
      mortgageInterestReceived: -100,
      outstandingMortgagePrincipal: 300000,
      loanOriginationDate: '2020-01-01',
      refundOfOverpaidInterest: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'form1098.mortgageInterestReceived');
      expect(err).toBeDefined();
      expect(err!.message).toBe('must not be negative');
    }
  });
});

// ============================================================
// 15. Form 1098 with missing required fields
// ============================================================

describe('validateForm1098 — missing required fields', () => {
  it('should return errors for each missing field', () => {
    const result = validateForm1098({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const fields = result.errors.map(e => e.field);
      expect(fields).toContain('form1098.lenderName');
      expect(fields).toContain('form1098.mortgageInterestReceived');
      expect(fields).toContain('form1098.outstandingMortgagePrincipal');
      expect(fields).toContain('form1098.loanOriginationDate');
      expect(fields).toContain('form1098.refundOfOverpaidInterest');
    }
  });
});

// ============================================================
// 16. Car loan interest with businessMilesDriven > totalMilesDriven
// ============================================================

describe('validateCarLoanInterest — business miles > total miles', () => {
  it('should return error about business miles exceeding total', () => {
    const result = validateCarLoanInterest({
      vehicleDescription: 'Test Car',
      annualLoanInterestPaid: 1000,
      totalMilesDriven: 10000,
      businessMilesDriven: 15000,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'carLoanInterest.businessMilesDriven');
      expect(err).toBeDefined();
      expect(err!.message).toContain('must not exceed totalMilesDriven');
    }
  });
});

// ============================================================
// 17. Car loan interest with negative annualLoanInterestPaid
// ============================================================

describe('validateCarLoanInterest — negative annualLoanInterestPaid', () => {
  it('should return "must not be negative"', () => {
    const result = validateCarLoanInterest({
      vehicleDescription: 'Test Car',
      annualLoanInterestPaid: -500,
      totalMilesDriven: 10000,
      businessMilesDriven: 5000,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'carLoanInterest.annualLoanInterestPaid');
      expect(err).toBeDefined();
      expect(err!.message).toBe('must not be negative');
    }
  });
});

// ============================================================
// 18. Home office with dedicatedOfficeSquareFootage > totalHomeSquareFootage
// ============================================================

describe('validateHomeOffice — office > home sq ft', () => {
  it('should return error about office exceeding total home', () => {
    const result = validateHomeOffice({
      totalHomeSquareFootage: 1000,
      dedicatedOfficeSquareFootage: 1500,
      method: 'simplified',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'homeOffice.dedicatedOfficeSquareFootage');
      expect(err).toBeDefined();
      expect(err!.message).toContain('must not exceed totalHomeSquareFootage');
    }
  });
});

// ============================================================
// 19. Home office with method 'regular' but no actualExpenses
// ============================================================

describe('validateHomeOffice — regular method without actualExpenses', () => {
  it('should return error about actualExpenses being required', () => {
    const result = validateHomeOffice({
      totalHomeSquareFootage: 2000,
      dedicatedOfficeSquareFootage: 200,
      method: 'regular',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'homeOffice.actualExpenses');
      expect(err).toBeDefined();
      expect(err!.message).toContain('required when method is regular');
    }
  });
});

// ============================================================
// 20. Small business with missing expense fields
// ============================================================

describe('validateSmallBusiness — missing expense fields', () => {
  it('should return errors for missing expense fields', () => {
    const result = validateSmallBusiness({
      businessName: 'My Biz',
      grossRevenue: 100000,
      expenses: {},
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const fields = result.errors.map(e => e.field);
      expect(fields).toContain('smallBusiness.expenses.advertising');
      expect(fields).toContain('smallBusiness.expenses.carAndTruck');
      expect(fields).toContain('smallBusiness.expenses.contractLabor');
      expect(fields).toContain('smallBusiness.expenses.insurance');
      expect(fields).toContain('smallBusiness.expenses.legalAndProfessional');
      expect(fields).toContain('smallBusiness.expenses.officeExpenses');
      expect(fields).toContain('smallBusiness.expenses.rentOrLease');
      expect(fields).toContain('smallBusiness.expenses.supplies');
      expect(fields).toContain('smallBusiness.expenses.taxesAndLicenses');
      expect(fields).toContain('smallBusiness.expenses.travel');
      expect(fields).toContain('smallBusiness.expenses.meals');
      expect(fields).toContain('smallBusiness.expenses.utilities');
      expect(fields).toContain('smallBusiness.expenses.other');
    }
  });
});

// ============================================================
// 21. Charitable contribution with missing organizationName
// ============================================================

describe('validateCharitableContributions — missing organizationName', () => {
  it('should return error for missing organizationName', () => {
    const result = validateCharitableContributions([
      { amount: 500, donationType: 'cash' },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const err = result.errors.find(e => e.field === 'charitableContributions[0].organizationName');
      expect(err).toBeDefined();
      expect(err!.message).toContain('is required');
    }
  });
});

// ============================================================
// 22. printInput round-trip
// ============================================================

describe('printInput / parseInput round-trip', () => {
  it('should produce equivalent result after printInput then parseInput', () => {
    const original = validTaxInput();
    const json = printInput(original);
    const result = parseInput(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.filingStatus).toBe(original.filingStatus);
      expect(result.value.state).toBe(original.state);
      expect(result.value.w2s).toEqual(original.w2s);
      expect(result.value.form1099s).toEqual(original.form1099s);
      expect(result.value.form1099Bs).toEqual(original.form1099Bs);
      expect(result.value.form1098s).toEqual(original.form1098s);
      expect(result.value.carLoanInterest).toEqual(original.carLoanInterest);
      expect(result.value.charitableContributions).toEqual(original.charitableContributions);
      expect(result.value.estimatedFederalPayments).toBe(original.estimatedFederalPayments);
      expect(result.value.estimatedStatePayments).toBe(original.estimatedStatePayments);
    }
  });
});

// ============================================================
// 23. Multiple errors accumulated
// ============================================================

describe('parseInput — multiple errors accumulated', () => {
  it('should return all errors at once for input with multiple issues', () => {
    const obj = {
      filingStatus: 'InvalidStatus',
      state: 'Narnia',
      w2s: [{ grossWages: -100 }],
      form1099s: [{ type: 'INVALID', amount: -50 }],
    };
    const result = parseInput(JSON.stringify(obj));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      // Should have errors for: filingStatus, state, w2 missing fields + negative, 1099 invalid type + negative
      expect(result.errors.length).toBeGreaterThanOrEqual(4);
      const fields = result.errors.map(e => e.field);
      expect(fields).toContain('filingStatus');
      expect(fields).toContain('state');
      // W2 errors
      expect(fields.some(f => f.startsWith('w2s[0]'))).toBe(true);
      // 1099 errors
      expect(fields.some(f => f.startsWith('form1099s[0]'))).toBe(true);
    }
  });
});
