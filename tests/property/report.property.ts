import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  arbTaxInput,
  arbForm1099B,
  arbForm1098,
} from './generators';
import { generateReport, formatCurrency, formatPercent } from '../../src/report';
import type {
  TaxInput,
  TaxResult,
  IncomeBreakdown,
  BracketLine,
  CapitalGainsResult,
  MortgageDeductionResult,
  RentalResult,
  CarLoanDeductionResult,
} from '../../src/types';

// ============================================================
// Helper: build a minimal TaxResult from a TaxInput
// Since calculateTax is not yet wired, we construct a plausible
// TaxResult with all required fields populated.
// ============================================================

function buildTaxResult(input: TaxInput): TaxResult {
  const incomeBreakdown: IncomeBreakdown = {
    w2Wages: input.w2s.reduce((s, w) => s + w.grossWages, 0),
    nec1099: input.form1099s.filter((f) => f.type === '1099-NEC').reduce((s, f) => s + f.amount, 0),
    int1099: input.form1099s.filter((f) => f.type === '1099-INT').reduce((s, f) => s + f.amount, 0),
    div1099: input.form1099s.filter((f) => f.type === '1099-DIV').reduce((s, f) => s + f.amount, 0),
    misc1099: input.form1099s.filter((f) => f.type === '1099-MISC').reduce((s, f) => s + f.amount, 0),
    shortTermCapitalGains: 0,
    longTermCapitalGains: 0,
    netRentalIncome: 0,
    netBusinessIncome: 0,
    totalGross: 0,
  };
  incomeBreakdown.totalGross =
    incomeBreakdown.w2Wages +
    incomeBreakdown.nec1099 +
    incomeBreakdown.int1099 +
    incomeBreakdown.div1099 +
    incomeBreakdown.misc1099;

  const rentalDetails: RentalResult[] = input.rentalProperties.map((r) => ({
    propertyName: r.propertyName,
    grossIncome: r.grossRentalIncome,
    totalExpenses: r.mortgageInterest + r.propertyTaxes + r.insurance + r.repairs + r.maintenance + r.propertyManagementFees,
    depreciation: r.depreciation,
    netIncome: r.grossRentalIncome - (r.mortgageInterest + r.propertyTaxes + r.insurance + r.repairs + r.maintenance + r.depreciation + r.propertyManagementFees),
  }));

  const bracketBreakdown: BracketLine[] = [
    { bracketMin: 0, bracketMax: 11925, rate: 0.10, taxableInBracket: 11925, taxForBracket: 1192.5 },
  ];

  let capitalGains: CapitalGainsResult | undefined;
  if (input.form1099Bs.length > 0) {
    capitalGains = {
      shortTermGains: 1000,
      shortTermLosses: 0,
      longTermGains: 2000,
      longTermLosses: 0,
      netShortTerm: 1000,
      netLongTerm: 2000,
      netCapitalGain: 3000,
      allowableDeduction: 0,
      carryforward: 0,
      longTermTax: 300,
      longTermTaxRate: 0.15,
    };
  }

  let mortgageInterestDetails: MortgageDeductionResult[] | undefined;
  if (input.form1098s.length > 0) {
    mortgageInterestDetails = input.form1098s.map((m) => ({
      lenderName: m.lenderName,
      interestPaid: m.mortgageInterestReceived,
      qualifiedDebtLimit: 750000,
      outstandingPrincipal: m.outstandingMortgagePrincipal,
      deductibleInterest: m.mortgageInterestReceived,
    }));
  }

  let carLoanInterestDetails: CarLoanDeductionResult[] | undefined;
  if (input.carLoanInterest.length > 0) {
    carLoanInterestDetails = input.carLoanInterest.map((c) => ({
      vehicleDescription: c.vehicleDescription,
      annualInterest: c.annualLoanInterestPaid,
      businessUsePercentage: c.totalMilesDriven > 0 ? c.businessMilesDriven / c.totalMilesDriven : 0,
      deductibleInterest: c.totalMilesDriven > 0 ? c.annualLoanInterestPaid * (c.businessMilesDriven / c.totalMilesDriven) : 0,
      routedTo: input.smallBusiness ? 'scheduleC' as const : 'itemized' as const,
    }));
  }

  const result: TaxResult = {
    input,
    incomeBreakdown,
    rentalDetails,
    scheduleCNetIncome: input.smallBusiness ? input.smallBusiness.grossRevenue * 0.8 : undefined,
    homeOfficeDeduction: input.homeOffice ? { method: input.homeOffice.method, amount: 500 } : undefined,
    capitalGains,
    mortgageInterestDetails,
    carLoanInterestDetails,
    selfEmploymentTax: incomeBreakdown.nec1099 > 0 ? { seTax: 1000, deductibleHalf: 500 } : undefined,
    agi: incomeBreakdown.totalGross * 0.9,
    deduction: {
      type: 'standard',
      amount: 15000,
      details: { standardDeductionAmount: 15000 },
    },
    taxableIncome: Math.max(0, incomeBreakdown.totalGross * 0.9 - 15000),
    federalTax: { liability: 5000, bracketBreakdown, marginalRate: 0.22 },
    creditsApplied: { adjustedLiability: 4500, refundableCreditsExcess: 0 },
    stateTax: { liability: 2000 },
    effectiveTaxRate: 0.15,
    federal: { withholding: 6000, refund: 1000, owed: 0 },
    state: { withholding: 2500, refund: 500, owed: 0 },
    charitableDetails: input.charitableContributions.length > 0
      ? { deductibleCash: 100, deductibleProperty: 50, form8283Required: [] }
      : undefined,
    standardDeductionInfoMessages: [],
  };

  return result;
}


// ============================================================
// Required section titles that must always be present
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

describe('Report property tests', () => {
  // Feature: tax-return-calculator, Property 19: Report contains all required fields
  // **Validates: Requirements 7.1, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9**
  it('Property 19: Report contains all required fields', () => {
    fc.assert(
      fc.property(arbTaxInput, (input) => {
        const result = buildTaxResult(input);
        const report = generateReport(result);
        const titles = report.sections.map((s) => s.title);

        // All required sections must be present
        for (const required of REQUIRED_SECTIONS) {
          expect(titles).toContain(required);
        }

        // Conditional sections: rental
        if (input.rentalProperties.length > 0) {
          expect(titles).toContain('Rental Property Breakdown');
        }

        // Conditional sections: small business
        if (input.smallBusiness) {
          expect(titles).toContain('Schedule C Summary');
        }

        // Conditional sections: charitable contributions
        if (input.charitableContributions.length > 0) {
          expect(titles).toContain('Charitable Donations');
        }

        // Conditional sections: home office
        if (input.homeOffice) {
          expect(titles).toContain('Home Office Deduction');
        }

        // Conditional sections: capital gains (1099-B)
        if (input.form1099Bs.length > 0) {
          expect(titles).toContain('Schedule D Summary');
        }

        // Conditional sections: mortgage interest (Form 1098)
        if (input.form1098s.length > 0) {
          expect(titles).toContain('Mortgage Interest Summary');
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: tax-return-calculator, Property 20: Currency and percentage formatting
  // **Validates: Requirements 7.2, 7.3**
  it('Property 20: formatCurrency produces $X,XXX.XX pattern', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1_000_000_000, max: 1_000_000_000, noNaN: true, noDefaultInfinity: true }),
        (amount) => {
          const formatted = formatCurrency(amount);

          // Must start with $ (or -$ for negatives)
          if (amount < 0) {
            expect(formatted).toMatch(/^-\$/);
          } else {
            expect(formatted).toMatch(/^\$/);
          }

          // Must end with exactly two decimal places
          expect(formatted).toMatch(/\.\d{2}$/);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Property 20: formatPercent produces XX.XX% pattern', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -10, max: 10, noNaN: true, noDefaultInfinity: true }),
        (rate) => {
          const formatted = formatPercent(rate);

          // Must end with %
          expect(formatted).toMatch(/%$/);

          // Must have exactly two decimal places before %
          expect(formatted).toMatch(/\d+\.\d{2}%$/);
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: tax-return-calculator, Property 42: Report includes Schedule D summary when 1099-B data present
  // **Validates: Requirements 7.10**
  it('Property 42: Report includes Schedule D summary when 1099-B data present', () => {
    fc.assert(
      fc.property(
        arbTaxInput.filter((input) => input.form1099Bs.length > 0),
        (input) => {
          const result = buildTaxResult(input);
          const report = generateReport(result);
          const titles = report.sections.map((s) => s.title);

          expect(titles).toContain('Schedule D Summary');

          const scheduleD = report.sections.find((s) => s.title === 'Schedule D Summary')!;
          const labels = scheduleD.lines.map((l) => l.label);

          // Must include required Schedule D fields
          expect(labels).toContain('Total Short-Term Gains/Losses');
          expect(labels).toContain('Total Long-Term Gains/Losses');
          expect(labels).toContain('Net Capital Gain/Loss');
          expect(labels).toContain('Capital Gains Tax');
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: tax-return-calculator, Property 43: Report includes mortgage interest summary when Form 1098 data present
  // **Validates: Requirements 7.11**
  it('Property 43: Report includes mortgage interest summary when Form 1098 data present', () => {
    fc.assert(
      fc.property(
        arbTaxInput.filter((input) => input.form1098s.length > 0),
        (input) => {
          const result = buildTaxResult(input);
          const report = generateReport(result);
          const titles = report.sections.map((s) => s.title);

          expect(titles).toContain('Mortgage Interest Summary');

          const mortgageSection = report.sections.find((s) => s.title === 'Mortgage Interest Summary')!;
          const labels = mortgageSection.lines.map((l) => l.label);

          // Each mortgage must have interest paid, qualified debt limit, and deductible interest
          for (const m of input.form1098s) {
            expect(labels).toContain(`${m.lenderName} — Interest Paid`);
            expect(labels).toContain(`${m.lenderName} — Qualified Debt Limit`);
            expect(labels).toContain(`${m.lenderName} — Deductible Interest`);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
