import { describe, it, expect } from 'vitest';
import { aggregateGrossIncome } from '../../src/income';
import type { TaxInput } from '../../src/types';

/** Helper to create a minimal TaxInput with overrides */
function makeTaxInput(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    filingStatus: 'Single',
    state: 'TX',
    w2s: [],
    form1099s: [],
    form1099Bs: [],
    form1098s: [],
    carLoanInterest: [],
    rentalProperties: [],
    charitableContributions: [],
    credits: [],
    estimatedFederalPayments: 0,
    estimatedStatePayments: 0,
    ...overrides,
  };
}

describe('aggregateGrossIncome', () => {
  it('returns all zeros for empty input', () => {
    const result = aggregateGrossIncome(makeTaxInput());
    expect(result.totalGross).toBe(0);
    expect(result.w2Wages).toBe(0);
    expect(result.nec1099).toBe(0);
  });

  it('aggregates a single W-2', () => {
    const input = makeTaxInput({
      w2s: [{
        employerName: 'Acme Corp',
        grossWages: 75000,
        federalTaxWithheld: 10000,
        stateTaxWithheld: 3000,
        socialSecurityWages: 75000,
        medicareWages: 75000,
      }],
    });
    const result = aggregateGrossIncome(input);
    expect(result.w2Wages).toBe(75000);
    expect(result.totalGross).toBe(75000);
  });

  it('aggregates W-2 + 1099-NEC', () => {
    const input = makeTaxInput({
      w2s: [{
        employerName: 'Acme Corp',
        grossWages: 50000,
        federalTaxWithheld: 5000,
        stateTaxWithheld: 2000,
        socialSecurityWages: 50000,
        medicareWages: 50000,
      }],
      form1099s: [{
        type: '1099-NEC',
        payerName: 'Client A',
        amount: 20000,
      }],
    });
    const result = aggregateGrossIncome(input);
    expect(result.w2Wages).toBe(50000);
    expect(result.nec1099).toBe(20000);
    expect(result.totalGross).toBe(70000);
  });

  it('aggregates multiple 1099 types', () => {
    const input = makeTaxInput({
      form1099s: [
        { type: '1099-NEC', payerName: 'A', amount: 10000 },
        { type: '1099-INT', payerName: 'B', amount: 500 },
        { type: '1099-DIV', payerName: 'C', amount: 1200 },
        { type: '1099-MISC', payerName: 'D', amount: 3000 },
      ],
    });
    const result = aggregateGrossIncome(input);
    expect(result.nec1099).toBe(10000);
    expect(result.int1099).toBe(500);
    expect(result.div1099).toBe(1200);
    expect(result.misc1099).toBe(3000);
    expect(result.totalGross).toBe(14700);
  });

  it('includes rental income', () => {
    const input = makeTaxInput({
      rentalProperties: [{
        propertyName: 'Unit A',
        grossRentalIncome: 24000,
        mortgageInterest: 6000,
        propertyTaxes: 3000,
        insurance: 1200,
        repairs: 500,
        maintenance: 300,
        depreciation: 2000,
        propertyManagementFees: 0,
        costBasis: 200000,
      }],
    });
    const result = aggregateGrossIncome(input);
    // net = 24000 - (6000+3000+1200+500+300+2000+0) = 11000
    expect(result.netRentalIncome).toBe(11000);
    expect(result.totalGross).toBe(11000);
  });

  it('includes business income', () => {
    const input = makeTaxInput({
      smallBusiness: {
        businessName: 'My Biz',
        grossRevenue: 80000,
        expenses: {
          advertising: 1000,
          carAndTruck: 0,
          contractLabor: 5000,
          insurance: 2000,
          legalAndProfessional: 0,
          officeExpenses: 500,
          rentOrLease: 12000,
          supplies: 300,
          taxesAndLicenses: 0,
          travel: 0,
          meals: 2000, // 50% deductible = 1000
          utilities: 600,
          other: 0,
        },
      },
    });
    const result = aggregateGrossIncome(input);
    // net = 80000 - (1000+0+5000+2000+0+500+12000+300+0+0+1000+600+0) = 57600
    expect(result.netBusinessIncome).toBe(57600);
    expect(result.totalGross).toBe(57600);
  });

  it('includes positive capital gains only', () => {
    const input = makeTaxInput({
      form1099Bs: [
        {
          description: 'AAPL',
          dateAcquired: '2023-01-01',
          dateSold: '2025-06-01',
          proceeds: 15000,
          costBasis: 10000,
          holdingPeriod: 'long-term',
        },
      ],
    });
    const result = aggregateGrossIncome(input);
    expect(result.longTermCapitalGains).toBe(5000);
    expect(result.totalGross).toBe(5000);
  });

  it('does not include negative capital gains in gross income', () => {
    const input = makeTaxInput({
      form1099Bs: [
        {
          description: 'TSLA',
          dateAcquired: '2024-06-01',
          dateSold: '2025-01-01',
          proceeds: 5000,
          costBasis: 8000,
          holdingPeriod: 'short-term',
        },
      ],
    });
    const result = aggregateGrossIncome(input);
    expect(result.shortTermCapitalGains).toBe(0); // negative clamped to 0
    expect(result.totalGross).toBe(0);
  });
});
