// ============================================================
// Core Input Types
// ============================================================

export type FilingStatus =
  | 'Single'
  | 'Married Filing Jointly'
  | 'Married Filing Separately'
  | 'Head of Household'
  | 'Qualifying Surviving Spouse';

export interface TaxInput {
  filingStatus: FilingStatus;
  state: string;
  w2s: W2Data[];
  form1099s: Form1099Data[];
  form1099Bs: Form1099BData[];
  form1098s: Form1098Data[];
  carLoanInterest: CarLoanInterestData[];
  rentalProperties: RentalPropertyData[];
  smallBusiness?: SmallBusinessData;
  homeOffice?: HomeOfficeData;
  charitableContributions: CharitableContribution[];
  itemizedDeductions?: ItemizedDeductions;
  credits: TaxCredit[];
  estimatedFederalPayments: number;
  estimatedStatePayments: number;
}

export interface W2Data {
  employerName: string;
  grossWages: number;
  federalTaxWithheld: number;
  stateTaxWithheld: number;
  socialSecurityWages: number;
  medicareWages: number;
}

export interface Form1099Data {
  type: '1099-NEC' | '1099-INT' | '1099-DIV' | '1099-MISC';
  payerName: string;
  amount: number;
}

export interface Form1099BData {
  description: string;          // security name or description
  dateAcquired: string;         // ISO date string
  dateSold: string;             // ISO date string
  proceeds: number;
  costBasis: number;
  holdingPeriod: 'short-term' | 'long-term';  // derived or provided
}

export interface Form1098Data {
  lenderName: string;
  mortgageInterestReceived: number;
  outstandingMortgagePrincipal: number;
  loanOriginationDate: string;  // ISO date string
  refundOfOverpaidInterest: number;
}

export interface CarLoanInterestData {
  vehicleDescription: string;
  annualLoanInterestPaid: number;
  totalMilesDriven: number;
  businessMilesDriven: number;
}

export interface RentalPropertyData {
  propertyName: string;
  grossRentalIncome: number;
  mortgageInterest: number;
  propertyTaxes: number;
  insurance: number;
  repairs: number;
  maintenance: number;
  depreciation: number;
  propertyManagementFees: number;
  costBasis: number; // for depreciation cap validation
}

export interface SmallBusinessData {
  businessName: string;
  grossRevenue: number;
  expenses: BusinessExpenses;
}

export interface BusinessExpenses {
  advertising: number;
  carAndTruck: number;
  contractLabor: number;
  insurance: number;
  legalAndProfessional: number;
  officeExpenses: number;
  rentOrLease: number;
  supplies: number;
  taxesAndLicenses: number;
  travel: number;
  meals: number;       // stored at full amount; 50% applied during computation
  utilities: number;
  other: number;
}

export interface HomeOfficeData {
  totalHomeSquareFootage: number;
  dedicatedOfficeSquareFootage: number;
  method: 'simplified' | 'regular';
  // Only required when method is 'regular':
  actualExpenses?: {
    mortgageInterestOrRent: number;
    insurance: number;
    utilities: number;
    repairs: number;
    depreciation: number;
  };
}

export interface CharitableContribution {
  organizationName: string;
  amount: number;
  donationType: 'cash' | 'property' | 'securities';
}

export interface ItemizedDeductions {
  mortgageInterest: number;     // manual entry; overridden by Form 1098 computation when form1098s present
  saltTaxes: number;            // capped at $10,000 during computation
  medicalExpenses: number;
  otherDeductions: number;
  // charitableContributions computed separately and merged in
  // mortgageInterestDeduction from Form 1098 computed separately and merged in
  // carLoanInterest for non-business use computed separately and merged in
}

export interface TaxCredit {
  name: string;
  amount: number;
  refundable: boolean;
}

// ============================================================
// Tax Configuration Types
// ============================================================

export interface TaxBracket {
  min: number;
  max: number;       // Infinity for the top bracket
  rate: number;      // e.g. 0.22 for 22%
}

export interface FederalTaxConfig {
  brackets: Record<FilingStatus, TaxBracket[]>;
  standardDeduction: Record<FilingStatus, number>;
  socialSecurityWageBase: number;   // $176,100 for 2025
  seTaxRate: number;                // 0.153
  seIncomeMultiplier: number;       // 0.9235
  medicareSurtaxThresholds: Record<FilingStatus, number>;
  medicareSurtaxRate: number;       // 0.009
  saltCap: number;                  // 10000
  charitableCashCapRate: number;    // 0.60
  charitablePropertyCapRate: number;// 0.30
  form8283Threshold: number;        // 500
  rentalLossLimit: number;          // 25000
  rentalLossPhaseoutStart: number;  // 100000
  rentalLossPhaseoutEnd: number;    // 150000
  excessBusinessLossLimit: Record<'Single' | 'Joint', number>; // 305000 / 610000
  homeOfficeSimplifiedRate: number; // 5
  homeOfficeMaxSquareFeet: number;  // 300
  // Capital gains
  longTermCapitalGainsBrackets: Record<FilingStatus, TaxBracket[]>; // 0%, 15%, 20% thresholds
  capitalLossLimit: Record<'default' | 'MarriedFilingSeparately', number>; // 3000 / 1500
  // Mortgage interest
  qualifiedMortgageDebtLimitPost2017: number;  // 750000
  qualifiedMortgageDebtLimitPre2017: number;   // 1000000
  mortgageDebtCutoffDate: string;              // '2017-12-15'
}

// State tax configs loaded from a data file
export interface StateTaxConfig {
  type: 'none' | 'flat' | 'graduated';
  rate?: number;                    // for flat states
  brackets?: TaxBracket[];         // for graduated states
}

// ============================================================
// Output Types
// ============================================================

export interface RentalResult {
  propertyName: string;
  grossIncome: number;
  totalExpenses: number;
  depreciation: number;
  netIncome: number;
}

export interface IncomeBreakdown {
  w2Wages: number;
  nec1099: number;
  int1099: number;
  div1099: number;
  misc1099: number;
  shortTermCapitalGains: number;
  longTermCapitalGains: number;
  netRentalIncome: number;
  netBusinessIncome: number;
  totalGross: number;
}

export interface BracketLine {
  bracketMin: number;
  bracketMax: number;
  rate: number;
  taxableInBracket: number;
  taxForBracket: number;
}

export interface DeductionDetails {
  standardDeductionAmount: number;
  itemizedTotal?: number;
  saltCapped?: boolean;
  charitableCashCapped?: boolean;
  charitablePropertyCapped?: boolean;
  mortgageInterestDeduction?: number;
  carLoanInterestDeduction?: number;
}

export interface CapitalGainsResult {
  shortTermGains: number;
  shortTermLosses: number;
  longTermGains: number;
  longTermLosses: number;
  netShortTerm: number;
  netLongTerm: number;
  netCapitalGain: number;
  allowableDeduction: number;     // limited to $3,000/$1,500 if net loss
  carryforward: number;           // excess loss beyond annual limit
  longTermTax: number;            // tax at preferential rates
  longTermTaxRate: number;        // effective LTCG rate applied
}

export interface MortgageDeductionResult {
  lenderName: string;
  interestPaid: number;
  qualifiedDebtLimit: number;
  outstandingPrincipal: number;
  deductibleInterest: number;
}

export interface CarLoanDeductionResult {
  vehicleDescription: string;
  annualInterest: number;
  businessUsePercentage: number;
  deductibleInterest: number;
  routedTo: 'scheduleC' | 'itemized';
}

export interface TaxResult {
  input: TaxInput;
  incomeBreakdown: IncomeBreakdown;
  rentalDetails: RentalResult[];
  scheduleCNetIncome?: number;
  homeOfficeDeduction?: { method: string; amount: number };
  capitalGains?: CapitalGainsResult;
  mortgageInterestDetails?: MortgageDeductionResult[];
  carLoanInterestDetails?: CarLoanDeductionResult[];
  selfEmploymentTax?: { seTax: number; deductibleHalf: number };
  agi: number;
  deduction: { type: 'standard' | 'itemized'; amount: number; details: DeductionDetails };
  taxableIncome: number;
  federalTax: { liability: number; bracketBreakdown: BracketLine[]; marginalRate: number };
  creditsApplied: { adjustedLiability: number; refundableCreditsExcess: number };
  stateTax: { liability: number; bracketBreakdown?: BracketLine[] };
  effectiveTaxRate: number;
  federal: { withholding: number; refund: number; owed: number };
  state: { withholding: number; refund: number; owed: number };
  charitableDetails?: { deductibleCash: number; deductibleProperty: number; form8283Required: CharitableContribution[] };
  standardDeductionInfoMessages: string[];  // e.g., charitable/mortgage not deductible when using standard deduction
}

export interface TaxReport {
  sections: ReportSection[];
}

export interface ReportSection {
  title: string;
  lines: ReportLine[];
}

export interface ReportLine {
  label: string;
  value: string; // pre-formatted currency or percentage
}

// ============================================================
// Result Type for Error Handling
// ============================================================

export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; errors: E };

export interface ValidationError {
  field: string;
  message: string;
}
