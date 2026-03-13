# Design Document: Tax Return Calculator

## Overview

The Tax Return Calculator is a TypeScript-based computation engine that accepts structured JSON input describing a taxpayer's income, deductions, credits, and filing information, then computes federal and state tax liability for the 2025 US tax year. The system is organized into three core components: an **Income Parser** for input validation and parsing, a **Tax Engine** for all tax computations, and a **Report Generator** for producing a formatted summary.

The system is designed as a library (no UI) with a clean functional API. All tax rules (brackets, rates, thresholds) are encoded as data, not hardcoded in logic, making them easy to update for future tax years.

### Key Design Decisions

- **TypeScript** chosen for strong typing of complex tax data structures and ease of JSON handling.
- **Pure computation** — no database, no network calls, no side effects. Input in, report out.
- **Tax rules as data** — brackets, standard deductions, and thresholds stored in configuration objects, not scattered through code.
- **Per-property rental calculation** — each rental property computed independently before aggregation, matching IRS Schedule E structure.
- **Progressive bracket calculation** — implemented as a generic function reusable for both federal and state graduated taxes.

## Architecture

The system follows a pipeline architecture with three stages:

```mermaid
graph LR
    A[JSON Input] --> B[Income Parser]
    B --> C[Tax Engine]
    C --> D[Report Generator]
    D --> E[Summary Report]
```

### Component Interaction

```mermaid
graph TD
    subgraph "Income Parser"
        P1[JSON Parser]
        P2[Schema Validator]
        P3[Data Normalizer]
    end

    subgraph "Tax Engine"
        E1[Income Aggregator]
        E1b[Capital Gains Calculator]
        E2[SE Tax Calculator]
        E3[AGI Calculator]
        E4[Deduction Calculator]
        E4b[Mortgage Interest Calculator]
        E4c[Car Loan Interest Calculator]
        E5[Federal Tax Calculator]
        E6[State Tax Calculator]
        E7[Credits Applicator]
        E8[Refund Calculator]
    end

    subgraph "Report Generator"
        R1[Report Builder]
        R2[Formatter]
    end

    P1 --> P2 --> P3
    P3 --> E1
    E1 --> E1b --> E2 --> E3 --> E4
    E4 --> E4b --> E4c --> E5 --> E6 --> E7 --> E8
    E8 --> R1 --> R2
```

### Computation Order

The Tax Engine processes in a strict order because each step depends on prior results:

1. **Parse & validate** input JSON
2. **Compute net rental income** per property (Schedule E)
3. **Compute net business income** (Schedule C) including home office deduction and car loan interest (if business use)
4. **Compute capital gains and losses** (Schedule D) — classify short/long-term, compute net gains/losses, apply $3,000 loss limit, track carryforward
5. **Aggregate gross income** from all sources (W-2, 1099, rental, business, capital gains)
6. **Compute self-employment tax** and deductible half
7. **Compute AGI** (gross income minus above-the-line deductions)
8. **Compute mortgage interest deduction** from Form 1098 data (apply qualified debt limits, pro-rata if over limit)
9. **Compute car loan interest deduction** for non-business-use routing to itemized deductions
10. **Compute deductions** (standard vs. itemized with SALT cap, charitable caps, mortgage interest, car loan interest)
11. **Compute taxable income** (AGI minus deductions)
12. **Compute federal tax** using progressive brackets (ordinary income) plus long-term capital gains tax at preferential rates
13. **Apply tax credits** (non-refundable then refundable)
14. **Compute state tax**
15. **Compute refund or amount owed** (federal and state)
16. **Generate summary report**

## Components and Interfaces

### Income Parser

Responsible for accepting raw JSON input, validating it against the expected schema, and producing typed internal data structures.

```typescript
// Entry point: parse raw JSON string into validated TaxInput
function parseInput(jsonString: string): Result<TaxInput, ValidationError[]>;

// Serialize internal data structures back to JSON (pretty-print)
function printInput(input: TaxInput): string;

// Validate individual income sources
function validateW2(data: unknown): Result<W2Data, ValidationError[]>;
function validateForm1099(data: unknown): Result<Form1099Data, ValidationError[]>;
function validateRentalProperty(data: unknown): Result<RentalPropertyData, ValidationError[]>;
function validateSmallBusiness(data: unknown): Result<SmallBusinessData, ValidationError[]>;
function validateCharitableContributions(data: unknown): Result<CharitableContribution[], ValidationError[]>;
function validateHomeOffice(data: unknown): Result<HomeOfficeData, ValidationError[]>;
function validateForm1099B(data: unknown): Result<Form1099BData, ValidationError[]>;
function validateForm1098(data: unknown): Result<Form1098Data, ValidationError[]>;
function validateCarLoanInterest(data: unknown): Result<CarLoanInterestData, ValidationError[]>;
```

### Tax Engine

Pure computation module. Each function takes the data it needs and returns a result — no mutation, no side effects.

```typescript
// Schedule E: per-property rental income
function computeNetRentalIncome(property: RentalPropertyData): number;
function computeTotalRentalIncome(
  properties: RentalPropertyData[],
  agi: number
): { perProperty: RentalResult[]; totalNet: number; allowableLoss: number };

// Schedule C: small business income
function computeNetBusinessIncome(business: SmallBusinessData): number;
function applyHomeOfficeDeduction(
  homeOffice: HomeOfficeData,
  netBusinessIncome: number
): { deduction: number; adjustedNetBusinessIncome: number };

// Self-employment tax
function computeSelfEmploymentTax(
  netSEIncome: number,
  filingStatus: FilingStatus
): { seTax: number; deductibleHalf: number; socialSecurity: number; medicare: number; medicareSurtax: number };

// Income aggregation
function aggregateGrossIncome(input: TaxInput): IncomeBreakdown;

// AGI
function computeAGI(grossIncome: number, aboveTheLineDeductions: number): number;

// Deductions
function computeDeductions(
  filingStatus: FilingStatus,
  itemizedDeductions: ItemizedDeductions | undefined,
  agi: number
): { type: 'standard' | 'itemized'; amount: number; details: DeductionDetails };

// Federal tax
function computeFederalTax(
  taxableIncome: number,
  filingStatus: FilingStatus
): { liability: number; bracketBreakdown: BracketLine[]; marginalRate: number };

// State tax
function computeStateTax(
  taxableIncome: number,
  state: string
): { liability: number; bracketBreakdown?: BracketLine[] };

// Credits
function applyCredits(
  federalLiability: number,
  credits: TaxCredit[]
): { adjustedLiability: number; refundableCreditsExcess: number };

// Refund / amount owed
function computeRefundOrOwed(
  liability: number,
  withholding: number
): { refund: number; owed: number };

// Charitable contribution caps
function computeCharitableDeduction(
  contributions: CharitableContribution[],
  agi: number
): { deductibleCash: number; deductibleProperty: number; totalDeductible: number; form8283Required: CharitableContribution[] };

// Capital gains and losses (Schedule D)
function computeCapitalGains(
  transactions: Form1099BData[]
): {
  shortTermGains: number;
  shortTermLosses: number;
  longTermGains: number;
  longTermLosses: number;
  netShortTerm: number;
  netLongTerm: number;
  netCapitalGain: number;
};

function applyCapitalLossLimit(
  netCapitalGain: number,
  filingStatus: FilingStatus
): { allowableDeduction: number; carryforward: number };

function computeLongTermCapitalGainsTax(
  netLongTermGains: number,
  taxableIncome: number,
  filingStatus: FilingStatus
): { tax: number; rate: number };

// Mortgage interest deduction (Form 1098)
function computeMortgageInterestDeduction(
  form1098s: Form1098Data[]
): { totalDeductible: number; perMortgage: MortgageDeductionResult[] };

// Car loan interest deduction
function computeCarLoanInterestDeduction(
  vehicles: CarLoanInterestData[]
): { perVehicle: CarLoanDeductionResult[]; totalDeductible: number };

function routeCarLoanInterest(
  deductibleInterest: number,
  hasSmallBusiness: boolean
): { scheduleC: number; itemized: number };

// Top-level orchestrator
function calculateTax(input: TaxInput): TaxResult;
```

### Report Generator

Transforms the `TaxResult` into a human-readable summary report.

```typescript
function generateReport(result: TaxResult): TaxReport;
function formatCurrency(amount: number): string;  // e.g. "$1,234.56"
function formatPercent(rate: number): string;      // e.g. "24.00%"
```

### Generic Utility: Progressive Bracket Calculator

Reusable for both federal and any state graduated tax:

```typescript
function computeProgressiveTax(
  taxableIncome: number,
  brackets: TaxBracket[]
): { total: number; breakdown: BracketLine[] };
```

## Data Models

### Core Input Types

```typescript
type FilingStatus =
  | 'Single'
  | 'Married Filing Jointly'
  | 'Married Filing Separately'
  | 'Head of Household'
  | 'Qualifying Surviving Spouse';

interface TaxInput {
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

interface W2Data {
  employerName: string;
  grossWages: number;
  federalTaxWithheld: number;
  stateTaxWithheld: number;
  socialSecurityWages: number;
  medicareWages: number;
}

interface Form1099Data {
  type: '1099-NEC' | '1099-INT' | '1099-DIV' | '1099-MISC';
  payerName: string;
  amount: number;
}

interface Form1099BData {
  description: string;          // security name or description
  dateAcquired: string;         // ISO date string
  dateSold: string;             // ISO date string
  proceeds: number;
  costBasis: number;
  holdingPeriod: 'short-term' | 'long-term';  // derived or provided
}

interface Form1098Data {
  lenderName: string;
  mortgageInterestReceived: number;
  outstandingMortgagePrincipal: number;
  loanOriginationDate: string;  // ISO date string
  refundOfOverpaidInterest: number;
}

interface CarLoanInterestData {
  vehicleDescription: string;
  annualLoanInterestPaid: number;
  totalMilesDriven: number;
  businessMilesDriven: number;
}

interface RentalPropertyData {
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

interface SmallBusinessData {
  businessName: string;
  grossRevenue: number;
  expenses: BusinessExpenses;
}

interface BusinessExpenses {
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

interface HomeOfficeData {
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

interface CharitableContribution {
  organizationName: string;
  amount: number;
  donationType: 'cash' | 'property' | 'securities';
}

interface ItemizedDeductions {
  mortgageInterest: number;     // manual entry; overridden by Form 1098 computation when form1098s present
  saltTaxes: number;            // capped at $10,000 during computation
  medicalExpenses: number;
  otherDeductions: number;
  // charitableContributions computed separately and merged in
  // mortgageInterestDeduction from Form 1098 computed separately and merged in
  // carLoanInterest for non-business use computed separately and merged in
}

interface TaxCredit {
  name: string;
  amount: number;
  refundable: boolean;
}
```

### Tax Configuration Types

```typescript
interface TaxBracket {
  min: number;
  max: number;       // Infinity for the top bracket
  rate: number;      // e.g. 0.22 for 22%
}

interface FederalTaxConfig {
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
interface StateTaxConfig {
  type: 'none' | 'flat' | 'graduated';
  rate?: number;                    // for flat states
  brackets?: TaxBracket[];         // for graduated states
}
```

### Output Types

```typescript
interface RentalResult {
  propertyName: string;
  grossIncome: number;
  totalExpenses: number;
  depreciation: number;
  netIncome: number;
}

interface IncomeBreakdown {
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

interface BracketLine {
  bracketMin: number;
  bracketMax: number;
  rate: number;
  taxableInBracket: number;
  taxForBracket: number;
}

interface DeductionDetails {
  standardDeductionAmount: number;
  itemizedTotal?: number;
  saltCapped?: boolean;
  charitableCashCapped?: boolean;
  charitablePropertyCapped?: boolean;
  mortgageInterestDeduction?: number;
  carLoanInterestDeduction?: number;
}

interface CapitalGainsResult {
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

interface MortgageDeductionResult {
  lenderName: string;
  interestPaid: number;
  qualifiedDebtLimit: number;
  outstandingPrincipal: number;
  deductibleInterest: number;
}

interface CarLoanDeductionResult {
  vehicleDescription: string;
  annualInterest: number;
  businessUsePercentage: number;
  deductibleInterest: number;
  routedTo: 'scheduleC' | 'itemized';
}

interface TaxResult {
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

interface TaxReport {
  sections: ReportSection[];
}

interface ReportSection {
  title: string;
  lines: ReportLine[];
}

interface ReportLine {
  label: string;
  value: string; // pre-formatted currency or percentage
}
```

### Result Type for Error Handling

```typescript
type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; errors: E };

interface ValidationError {
  field: string;
  message: string;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: JSON round-trip

*For any* valid `TaxInput` object, serializing it to JSON via `printInput` and then parsing it back via `parseInput` shall produce a `TaxInput` equivalent to the original.

**Validates: Requirements 8.2, 8.4, 8.5**

### Property 2: Income aggregation is sum of parts

*For any* `TaxInput` containing any combination of W-2s, 1099s, 1099-Bs, rental properties, and small business data, the `totalGross` field of `aggregateGrossIncome` shall equal the sum of W-2 gross wages + all 1099 amounts + net short-term capital gains (if positive) + net long-term capital gains (if positive) + total net rental income + net business income.

**Validates: Requirements 1.1, 1.2, 1.3, 1.5, 16.6, 16.10**

### Property 3: Validation rejects missing required fields

*For any* valid `TaxInput` JSON, removing any single required field from any income source (W2, 1099, 1099-B, Form 1098, car loan interest, rental property, small business, or charitable contribution) shall cause `parseInput` to return a validation error that identifies the missing field.

**Validates: Requirements 1.6, 2.9, 14.10, 15.10, 16.11**

### Property 4: Validation rejects negative income amounts

*For any* W2, 1099, 1099-B (proceeds), Form 1098 (mortgage interest received), or car loan interest (annual loan interest paid) input where any income/amount field is set to a negative value, the `Income_Parser` shall return a validation error identifying the invalid value.

**Validates: Requirements 1.7, 1.8, 1.9, 14.9, 15.8, 16.12**

### Property 5: Invalid filing status is rejected

*For any* string that is not one of the five valid `FilingStatus` values, the system shall return a validation error.

**Validates: Requirements 2.2**

### Property 6: Deduction selection picks the greater amount

*For any* `FilingStatus` and `ItemizedDeductions`, the deduction amount applied shall equal `max(standardDeduction[filingStatus], computedItemizedTotal)`. When no itemized deductions are provided, the standard deduction shall be used.

**Validates: Requirements 2.4, 2.5**

### Property 7: SALT deduction is capped at $10,000

*For any* `ItemizedDeductions` with a `saltTaxes` value, the effective SALT deduction used in the itemized total shall equal `min(saltTaxes, 10000)`.

**Validates: Requirements 2.6**

### Property 8: Charitable contribution caps

*For any* AGI and set of `CharitableContribution` entries, the deductible cash contributions shall not exceed 60% of AGI, and the deductible property/securities contributions shall not exceed 30% of AGI.

**Validates: Requirements 2.8, 12.3, 12.4**

### Property 9: Form 8283 flagging for non-cash donations over $500

*For any* `CharitableContribution` with `donationType` of `'property'` or `'securities'` and `amount > 500`, the contribution shall appear in the `form8283Required` list.

**Validates: Requirements 12.5**

### Property 10: Progressive bracket tax is monotonically non-decreasing

*For any* `FilingStatus` and two taxable incomes `a` and `b` where `a <= b`, `computeFederalTax(a, status).liability <= computeFederalTax(b, status).liability`.

**Validates: Requirements 3.4, 3.5**

### Property 11: Zero or negative taxable income yields zero federal tax

*For any* taxable income `<= 0`, `computeFederalTax` shall return a liability of zero.

**Validates: Requirements 3.3**

### Property 12: Bracket breakdown sums to total liability

*For any* positive taxable income and filing status, the sum of `taxForBracket` across all entries in `bracketBreakdown` shall equal the total `liability`.

**Validates: Requirements 3.4, 7.5**

### Property 13: Effective and marginal rate correctness

*For any* `TaxResult` with positive gross income, `effectiveTaxRate` shall equal `federalTax.liability / incomeBreakdown.totalGross`, and `marginalRate` shall equal the rate of the bracket containing the last dollar of taxable income.

**Validates: Requirements 3.6, 3.7**

### Property 14: State tax for no-income-tax states is zero

*For any* taxable income and any state in {Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington, Wyoming}, `computeStateTax` shall return a liability of zero.

**Validates: Requirements 4.4**

### Property 15: State tax computation matches config type

*For any* flat-tax state, `computeStateTax(income, state)` shall equal `income * flatRate`. *For any* graduated-tax state, the result shall equal the progressive bracket calculation using that state's brackets.

**Validates: Requirements 4.2, 4.3**

### Property 16: Invalid state is rejected

*For any* string that does not match a recognized US state, the system shall return a validation error.

**Validates: Requirements 4.5**

### Property 17: Non-refundable credits floor liability at zero; refundable credits generate refund

*For any* federal liability and set of `TaxCredit` entries, applying non-refundable credits shall not reduce liability below zero, and any excess from refundable credits shall be recorded as `refundableCreditsExcess`.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 18: Refund/owed is withholding minus liability

*For any* liability and withholding amount (federal or state), if `withholding > liability` then `refund = withholding - liability` and `owed = 0`; otherwise `owed = liability - withholding` and `refund = 0`.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**

### Property 19: Report contains all required fields

*For any* `TaxResult`, the generated report shall contain sections covering: total gross income, AGI, deduction type and amount, taxable income, federal tax liability, state tax liability, withholdings, effective tax rate, marginal tax rate, refund/owed, income breakdown by source, and bracket breakdown. When rental, business, charitable, or home office data is present, the corresponding detail sections shall also be included.

**Validates: Requirements 7.1, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9**

### Property 20: Currency and percentage formatting

*For any* number, `formatCurrency` shall produce a string matching the pattern `$X,XXX.XX` (US dollar with two decimal places), and `formatPercent` shall produce a string with exactly two decimal places followed by `%`.

**Validates: Requirements 7.2, 7.3**

### Property 21: Self-employment tax computation

*For any* net self-employment income and filing status, the SE tax shall equal `0.124 * min(income * 0.9235, socialSecurityWageBase) + 0.029 * income * 0.9235 + (0.009 * max(0, income - surtaxThreshold))`, and the deductible half shall equal `seTax / 2`.

**Validates: Requirements 9.1, 9.2, 9.4**

### Property 22: Net rental income is gross minus expenses with depreciation cap

*For any* `RentalPropertyData`, net rental income shall equal `grossRentalIncome - (mortgageInterest + propertyTaxes + insurance + repairs + maintenance + min(depreciation, costBasis / 27.5) + propertyManagementFees)`.

**Validates: Requirements 10.1, 10.6**

### Property 23: Rental loss passive activity limitation

*For any* set of rental properties producing a net loss and any AGI, the deductible rental loss shall not exceed `max(0, 25000 - max(0, (AGI - 100000) / 2))`.

**Validates: Requirements 10.3, 10.4**

### Property 24: Net business income with meal adjustment

*For any* `SmallBusinessData`, net business income shall equal `grossRevenue - (sum of all expenses with meals counted at 50%)`.

**Validates: Requirements 11.1, 11.6**

### Property 25: Excess business loss limitation

*For any* business loss exceeding the applicable threshold ($305,000 Single / $610,000 Joint), the deductible loss shall be capped at the threshold.

**Validates: Requirements 11.4, 11.5**

### Property 26: Home office deduction — simplified method

*For any* `HomeOfficeData` with `method = 'simplified'`, the deduction shall equal `min(dedicatedOfficeSquareFootage, 300) * 5`.

**Validates: Requirements 13.2**

### Property 27: Home office deduction — regular method

*For any* `HomeOfficeData` with `method = 'regular'` and valid actual expenses, the deduction shall equal `sum(actualExpenses) * (dedicatedOfficeSquareFootage / totalHomeSquareFootage)`.

**Validates: Requirements 13.3, 13.4**

### Property 28: Home office deduction capped at net business income

*For any* home office deduction and net business income, the effective deduction shall not exceed `netBusinessIncome`.

**Validates: Requirements 13.6, 13.7**

### Property 29: Office square footage validation

*For any* `HomeOfficeData` where `dedicatedOfficeSquareFootage > totalHomeSquareFootage`, the system shall return a validation error.

**Validates: Requirements 13.5**

### Property 30: Standard deduction info messages for itemized-only deductions

*For any* `TaxResult` where the standard deduction is applied and charitable contributions or Form 1098 mortgage interest data is present, the result shall include informational messages that those deductions are only available when itemizing.

**Validates: Requirements 12.6, 14.8**


### Property 31: Mortgage interest deduction with qualified debt limit

*For any* Form 1098 entry, the deductible mortgage interest shall equal `mortgageInterestReceived * min(1, qualifiedDebtLimit / outstandingMortgagePrincipal)`, where `qualifiedDebtLimit` is $750,000 if the loan origination date is after December 15, 2017, or $1,000,000 if on or before that date.

**Validates: Requirements 14.2, 14.3, 14.4, 14.5**

### Property 32: Multiple mortgages use combined principal for debt limit

*For any* set of Form 1098 entries, the qualified debt limit shall be applied against the sum of all outstanding mortgage principals, and the total deductible interest shall be prorated accordingly.

**Validates: Requirements 14.6**

### Property 33: Mortgage interest deduction is included as itemized deduction

*For any* `TaxInput` with Form 1098 data and itemized deductions selected, the computed mortgage interest deduction shall be included in the itemized deduction total.

**Validates: Requirements 14.7**

### Property 34: Car loan interest deduction computation

*For any* `CarLoanInterestData` entry, the deductible car loan interest shall equal `annualLoanInterestPaid * (businessMilesDriven / totalMilesDriven)`.

**Validates: Requirements 15.2, 15.3**

### Property 35: Multiple vehicle car loan interest aggregation

*For any* set of `CarLoanInterestData` entries, the total deductible car loan interest shall equal the sum of individually computed deductible amounts for each vehicle.

**Validates: Requirements 15.5**

### Property 36: Car loan interest routing based on business data

*For any* `TaxInput` with car loan interest data, if `SmallBusinessData` is present the deductible car loan interest shall reduce `Net_Business_Income` on Schedule C; if no `SmallBusinessData` is present the deductible car loan interest shall be included as an `Itemized_Deduction`.

**Validates: Requirements 15.6, 15.7**

### Property 37: Business miles cannot exceed total miles

*For any* `CarLoanInterestData` where `businessMilesDriven > totalMilesDriven`, the system shall return a validation error.

**Validates: Requirements 15.9**

### Property 38: Capital gain/loss per transaction

*For any* Form 1099-B transaction, the computed gain or loss shall equal `proceeds - costBasis`.

**Validates: Requirements 16.2**

### Property 39: Capital gains aggregation by holding period

*For any* set of Form 1099-B transactions, total short-term net shall equal the sum of gains/losses for all short-term transactions, total long-term net shall equal the sum of gains/losses for all long-term transactions, and `netCapitalGain` shall equal `netShortTerm + netLongTerm`.

**Validates: Requirements 16.1, 16.3, 16.4, 16.5**

### Property 40: Long-term capital gains preferential tax rates

*For any* positive net long-term capital gains amount, taxable income, and filing status, the long-term capital gains tax rate applied shall be one of 0%, 15%, or 20%, determined by the applicable income thresholds for the filing status.

**Validates: Requirements 16.7**

### Property 41: Capital loss deduction limit and carryforward

*For any* net capital loss, the allowable `Capital_Loss_Deduction` shall not exceed $3,000 ($1,500 for Married Filing Separately), and the `carryforward` shall equal `|netCapitalLoss| - allowableDeduction`.

**Validates: Requirements 16.8, 16.9**

### Property 42: Report includes Schedule D summary when 1099-B data present

*For any* `TaxResult` with Form 1099-B data, the generated report shall include a Schedule D summary showing total short-term gains/losses, total long-term gains/losses, net capital gain, and applicable capital gains tax.

**Validates: Requirements 7.10**

### Property 43: Report includes mortgage interest summary when Form 1098 data present

*For any* `TaxResult` with Form 1098 data, the generated report shall include a mortgage interest summary showing lender name, interest paid, qualified debt limit applied, and deductible mortgage interest amount.

**Validates: Requirements 7.11**


## Error Handling

### Validation Errors

All validation uses the `Result<T, ValidationError[]>` type. Errors are accumulated (not fail-fast) so the user gets all issues in one pass.

| Error Category | Trigger | Response |
|---|---|---|
| Malformed JSON | `JSON.parse` throws | Return parse error with position info from the caught exception |
| Missing required field | Any required field absent from an income source, Form 1098, Form 1099-B, car loan interest, contribution, or home office entry | Return `ValidationError` with `field` set to the JSON path and a descriptive message |
| Negative income | W-2 or 1099 amount < 0 | Return `ValidationError` identifying the field and value |
| Negative proceeds (1099-B) | Form 1099-B proceeds < 0 | Return `ValidationError` identifying the field and value |
| Negative mortgage interest (1098) | Form 1098 mortgage interest received < 0 | Return `ValidationError` identifying the field and value |
| Negative car loan interest | Car loan annual interest paid < 0 | Return `ValidationError` identifying the field and value |
| Invalid filing status | Value not in `FilingStatus` union | Return error listing the 5 valid options |
| Invalid state | Value not in recognized state list | Return error listing valid states |
| Office > home sq ft | `dedicatedOfficeSquareFootage > totalHomeSquareFootage` | Return error indicating office cannot exceed total home |
| Business miles > total miles | `businessMilesDriven > totalMilesDriven` | Return error indicating business miles cannot exceed total miles |
| Missing regular method expenses | `method = 'regular'` but `actualExpenses` is undefined | Return error indicating actual expenses are required for regular method |

### Computation Edge Cases

These are not errors but require special handling in the Tax Engine:

| Situation | Handling |
|---|---|
| Taxable income ≤ 0 | Federal tax liability = 0 |
| Non-refundable credits exceed liability | Liability floored at 0 |
| Depreciation exceeds cost basis / 27.5 | Capped at straight-line amount |
| SALT > $10,000 | Capped at $10,000 |
| Cash charitable > 60% AGI | Capped at 60% AGI |
| Property/securities charitable > 30% AGI | Capped at 30% AGI |
| Business loss exceeds threshold | Capped at $305k / $610k |
| Rental loss with AGI > $100k | Allowance phased out |
| Home office deduction > net business income | Capped at net business income |
| No income tax state | State liability = 0 |
| Division by zero (effective rate with $0 income) | Effective rate = 0 |
| Mortgage principal exceeds qualified debt limit | Deductible interest pro-rated by limit/principal ratio |
| Multiple mortgages combined principal exceeds limit | Pro-rata applied to combined total |
| Mortgage interest with standard deduction selected | Info message included; deduction not applied |
| Business use percentage = 0 for car loan | Deductible interest = 0; info message that personal interest is not deductible |
| Net capital loss exceeds $3,000 ($1,500 MFS) | Deduction capped at limit; excess tracked as carryforward |
| Long-term capital gains with $0 taxable income | 0% preferential rate applied |

### Error Propagation

- `parseInput` returns `Result<TaxInput, ValidationError[]>` — caller must check `.ok` before proceeding.
- `calculateTax` assumes a validated `TaxInput` (call `parseInput` first). If called with invalid data, behavior is undefined.
- The Report Generator assumes a valid `TaxResult` — no additional validation at the report layer.

## Testing Strategy

### Dual Testing Approach

The system uses both unit tests and property-based tests for comprehensive coverage:

- **Unit tests** verify specific examples, edge cases, integration points, and error conditions with known inputs and expected outputs.
- **Property-based tests** verify universal properties across randomly generated inputs, catching edge cases that example-based tests miss.

### Property-Based Testing

**Library:** [fast-check](https://github.com/dubzzz/fast-check) for TypeScript.

**Configuration:**
- Minimum 100 iterations per property test (`numRuns: 100`)
- Each property test references its design document property with a tag comment:
  ```
  // Feature: tax-return-calculator, Property 1: JSON round-trip
  ```
- Each correctness property from the design document is implemented by a single `fc.assert(fc.property(...))` call.

**Generators needed:**
- `arbFilingStatus` — one of the 5 valid filing statuses
- `arbW2` — valid W2Data with non-negative amounts
- `arbForm1099` — valid Form1099Data with random type and non-negative amount
- `arbForm1099B` — valid Form1099BData with random dates, non-negative proceeds, random cost basis, and derived holding period
- `arbForm1098` — valid Form1098Data with non-negative interest, random origination date, positive principal
- `arbCarLoanInterest` — valid CarLoanInterestData with non-negative interest, totalMiles ≥ businessMiles
- `arbRentalProperty` — valid RentalPropertyData with non-negative fields and reasonable cost basis
- `arbSmallBusiness` — valid SmallBusinessData with non-negative revenue and expenses
- `arbHomeOffice` — valid HomeOfficeData where office ≤ total sq ft
- `arbCharitableContribution` — valid contribution with random type
- `arbItemizedDeductions` — valid ItemizedDeductions with non-negative fields
- `arbTaxCredit` — valid TaxCredit with random refundable flag
- `arbTaxInput` — full valid TaxInput composed from the above generators
- `arbInvalidFilingStatus` — random string not in the valid set
- `arbInvalidState` — random string not matching a US state

### Unit Testing

**Library:** Vitest (or Jest).

**Focus areas:**
- Specific bracket calculation examples with known expected tax amounts (e.g., $50,000 Single filer → expected federal tax)
- Edge cases: zero income, exactly-at-bracket-boundary income, maximum SALT exactly $10,000
- Error conditions: malformed JSON, missing fields, negative amounts, business miles > total miles
- Integration: full `calculateTax` pipeline with a realistic multi-source input and verified output
- Formatting: `formatCurrency(1234.5)` → `"$1,234.50"`, `formatPercent(0.2456)` → `"24.56%"`
- State tax: one example each for no-tax, flat, and graduated states
- Charitable: standard deduction info message when contributions present
- Capital gains: specific examples with known short/long-term classification, loss limit at $3,000, carryforward calculation
- Long-term capital gains tax: examples at 0%, 15%, and 20% rate thresholds
- Mortgage interest: examples with principal above/below $750k limit, pre/post-2017 loans, multiple mortgages
- Car loan interest: examples with 100% business use, partial business use, zero business use, routing to Schedule C vs itemized

### Test Organization

```
tests/
  unit/
    parser.test.ts          — parsing, validation, formatting
    federal-tax.test.ts     — bracket calculations, AGI, deductions
    state-tax.test.ts       — state tax by type
    se-tax.test.ts          — self-employment tax
    rental.test.ts          — rental income and passive loss
    business.test.ts        — Schedule C, meal deduction, excess loss
    home-office.test.ts     — simplified and regular methods
    charitable.test.ts      — caps, Form 8283 flagging
    credits.test.ts         — refundable and non-refundable
    report.test.ts          — report generation and formatting
    capital-gains.test.ts   — Schedule D, short/long-term classification, loss limits, carryforward
    mortgage-interest.test.ts — Form 1098, qualified debt limits, pro-rata, multiple mortgages
    car-loan-interest.test.ts — business use %, routing to Schedule C vs itemized
  property/
    round-trip.property.ts  — Property 1
    income.property.ts      — Properties 2, 3, 4
    deductions.property.ts  — Properties 6, 7, 8, 9
    federal.property.ts     — Properties 10, 11, 12, 13
    state.property.ts       — Properties 14, 15, 16
    credits.property.ts     — Property 17
    refund.property.ts      — Property 18
    report.property.ts      — Properties 19, 20, 42, 43
    se-tax.property.ts      — Property 21
    rental.property.ts      — Properties 22, 23
    business.property.ts    — Properties 24, 25
    home-office.property.ts — Properties 26, 27, 28, 29
    charitable.property.ts  — Property 30
    mortgage.property.ts    — Properties 31, 32, 33
    car-loan.property.ts    — Properties 34, 35, 36, 37
    capital-gains.property.ts — Properties 38, 39, 40, 41
```
