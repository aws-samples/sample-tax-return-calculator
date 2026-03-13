import fc from 'fast-check';
import type {
  FilingStatus,
  W2Data,
  Form1099Data,
  Form1099BData,
  Form1098Data,
  CarLoanInterestData,
  RentalPropertyData,
  SmallBusinessData,
  BusinessExpenses,
  HomeOfficeData,
  CharitableContribution,
  ItemizedDeductions,
  TaxCredit,
  TaxInput,
} from '../../src/types';
import { stateTaxConfigs } from '../../src/state-tax-config';

const VALID_FILING_STATUSES: FilingStatus[] = [
  'Single',
  'Married Filing Jointly',
  'Married Filing Separately',
  'Head of Household',
  'Qualifying Surviving Spouse',
];

const VALID_STATES = Object.keys(stateTaxConfigs);

// ============================================================
// Primitive helpers
// ============================================================

const arbNonNegNum = () => fc.double({ min: 0, max: 1_000_000, noNaN: true, noDefaultInfinity: true });
const arbPositiveNum = () => fc.double({ min: 0.01, max: 1_000_000, noNaN: true, noDefaultInfinity: true });
const arbISODate = () =>
  fc.integer({ min: 1990, max: 2025 }).chain((year) =>
    fc.integer({ min: 1, max: 12 }).chain((month) =>
      fc.integer({ min: 1, max: 28 }).map((day) => {
        const m = String(month).padStart(2, '0');
        const d = String(day).padStart(2, '0');
        return `${year}-${m}-${d}`;
      }),
    ),
  );
const arbName = () =>
  fc.array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz '.split('')), { minLength: 1, maxLength: 20 }).map((chars) => chars.join(''));

// ============================================================
// Generators
// ============================================================

export const arbFilingStatus: fc.Arbitrary<FilingStatus> = fc.constantFrom(...VALID_FILING_STATUSES);

export const arbState: fc.Arbitrary<string> = fc.constantFrom(...VALID_STATES);

export const arbW2: fc.Arbitrary<W2Data> = fc.record({
  employerName: arbName(),
  grossWages: arbNonNegNum(),
  federalTaxWithheld: arbNonNegNum(),
  stateTaxWithheld: arbNonNegNum(),
  socialSecurityWages: arbNonNegNum(),
  medicareWages: arbNonNegNum(),
});

export const arbForm1099: fc.Arbitrary<Form1099Data> = fc.record({
  type: fc.constantFrom('1099-NEC' as const, '1099-INT' as const, '1099-DIV' as const, '1099-MISC' as const),
  payerName: arbName(),
  amount: arbNonNegNum(),
});

export const arbForm1099B: fc.Arbitrary<Form1099BData> = fc.record({
  description: arbName(),
  dateAcquired: arbISODate(),
  dateSold: arbISODate(),
  proceeds: arbNonNegNum(),
  costBasis: fc.double({ min: -500_000, max: 1_000_000, noNaN: true, noDefaultInfinity: true }).map(v => (Object.is(v, -0) ? 0 : v)),
  holdingPeriod: fc.constantFrom('short-term' as const, 'long-term' as const),
});

export const arbForm1098: fc.Arbitrary<Form1098Data> = fc.record({
  lenderName: arbName(),
  mortgageInterestReceived: arbNonNegNum(),
  outstandingMortgagePrincipal: arbPositiveNum(),
  loanOriginationDate: arbISODate(),
  refundOfOverpaidInterest: arbNonNegNum(),
});

export const arbCarLoanInterest: fc.Arbitrary<CarLoanInterestData> = arbNonNegNum().chain((totalMiles) =>
  fc.record({
    vehicleDescription: arbName(),
    annualLoanInterestPaid: arbNonNegNum(),
    totalMilesDriven: fc.constant(totalMiles),
    businessMilesDriven: fc.double({ min: 0, max: totalMiles, noNaN: true, noDefaultInfinity: true }),
  }),
);

export const arbRentalProperty: fc.Arbitrary<RentalPropertyData> = fc.record({
  propertyName: arbName(),
  grossRentalIncome: arbNonNegNum(),
  mortgageInterest: arbNonNegNum(),
  propertyTaxes: arbNonNegNum(),
  insurance: arbNonNegNum(),
  repairs: arbNonNegNum(),
  maintenance: arbNonNegNum(),
  depreciation: arbNonNegNum(),
  propertyManagementFees: arbNonNegNum(),
  costBasis: arbPositiveNum(),
});

const arbBusinessExpenses: fc.Arbitrary<BusinessExpenses> = fc.record({
  advertising: arbNonNegNum(),
  carAndTruck: arbNonNegNum(),
  contractLabor: arbNonNegNum(),
  insurance: arbNonNegNum(),
  legalAndProfessional: arbNonNegNum(),
  officeExpenses: arbNonNegNum(),
  rentOrLease: arbNonNegNum(),
  supplies: arbNonNegNum(),
  taxesAndLicenses: arbNonNegNum(),
  travel: arbNonNegNum(),
  meals: arbNonNegNum(),
  utilities: arbNonNegNum(),
  other: arbNonNegNum(),
});

export const arbSmallBusiness: fc.Arbitrary<SmallBusinessData> = fc.record({
  businessName: arbName(),
  grossRevenue: arbNonNegNum(),
  expenses: arbBusinessExpenses,
});

export const arbHomeOffice: fc.Arbitrary<HomeOfficeData> = arbNonNegNum().chain((totalSqFt) => {
  const totalHome = Math.max(totalSqFt, 1); // ensure > 0
  return fc.record({
    totalHomeSquareFootage: fc.constant(totalHome),
    dedicatedOfficeSquareFootage: fc.double({ min: 0, max: totalHome, noNaN: true, noDefaultInfinity: true }),
    method: fc.constantFrom('simplified' as const, 'regular' as const),
    actualExpenses: fc.record({
      mortgageInterestOrRent: arbNonNegNum(),
      insurance: arbNonNegNum(),
      utilities: arbNonNegNum(),
      repairs: arbNonNegNum(),
      depreciation: arbNonNegNum(),
    }),
  });
});

export const arbCharitableContribution: fc.Arbitrary<CharitableContribution> = fc.record({
  organizationName: arbName(),
  amount: arbNonNegNum(),
  donationType: fc.constantFrom('cash' as const, 'property' as const, 'securities' as const),
});

export const arbItemizedDeductions: fc.Arbitrary<ItemizedDeductions> = fc.record({
  mortgageInterest: arbNonNegNum(),
  saltTaxes: arbNonNegNum(),
  medicalExpenses: arbNonNegNum(),
  otherDeductions: arbNonNegNum(),
});

export const arbTaxCredit: fc.Arbitrary<TaxCredit> = fc.record({
  name: arbName(),
  amount: arbNonNegNum(),
  refundable: fc.boolean(),
});

export const arbTaxInput: fc.Arbitrary<TaxInput> = fc.record({
  filingStatus: arbFilingStatus,
  state: arbState,
  w2s: fc.array(arbW2, { maxLength: 3 }),
  form1099s: fc.array(arbForm1099, { maxLength: 3 }),
  form1099Bs: fc.array(arbForm1099B, { maxLength: 3 }),
  form1098s: fc.array(arbForm1098, { maxLength: 3 }),
  carLoanInterest: fc.array(arbCarLoanInterest, { maxLength: 3 }),
  rentalProperties: fc.array(arbRentalProperty, { maxLength: 3 }),
  smallBusiness: fc.option(arbSmallBusiness, { nil: undefined }),
  homeOffice: fc.option(arbHomeOffice, { nil: undefined }),
  charitableContributions: fc.array(arbCharitableContribution, { maxLength: 3 }),
  itemizedDeductions: fc.option(arbItemizedDeductions, { nil: undefined }),
  credits: fc.array(arbTaxCredit, { maxLength: 3 }),
  estimatedFederalPayments: arbNonNegNum(),
  estimatedStatePayments: arbNonNegNum(),
});

export const arbInvalidFilingStatus: fc.Arbitrary<string> = fc
  .string({ minLength: 1 })
  .filter((s) => !VALID_FILING_STATUSES.includes(s as FilingStatus));

export const arbInvalidState: fc.Arbitrary<string> = fc
  .string({ minLength: 1 })
  .filter((s) => !VALID_STATES.includes(s));
