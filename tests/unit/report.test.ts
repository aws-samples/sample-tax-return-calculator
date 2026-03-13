import { describe, it, expect } from 'vitest';
import { formatCurrency, formatPercent, generateReport } from '../../src/report';
import type {
  TaxInput,
  TaxResult,
  IncomeBreakdown,
  BracketLine,
  RentalResult,
} from '../../src/types';

// ============================================================
// Helper: build a minimal TaxInput
// ============================================================

function minimalInput(overrides: Partial<TaxInput> = {}): TaxInput {
  return {
    filingStatus: 'Single',
    state: 'Texas',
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

// ============================================================
// Helper: build a minimal TaxResult
// ============================================================

function minimalResult(overrides: Partial<TaxResult> = {}): TaxResult {
  const input = overrides.input ?? minimalInput();
  const bracketBreakdown: BracketLine[] = [
    { bracketMin: 0, bracketMax: 11925, rate: 0.10, taxableInBracket: 5000, taxForBracket: 500 },
  ];
  return {
    input,
    incomeBreakdown: {
      w2Wages: 0, nec1099: 0, int1099: 0, div1099: 0, misc1099: 0,
      shortTermCapitalGains: 0, longTermCapitalGains: 0,
      netRentalIncome: 0, netBusinessIncome: 0, totalGross: 50000,
    },
    rentalDetails: [],
    agi: 45000,
    deduction: { type: 'standard', amount: 15000, details: { standardDeductionAmount: 15000 } },
    taxableIncome: 30000,
    federalTax: { liability: 3400, bracketBreakdown, marginalRate: 0.12 },
    creditsApplied: { adjustedLiability: 3400, refundableCreditsExcess: 0 },
    stateTax: { liability: 0 },
    effectiveTaxRate: 0.068,
    federal: { withholding: 5000, refund: 1600, owed: 0 },
    state: { withholding: 0, refund: 0, owed: 0 },
    standardDeductionInfoMessages: [],
    ...overrides,
  };
}


// ============================================================
// formatCurrency tests
// ============================================================

describe('formatCurrency', () => {
  it('formats a positive number with commas and two decimals', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('$0.00');
  });

  it('formats a negative number with -$ prefix', () => {
    expect(formatCurrency(-500)).toBe('-$500.00');
  });

  it('formats a large number with commas', () => {
    expect(formatCurrency(1234567.89)).toBe('$1,234,567.89');
  });

  it('rounds to two decimal places', () => {
    expect(formatCurrency(99.999)).toBe('$100.00');
  });
});

// ============================================================
// formatPercent tests
// ============================================================

describe('formatPercent', () => {
  it('formats a decimal rate as percentage', () => {
    expect(formatPercent(0.2456)).toBe('24.56%');
  });

  it('formats zero', () => {
    expect(formatPercent(0)).toBe('0.00%');
  });

  it('formats 100%', () => {
    expect(formatPercent(1)).toBe('100.00%');
  });

  it('formats a small rate', () => {
    expect(formatPercent(0.005)).toBe('0.50%');
  });
});

// ============================================================
// generateReport tests
// ============================================================

const REQUIRED_SECTIONS = [
  'Income Summary',
  'Income Breakdown',
  'Adjusted Gross Income',
  'Deductions',
  'Taxable Income',
  'Federal Tax Bracket Breakdown',
  'Federal Tax',
  'State Tax',
  'Credits',
  'Withholdings',
  'Tax Rates',
  'Federal Refund/Owed',
  'State Refund/Owed',
];

describe('generateReport', () => {
  it('includes all required sections for a minimal TaxResult', () => {
    const report = generateReport(minimalResult());
    const titles = report.sections.map((s) => s.title);
    for (const required of REQUIRED_SECTIONS) {
      expect(titles).toContain(required);
    }
  });

  it('includes Rental Property Breakdown when rental data is present', () => {
    const rental: RentalResult = {
      propertyName: 'Unit A',
      grossIncome: 24000,
      totalExpenses: 10000,
      depreciation: 5000,
      netIncome: 9000,
    };
    const report = generateReport(minimalResult({ rentalDetails: [rental] }));
    const titles = report.sections.map((s) => s.title);
    expect(titles).toContain('Rental Property Breakdown');

    const section = report.sections.find((s) => s.title === 'Rental Property Breakdown')!;
    const labels = section.lines.map((l) => l.label);
    expect(labels).toContain('Unit A — Gross Income');
    expect(labels).toContain('Unit A — Net Income');
  });

  it('includes Schedule C Summary when small business data is present', () => {
    const input = minimalInput({
      smallBusiness: {
        businessName: 'My Biz',
        grossRevenue: 100000,
        expenses: {
          advertising: 0, carAndTruck: 0, contractLabor: 0, insurance: 0,
          legalAndProfessional: 0, officeExpenses: 0, rentOrLease: 0, supplies: 0,
          taxesAndLicenses: 0, travel: 0, meals: 0, utilities: 0, other: 0,
        },
      },
    });
    const report = generateReport(minimalResult({ input, scheduleCNetIncome: 80000 }));
    const titles = report.sections.map((s) => s.title);
    expect(titles).toContain('Schedule C Summary');

    const section = report.sections.find((s) => s.title === 'Schedule C Summary')!;
    const labels = section.lines.map((l) => l.label);
    expect(labels).toContain('Gross Revenue');
    expect(labels).toContain('Net Business Income');
  });

  it('includes Charitable Donations when charitable data is present', () => {
    const input = minimalInput({
      charitableContributions: [
        { organizationName: 'Red Cross', amount: 500, donationType: 'cash' },
      ],
    });
    const report = generateReport(
      minimalResult({
        input,
        charitableDetails: { deductibleCash: 500, deductibleProperty: 0, form8283Required: [] },
      }),
    );
    const titles = report.sections.map((s) => s.title);
    expect(titles).toContain('Charitable Donations');

    const section = report.sections.find((s) => s.title === 'Charitable Donations')!;
    const labels = section.lines.map((l) => l.label);
    expect(labels).toContain('Red Cross (cash)');
  });

  it('includes Home Office Deduction when home office data is present', () => {
    const report = generateReport(
      minimalResult({ homeOfficeDeduction: { method: 'simplified', amount: 1500 } }),
    );
    const titles = report.sections.map((s) => s.title);
    expect(titles).toContain('Home Office Deduction');

    const section = report.sections.find((s) => s.title === 'Home Office Deduction')!;
    expect(section.lines.find((l) => l.label === 'Method')?.value).toBe('simplified');
    expect(section.lines.find((l) => l.label === 'Deduction Amount')?.value).toBe('$1,500.00');
  });

  it('includes Schedule D Summary when 1099-B data is present', () => {
    const report = generateReport(
      minimalResult({
        capitalGains: {
          shortTermGains: 2000, shortTermLosses: 500,
          longTermGains: 5000, longTermLosses: 0,
          netShortTerm: 1500, netLongTerm: 5000,
          netCapitalGain: 6500, allowableDeduction: 0,
          carryforward: 0, longTermTax: 750, longTermTaxRate: 0.15,
        },
      }),
    );
    const titles = report.sections.map((s) => s.title);
    expect(titles).toContain('Schedule D Summary');

    const section = report.sections.find((s) => s.title === 'Schedule D Summary')!;
    const labels = section.lines.map((l) => l.label);
    expect(labels).toContain('Total Short-Term Gains/Losses');
    expect(labels).toContain('Net Capital Gain/Loss');
    expect(labels).toContain('Capital Gains Tax');
  });

  it('includes Mortgage Interest Summary when Form 1098 data is present', () => {
    const report = generateReport(
      minimalResult({
        mortgageInterestDetails: [
          {
            lenderName: 'First Bank',
            interestPaid: 12000,
            qualifiedDebtLimit: 750000,
            outstandingPrincipal: 400000,
            deductibleInterest: 12000,
          },
        ],
      }),
    );
    const titles = report.sections.map((s) => s.title);
    expect(titles).toContain('Mortgage Interest Summary');

    const section = report.sections.find((s) => s.title === 'Mortgage Interest Summary')!;
    const labels = section.lines.map((l) => l.label);
    expect(labels).toContain('First Bank — Interest Paid');
    expect(labels).toContain('First Bank — Deductible Interest');
  });

  it('does not include conditional sections when data is absent', () => {
    const report = generateReport(minimalResult());
    const titles = report.sections.map((s) => s.title);
    expect(titles).not.toContain('Rental Property Breakdown');
    expect(titles).not.toContain('Schedule C Summary');
    expect(titles).not.toContain('Charitable Donations');
    expect(titles).not.toContain('Home Office Deduction');
    expect(titles).not.toContain('Schedule D Summary');
    expect(titles).not.toContain('Mortgage Interest Summary');
  });
});
