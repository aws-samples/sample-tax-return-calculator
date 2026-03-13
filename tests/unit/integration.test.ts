import { describe, it, expect } from 'vitest';
import { calculateTax, generateReport } from '../../src/index';
import type { TaxInput } from '../../src/types';

/**
 * Integration tests for the full calculateTax pipeline.
 * Validates: Requirements 1.7, 3.1–3.7, 6.1–6.6, 7.1, 9.1–9.4, 10.1–10.6,
 *   11.1–11.6, 12.1–12.6, 13.1–13.7, 14.1–14.10, 15.1–15.10, 16.1–16.12
 */

function makeRealisticInput(): TaxInput {
  return {
    filingStatus: 'Single',
    state: 'California',
    w2s: [
      {
        employerName: 'Acme Corp',
        grossWages: 75000,
        federalTaxWithheld: 10000,
        stateTaxWithheld: 3000,
        socialSecurityWages: 75000,
        medicareWages: 75000,
      },
    ],
    form1099s: [
      { type: '1099-NEC', payerName: 'Freelance Client', amount: 25000 },
    ],
    form1099Bs: [
      {
        description: 'AAPL Stock',
        dateAcquired: '2024-06-01',
        dateSold: '2025-01-15',
        proceeds: 15000,
        costBasis: 12000,
        holdingPeriod: 'short-term',
      },
      {
        description: 'MSFT Stock',
        dateAcquired: '2022-03-01',
        dateSold: '2025-02-20',
        proceeds: 30000,
        costBasis: 20000,
        holdingPeriod: 'long-term',
      },
    ],
    form1098s: [
      {
        lenderName: 'First National Bank',
        mortgageInterestReceived: 12000,
        outstandingMortgagePrincipal: 400000,
        loanOriginationDate: '2020-05-01',
        refundOfOverpaidInterest: 0,
      },
    ],
    rentalProperties: [
      {
        propertyName: 'Downtown Condo',
        grossRentalIncome: 24000,
        mortgageInterest: 6000,
        propertyTaxes: 3000,
        insurance: 1200,
        repairs: 800,
        maintenance: 500,
        depreciation: 5000,
        propertyManagementFees: 2400,
        costBasis: 200000,
      },
    ],
    smallBusiness: {
      businessName: 'Side Hustle LLC',
      grossRevenue: 50000,
      expenses: {
        advertising: 1000,
        carAndTruck: 500,
        contractLabor: 3000,
        insurance: 600,
        legalAndProfessional: 800,
        officeExpenses: 400,
        rentOrLease: 0,
        supplies: 300,
        taxesAndLicenses: 200,
        travel: 1500,
        meals: 2000,
        utilities: 0,
        other: 500,
      },
    },
    homeOffice: {
      totalHomeSquareFootage: 1500,
      dedicatedOfficeSquareFootage: 200,
      method: 'simplified',
    },
    charitableContributions: [
      { organizationName: 'Red Cross', amount: 2000, donationType: 'cash' },
      { organizationName: 'Local Museum', amount: 800, donationType: 'property' },
    ],
    carLoanInterest: [
      {
        vehicleDescription: '2022 Honda Civic',
        annualLoanInterestPaid: 1800,
        totalMilesDriven: 15000,
        businessMilesDriven: 9000,
      },
    ],
    itemizedDeductions: {
      mortgageInterest: 0,
      saltTaxes: 8000,
      medicalExpenses: 1500,
      otherDeductions: 500,
    },
    credits: [
      { name: 'Education Credit', amount: 1000, refundable: false },
      { name: 'Earned Income Credit', amount: 500, refundable: true },
    ],
    estimatedFederalPayments: 2000,
    estimatedStatePayments: 500,
  };
}

describe('Integration: calculateTax full pipeline', () => {
  describe('realistic multi-source input', () => {
    const input = makeRealisticInput();
    const result = calculateTax(input);

    it('totalGross is positive and reasonable', () => {
      expect(result.incomeBreakdown.totalGross).toBeGreaterThan(0);
      // W-2 75k + 1099-NEC 25k + capital gains + rental + business = well over 100k
      expect(result.incomeBreakdown.totalGross).toBeGreaterThan(100000);
    });

    it('AGI is less than totalGross (above-the-line deductions applied)', () => {
      expect(result.agi).toBeLessThan(result.incomeBreakdown.totalGross);
    });

    it('taxableIncome is less than AGI (deductions applied)', () => {
      expect(result.taxableIncome).toBeLessThan(result.agi);
    });

    it('federal tax liability is positive', () => {
      expect(result.federalTax.liability).toBeGreaterThan(0);
    });

    it('state tax liability is positive (California graduated tax)', () => {
      expect(result.stateTax.liability).toBeGreaterThan(0);
    });

    it('effective tax rate is between 0 and 1', () => {
      expect(result.effectiveTaxRate).toBeGreaterThan(0);
      expect(result.effectiveTaxRate).toBeLessThan(1);
    });

    it('federal withholding matches W-2 federal withheld + estimated payments', () => {
      const expectedFederalWithholding = 10000 + 2000; // W-2 + estimated
      expect(result.federal.withholding).toBe(expectedFederalWithholding);
    });

    it('state withholding matches W-2 state withheld + estimated payments', () => {
      const expectedStateWithholding = 3000 + 500; // W-2 + estimated
      expect(result.state.withholding).toBe(expectedStateWithholding);
    });

    it('either refund > 0 or owed > 0 (not both) for federal', () => {
      const hasRefund = result.federal.refund > 0;
      const hasOwed = result.federal.owed > 0;
      expect(hasRefund !== hasOwed || (result.federal.refund === 0 && result.federal.owed === 0)).toBe(true);
    });

    it('either refund > 0 or owed > 0 (not both) for state', () => {
      const hasRefund = result.state.refund > 0;
      const hasOwed = result.state.owed > 0;
      expect(hasRefund !== hasOwed || (result.state.refund === 0 && result.state.owed === 0)).toBe(true);
    });

    it('capitalGains is defined (1099-B data present)', () => {
      expect(result.capitalGains).toBeDefined();
      expect(result.capitalGains!.netShortTerm).toBe(3000); // 15000 - 12000
      expect(result.capitalGains!.netLongTerm).toBe(10000); // 30000 - 20000
    });

    it('mortgageInterestDetails is defined (Form 1098 data present)', () => {
      expect(result.mortgageInterestDetails).toBeDefined();
      expect(result.mortgageInterestDetails!.length).toBe(1);
      expect(result.mortgageInterestDetails![0].lenderName).toBe('First National Bank');
    });

    it('charitableDetails is defined (charitable data present)', () => {
      expect(result.charitableDetails).toBeDefined();
      expect(result.charitableDetails!.deductibleCash).toBeGreaterThan(0);
    });

    it('selfEmploymentTax is defined (1099-NEC present)', () => {
      expect(result.selfEmploymentTax).toBeDefined();
      expect(result.selfEmploymentTax!.seTax).toBeGreaterThan(0);
      expect(result.selfEmploymentTax!.deductibleHalf).toBeCloseTo(result.selfEmploymentTax!.seTax / 2, 2);
    });

    it('homeOfficeDeduction is defined (home office data present)', () => {
      expect(result.homeOfficeDeduction).toBeDefined();
      expect(result.homeOfficeDeduction!.method).toBe('simplified');
      // 200 sqft * $5 = $1,000
      expect(result.homeOfficeDeduction!.amount).toBe(1000);
    });

    it('rentalDetails has entries', () => {
      expect(result.rentalDetails.length).toBeGreaterThan(0);
      expect(result.rentalDetails[0].propertyName).toBe('Downtown Condo');
    });

    it('scheduleCNetIncome is defined (small business present)', () => {
      expect(result.scheduleCNetIncome).toBeDefined();
    });

    it('bracket breakdown sums to federal liability', () => {
      const sum = result.federalTax.bracketBreakdown.reduce(
        (acc, b) => acc + b.taxForBracket, 0
      );
      expect(sum).toBeCloseTo(result.federalTax.liability, 2);
    });

    it('car loan interest details are defined', () => {
      expect(result.carLoanInterestDetails).toBeDefined();
      expect(result.carLoanInterestDetails!.length).toBe(1);
      // 9000/15000 = 60% business use
      expect(result.carLoanInterestDetails![0].businessUsePercentage).toBeCloseTo(0.6, 4);
    });
  });

  describe('edge case: zero income', () => {
    const zeroInput: TaxInput = {
      filingStatus: 'Single',
      state: 'California',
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
    };

    it('produces zero tax, zero refund, zero owed', () => {
      const result = calculateTax(zeroInput);
      expect(result.incomeBreakdown.totalGross).toBe(0);
      expect(result.agi).toBe(0);
      expect(result.taxableIncome).toBe(0);
      expect(result.federalTax.liability).toBe(0);
      expect(result.stateTax.liability).toBe(0);
      expect(result.federal.refund).toBe(0);
      expect(result.federal.owed).toBe(0);
      expect(result.state.refund).toBe(0);
      expect(result.state.owed).toBe(0);
      expect(result.effectiveTaxRate).toBe(0);
    });
  });

  describe('edge case: single W-2 only', () => {
    const singleW2Input: TaxInput = {
      filingStatus: 'Single',
      state: 'Texas',
      w2s: [
        {
          employerName: 'Simple Corp',
          grossWages: 60000,
          federalTaxWithheld: 8000,
          stateTaxWithheld: 0,
          socialSecurityWages: 60000,
          medicareWages: 60000,
        },
      ],
      form1099s: [],
      form1099Bs: [],
      form1098s: [],
      carLoanInterest: [],
      rentalProperties: [],
      charitableContributions: [],
      credits: [],
      estimatedFederalPayments: 0,
      estimatedStatePayments: 0,
    };

    it('computes basic tax correctly', () => {
      const result = calculateTax(singleW2Input);
      expect(result.incomeBreakdown.totalGross).toBe(60000);
      expect(result.incomeBreakdown.w2Wages).toBe(60000);
      expect(result.agi).toBe(60000); // no above-the-line deductions
      expect(result.taxableIncome).toBeLessThan(60000); // standard deduction applied
      expect(result.federalTax.liability).toBeGreaterThan(0);
      expect(result.stateTax.liability).toBe(0); // Texas has no income tax
      expect(result.federal.withholding).toBe(8000);
    });

    it('uses standard deduction for Single filer', () => {
      const result = calculateTax(singleW2Input);
      expect(result.deduction.type).toBe('standard');
      // 2025 standard deduction for Single = $15,000
      expect(result.deduction.amount).toBe(15000);
      expect(result.taxableIncome).toBe(60000 - 15000);
    });

    it('no optional details are present', () => {
      const result = calculateTax(singleW2Input);
      expect(result.capitalGains).toBeUndefined();
      expect(result.mortgageInterestDetails).toBeUndefined();
      expect(result.charitableDetails).toBeUndefined();
      expect(result.selfEmploymentTax).toBeUndefined();
      expect(result.homeOfficeDeduction).toBeUndefined();
      expect(result.scheduleCNetIncome).toBeUndefined();
      expect(result.carLoanInterestDetails).toBeUndefined();
    });
  });

  describe('generateReport with TaxResult', () => {
    it('produces a report with sections from realistic input', () => {
      const input = makeRealisticInput();
      const result = calculateTax(input);
      const report = generateReport(result);

      expect(report.sections).toBeDefined();
      expect(report.sections.length).toBeGreaterThan(0);

      const sectionTitles = report.sections.map(s => s.title);

      // Core sections should be present
      expect(sectionTitles).toContain('Income Summary');
      expect(sectionTitles).toContain('Deductions');
      expect(sectionTitles).toContain('Federal Tax');
      expect(sectionTitles).toContain('State Tax');

      // Each section should have lines
      for (const section of report.sections) {
        expect(section.lines.length).toBeGreaterThan(0);
        for (const line of section.lines) {
          expect(line.label).toBeTruthy();
          expect(line.value).toBeTruthy();
        }
      }
    });
  });
});
