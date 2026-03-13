# Implementation Plan: Tax Return Calculator

## Overview

Implement a TypeScript library that computes federal and state tax liability for the 2025 US tax year. The system follows a pipeline architecture: JSON Input → Income Parser → Tax Engine → Report Generator. All tax rules are encoded as configuration data. Uses Vitest for unit tests and fast-check for property-based tests.

## Tasks

- [x] 1. Project setup and core types
  - [x] 1.1 Initialize project with TypeScript, Vitest, and fast-check
    - Create `package.json` with `typescript`, `vitest`, and `fast-check` as dev dependencies
    - Create `tsconfig.json` with strict mode enabled
    - Create `vitest.config.ts`
    - Create directory structure: `src/`, `tests/unit/`, `tests/property/`
    - _Requirements: 8.1_

  - [x] 1.2 Define all data model types and interfaces
    - Create `src/types.ts` with all input types: `FilingStatus`, `TaxInput`, `W2Data`, `Form1099Data`, `Form1099BData`, `Form1098Data`, `CarLoanInterestData`, `RentalPropertyData`, `SmallBusinessData`, `BusinessExpenses`, `HomeOfficeData`, `CharitableContribution`, `ItemizedDeductions`, `TaxCredit`
    - Define all output types: `TaxResult`, `TaxReport`, `IncomeBreakdown`, `RentalResult`, `BracketLine`, `DeductionDetails`, `CapitalGainsResult`, `MortgageDeductionResult`, `CarLoanDeductionResult`, `ReportSection`, `ReportLine`
    - Define `Result<T, E>` type and `ValidationError` interface
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1_

  - [x] 1.3 Create tax configuration data
    - Create `src/tax-config.ts` with `FederalTaxConfig` containing 2025 federal brackets for all 5 filing statuses, standard deductions, SE tax rates, SALT cap, charitable caps, rental loss limits, home office rates, capital gains brackets, mortgage debt limits, and excess business loss thresholds
    - Create `src/state-tax-config.ts` with `StateTaxConfig` entries for all 50 states (none/flat/graduated)
    - _Requirements: 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 9.1, 16.7_

- [x] 2. Income Parser — validation and parsing
  - [x] 2.1 Implement JSON parsing and schema validation
    - Create `src/parser.ts` with `parseInput(jsonString: string): Result<TaxInput, ValidationError[]>`
    - Implement `printInput(input: TaxInput): string` for JSON serialization
    - Handle malformed JSON with descriptive parse errors including position info
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [x] 2.2 Implement individual income source validators
    - Implement `validateW2`, `validateForm1099`, `validateForm1099B`, `validateForm1098`, `validateCarLoanInterest`, `validateRentalProperty`, `validateSmallBusiness`, `validateCharitableContributions`, `validateHomeOffice`
    - Validate required fields are present, reject negative income/amount fields, validate filing status, validate state
    - Validate business miles ≤ total miles, office sq ft ≤ total home sq ft
    - Accumulate all errors (not fail-fast)
    - _Requirements: 1.1–1.11, 2.1, 2.2, 2.9, 4.5, 13.5, 14.9, 14.10, 15.8, 15.9, 15.10, 16.11, 16.12_

  - [x]* 2.3 Write unit tests for parser and validators
    - Test valid JSON parsing, malformed JSON error, missing required fields, negative amounts, invalid filing status, invalid state, business miles > total miles, office > home sq ft
    - Create `tests/unit/parser.test.ts`
    - _Requirements: 1.8, 1.9, 1.10, 1.11, 2.2, 8.1, 8.2, 8.3, 13.5, 14.9, 14.10, 15.8, 15.9, 15.10, 16.11, 16.12_

  - [x]* 2.4 Write property tests for parsing
    - **Property 1: JSON round-trip** — serialize then parse produces equivalent TaxInput
    - **Property 3: Validation rejects missing required fields**
    - **Property 4: Validation rejects negative income amounts**
    - **Property 5: Invalid filing status is rejected**
    - **Property 16: Invalid state is rejected**
    - Create `tests/property/round-trip.property.ts` and `tests/property/income.property.ts`
    - Implement fast-check generators: `arbFilingStatus`, `arbW2`, `arbForm1099`, `arbForm1099B`, `arbForm1098`, `arbCarLoanInterest`, `arbRentalProperty`, `arbSmallBusiness`, `arbHomeOffice`, `arbCharitableContribution`, `arbItemizedDeductions`, `arbTaxCredit`, `arbTaxInput`, `arbInvalidFilingStatus`, `arbInvalidState`
    - **Validates: Requirements 8.2, 8.4, 8.5, 1.6, 2.9, 14.10, 15.10, 16.11, 1.7, 1.8, 1.9, 14.9, 15.8, 16.12, 2.2, 4.5**

- [x] 3. Checkpoint — Parser complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Tax Engine — rental, business, and home office
  - [x] 4.1 Implement rental property income calculation
    - Create `src/tax-engine.ts` (or `src/rental.ts`)
    - Implement `computeNetRentalIncome(property)` — gross minus expenses with depreciation capped at costBasis / 27.5
    - Implement `computeTotalRentalIncome(properties, agi)` — per-property calculation, passive activity loss rules ($25,000 limit phasing out between $100k–$150k AGI)
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

  - [x]* 4.2 Write property tests for rental income
    - **Property 22: Net rental income is gross minus expenses with depreciation cap**
    - **Property 23: Rental loss passive activity limitation**
    - Create `tests/property/rental.property.ts`
    - **Validates: Requirements 10.1, 10.3, 10.4, 10.6**

  - [x] 4.3 Implement small business income calculation
    - Implement `computeNetBusinessIncome(business)` — gross revenue minus expenses with meals at 50% deductibility
    - Apply excess business loss limitation ($305k Single / $610k Joint)
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

  - [x]* 4.4 Write property tests for business income
    - **Property 24: Net business income with meal adjustment**
    - **Property 25: Excess business loss limitation**
    - Create `tests/property/business.property.ts`
    - **Validates: Requirements 11.1, 11.4, 11.5, 11.6**

  - [x] 4.5 Implement home office deduction
    - Implement `applyHomeOfficeDeduction(homeOffice, netBusinessIncome)` — simplified ($5/sqft, max 300 sqft) and regular (actual expenses × business-use %) methods
    - Cap deduction at net business income
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.6, 13.7_

  - [x]* 4.6 Write property tests for home office
    - **Property 26: Home office deduction — simplified method**
    - **Property 27: Home office deduction — regular method**
    - **Property 28: Home office deduction capped at net business income**
    - **Property 29: Office square footage validation**
    - Create `tests/property/home-office.property.ts`
    - **Validates: Requirements 13.2, 13.3, 13.4, 13.5, 13.6, 13.7**

  - [x]* 4.7 Write unit tests for rental, business, and home office
    - Create `tests/unit/rental.test.ts`, `tests/unit/business.test.ts`, `tests/unit/home-office.test.ts`
    - Test specific examples: rental loss at various AGI levels, meal 50% deduction, simplified vs regular home office, deduction capped at business income
    - _Requirements: 10.1–10.6, 11.1–11.6, 13.1–13.7_

- [x] 5. Tax Engine — capital gains, mortgage interest, car loan interest
  - [x] 5.1 Implement capital gains calculation (Schedule D)
    - Implement `computeCapitalGains(transactions)` — classify short/long-term, compute per-transaction gain/loss, aggregate by holding period
    - Implement `applyCapitalLossLimit(netCapitalGain, filingStatus)` — $3,000 limit ($1,500 MFS), track carryforward
    - Implement `computeLongTermCapitalGainsTax(netLongTermGains, taxableIncome, filingStatus)` — 0%/15%/20% preferential rates
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.9, 16.10_

  - [x]* 5.2 Write property tests for capital gains
    - **Property 38: Capital gain/loss per transaction**
    - **Property 39: Capital gains aggregation by holding period**
    - **Property 40: Long-term capital gains preferential tax rates**
    - **Property 41: Capital loss deduction limit and carryforward**
    - Create `tests/property/capital-gains.property.ts`
    - **Validates: Requirements 16.1–16.5, 16.7, 16.8, 16.9**

  - [x] 5.3 Implement mortgage interest deduction (Form 1098)
    - Implement `computeMortgageInterestDeduction(form1098s)` — apply qualified debt limits ($750k post-2017, $1M pre-2017), pro-rata when over limit, combine multiple mortgages
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7_

  - [x]* 5.4 Write property tests for mortgage interest
    - **Property 31: Mortgage interest deduction with qualified debt limit**
    - **Property 32: Multiple mortgages use combined principal for debt limit**
    - **Property 33: Mortgage interest deduction is included as itemized deduction**
    - Create `tests/property/mortgage.property.ts`
    - **Validates: Requirements 14.2, 14.3, 14.4, 14.5, 14.6, 14.7**

  - [x] 5.5 Implement car loan interest deduction
    - Implement `computeCarLoanInterestDeduction(vehicles)` — business use % per vehicle, aggregate totals
    - Implement `routeCarLoanInterest(deductibleInterest, hasSmallBusiness)` — route to Schedule C or itemized
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_

  - [x]* 5.6 Write property tests for car loan interest
    - **Property 34: Car loan interest deduction computation**
    - **Property 35: Multiple vehicle car loan interest aggregation**
    - **Property 36: Car loan interest routing based on business data**
    - **Property 37: Business miles cannot exceed total miles**
    - Create `tests/property/car-loan.property.ts`
    - **Validates: Requirements 15.2, 15.3, 15.5, 15.6, 15.7, 15.9**

  - [x]* 5.7 Write unit tests for capital gains, mortgage, and car loan
    - Create `tests/unit/capital-gains.test.ts`, `tests/unit/mortgage-interest.test.ts`, `tests/unit/car-loan-interest.test.ts`
    - Test: short/long-term classification, loss limit at $3,000, carryforward, LTCG at 0%/15%/20%, mortgage above/below $750k, pre/post-2017 loans, multiple mortgages, 100%/partial/zero business use, routing to Schedule C vs itemized
    - _Requirements: 16.1–16.12, 14.1–14.10, 15.1–15.10_

- [x] 6. Checkpoint — Schedules complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Tax Engine — income aggregation, SE tax, AGI, deductions
  - [x] 7.1 Implement income aggregation
    - Implement `aggregateGrossIncome(input)` — sum W-2 wages, 1099 amounts by type, net short-term capital gains (if positive), net long-term capital gains (if positive), net rental income, net business income
    - Return `IncomeBreakdown` with per-source breakdown and `totalGross`
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.7_

  - [x]* 7.2 Write property test for income aggregation
    - **Property 2: Income aggregation is sum of parts**
    - Create `tests/property/income.property.ts` (extend from 2.4 if already created)
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.5, 16.6, 16.10**

  - [x] 7.3 Implement self-employment tax
    - Implement `computeSelfEmploymentTax(netSEIncome, filingStatus)` — 15.3% of 92.35% of net SE income, Social Security capped at $176,100 wage base, Medicare surtax above $200k/$250k threshold, deductible half
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [x]* 7.4 Write property test for self-employment tax
    - **Property 21: Self-employment tax computation**
    - Create `tests/property/se-tax.property.ts`
    - **Validates: Requirements 9.1, 9.2, 9.4**

  - [x] 7.5 Implement AGI calculation
    - Implement `computeAGI(grossIncome, aboveTheLineDeductions)` — subtract deductible half of SE tax and other above-the-line deductions from gross income
    - _Requirements: 3.1_

  - [x] 7.6 Implement charitable contribution deduction
    - Implement `computeCharitableDeduction(contributions, agi)` — cash capped at 60% AGI, property/securities capped at 30% AGI, flag non-cash > $500 for Form 8283
    - _Requirements: 2.7, 2.8, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

  - [x]* 7.7 Write property tests for charitable deductions
    - **Property 8: Charitable contribution caps**
    - **Property 9: Form 8283 flagging for non-cash donations over $500**
    - **Property 30: Standard deduction info messages for itemized-only deductions**
    - Create `tests/property/charitable.property.ts` and extend `tests/property/deductions.property.ts`
    - **Validates: Requirements 2.8, 12.3, 12.4, 12.5, 12.6, 14.8**

  - [x] 7.8 Implement deduction calculation (standard vs. itemized)
    - Implement `computeDeductions(filingStatus, itemizedDeductions, agi)` — SALT capped at $10,000, merge charitable deduction, merge mortgage interest deduction, merge car loan interest deduction, pick greater of standard vs. itemized
    - Generate info messages when standard deduction is used but charitable/mortgage data is present
    - _Requirements: 2.3, 2.4, 2.5, 2.6, 2.7, 14.7, 14.8, 15.6, 15.7_

  - [x]* 7.9 Write property tests for deductions
    - **Property 6: Deduction selection picks the greater amount**
    - **Property 7: SALT deduction is capped at $10,000**
    - Create/extend `tests/property/deductions.property.ts`
    - **Validates: Requirements 2.4, 2.5, 2.6**

  - [x]* 7.10 Write unit tests for aggregation, SE tax, AGI, charitable, and deductions
    - Create `tests/unit/se-tax.test.ts`, `tests/unit/charitable.test.ts`, `tests/unit/federal-tax.test.ts` (deduction portion)
    - Test: SE tax with/without surtax, charitable caps, SALT cap at exactly $10,000, standard vs. itemized selection
    - _Requirements: 9.1–9.4, 12.1–12.6, 2.3–2.9, 3.1_

- [x] 8. Tax Engine — federal tax, state tax, credits, refund
  - [x] 8.1 Implement progressive bracket calculator utility
    - Create `src/bracket-calculator.ts` with `computeProgressiveTax(taxableIncome, brackets)` — generic function reusable for federal and state graduated taxes
    - Returns total tax and per-bracket breakdown
    - _Requirements: 3.4, 3.5, 4.2_

  - [x] 8.2 Implement federal tax calculation
    - Implement `computeFederalTax(taxableIncome, filingStatus)` — apply 2025 brackets (10%, 12%, 22%, 24%, 32%, 35%, 37%), compute liability, bracket breakdown, marginal rate
    - Compute taxable income as AGI minus deductions; set liability to zero if taxable income ≤ 0
    - Add long-term capital gains tax at preferential rates
    - Compute effective tax rate and marginal tax rate
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x]* 8.3 Write property tests for federal tax
    - **Property 10: Progressive bracket tax is monotonically non-decreasing**
    - **Property 11: Zero or negative taxable income yields zero federal tax**
    - **Property 12: Bracket breakdown sums to total liability**
    - **Property 13: Effective and marginal rate correctness**
    - Create `tests/property/federal.property.ts`
    - **Validates: Requirements 3.3, 3.4, 3.5, 3.6, 3.7**

  - [x] 8.4 Implement state tax calculation
    - Implement `computeStateTax(taxableIncome, state)` — use state config to apply none/flat/graduated tax
    - Return zero for no-income-tax states
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [x]* 8.5 Write property tests for state tax
    - **Property 14: State tax for no-income-tax states is zero**
    - **Property 15: State tax computation matches config type**
    - Create `tests/property/state.property.ts`
    - **Validates: Requirements 4.2, 4.3, 4.4**

  - [x] 8.6 Implement tax credits application
    - Implement `applyCredits(federalLiability, credits)` — apply non-refundable credits (floor at zero), then refundable credits (excess recorded as additional refund)
    - _Requirements: 5.1, 5.2, 5.3_

  - [x]* 8.7 Write property test for credits
    - **Property 17: Non-refundable credits floor liability at zero; refundable credits generate refund**
    - Create `tests/property/credits.property.ts`
    - **Validates: Requirements 5.1, 5.2, 5.3**

  - [x] 8.8 Implement refund/amount owed calculation
    - Implement `computeRefundOrOwed(liability, withholding)` — for both federal and state
    - Sum federal withholding from all W-2s plus estimated payments; same for state
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x]* 8.9 Write property test for refund/owed
    - **Property 18: Refund/owed is withholding minus liability**
    - Create `tests/property/refund.property.ts`
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**

  - [x]* 8.10 Write unit tests for federal tax, state tax, credits, and refund
    - Create/extend `tests/unit/federal-tax.test.ts`, `tests/unit/state-tax.test.ts`, `tests/unit/credits.test.ts`
    - Test: specific bracket examples ($50k Single), zero income, bracket boundary, no-tax/flat/graduated states, non-refundable credits exceeding liability, refundable credit excess
    - _Requirements: 3.1–3.7, 4.1–4.5, 5.1–5.3, 6.1–6.6_

- [x] 9. Checkpoint — Tax Engine complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Report Generator
  - [x] 10.1 Implement formatting utilities
    - Create `src/report.ts` with `formatCurrency(amount)` → `"$1,234.56"` and `formatPercent(rate)` → `"24.56%"`
    - _Requirements: 7.2, 7.3_

  - [x] 10.2 Implement report generation
    - Implement `generateReport(result: TaxResult): TaxReport` — build sections for: income summary, income breakdown by source, AGI, deductions, taxable income, federal bracket breakdown, federal tax, state tax, credits, withholdings, effective/marginal rates, refund/owed
    - Conditionally include: rental property breakdown, Schedule C summary, charitable donations list, home office details, Schedule D summary, mortgage interest summary, car loan interest details
    - _Requirements: 7.1, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11_

  - [x]* 10.3 Write property tests for report
    - **Property 19: Report contains all required fields**
    - **Property 20: Currency and percentage formatting**
    - **Property 42: Report includes Schedule D summary when 1099-B data present**
    - **Property 43: Report includes mortgage interest summary when Form 1098 data present**
    - Create `tests/property/report.property.ts`
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11**

  - [x]* 10.4 Write unit tests for report
    - Create `tests/unit/report.test.ts`
    - Test: `formatCurrency(1234.5)` → `"$1,234.50"`, `formatPercent(0.2456)` → `"24.56%"`, report sections present for various input combinations
    - _Requirements: 7.1–7.11_

- [x] 11. Integration — orchestrator and end-to-end wiring
  - [x] 11.1 Implement the `calculateTax` orchestrator
    - Create `src/calculator.ts` with `calculateTax(input: TaxInput): TaxResult`
    - Wire the full pipeline in computation order: parse → rental → business + home office → capital gains → aggregate income → SE tax → AGI → mortgage interest → car loan interest → deductions → taxable income → federal tax + LTCG tax → credits → state tax → refund/owed → build TaxResult
    - Export public API from `src/index.ts`: `parseInput`, `printInput`, `calculateTax`, `generateReport`
    - _Requirements: 1.7, 3.1, 3.2, 9.3, 10.5, 16.10_

  - [x]* 11.2 Write integration tests
    - Create `tests/unit/integration.test.ts`
    - Test full `calculateTax` pipeline with a realistic multi-source input (W-2 + 1099-NEC + 1099-B + Form 1098 + rental property + small business + home office + charitable contributions + car loan interest + credits) and verify all output fields
    - Test edge case: zero income, single W-2 only, all deduction types
    - _Requirements: 1.7, 3.1–3.7, 6.1–6.6, 7.1, 9.1–9.4, 10.1–10.6, 11.1–11.6, 12.1–12.6, 13.1–13.7, 14.1–14.10, 15.1–15.10, 16.1–16.12_

- [x] 12. Final checkpoint — All tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document (43 properties)
- Unit tests validate specific examples and edge cases
- The design specifies TypeScript with Vitest and fast-check — all tasks use this stack
- All tax rules are encoded as configuration data in `tax-config.ts` and `state-tax-config.ts`
