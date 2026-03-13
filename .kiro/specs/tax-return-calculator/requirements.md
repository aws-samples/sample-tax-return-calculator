# Requirements Document

## Introduction

A tax return calculation agent that accepts income data (W-2s, 1099s including 1099-B for capital gains/losses, rental properties, small businesses), deductions (charitable contributions, home office expenses, mortgage interest via Form 1098, business-use vehicle loan interest), and filing information to compute federal and state tax liability for the 2025/2026 US tax year. The agent estimates refunds or amounts owed and produces a summary report.

## Glossary

- **Tax_Agent**: The tax return calculation system that processes inputs and computes tax liability
- **Income_Parser**: The component responsible for parsing and validating income source data (W-2, 1099)
- **Tax_Engine**: The component that applies tax brackets, rates, and rules to compute liability
- **Report_Generator**: The component that produces the final tax summary report
- **W2_Data**: Wage and tax statement data including gross wages, federal/state withholding, Social Security and Medicare taxes
- **Form_1099_Data**: Income reported on 1099 forms including 1099-NEC (non-employee compensation), 1099-INT (interest), 1099-DIV (dividends), 1099-MISC (miscellaneous), and 1099-B (proceeds from broker and barter exchange transactions)
- **Form_1099B_Data**: Data from Form 1099-B reporting proceeds from the sale of stocks, bonds, mutual funds, and other securities, including date acquired, date sold, proceeds, cost basis, and whether the holding period is short-term or long-term
- **Form_1098_Data**: Mortgage interest statement data from Form 1098 including lender name, mortgage interest received, outstanding mortgage principal, loan origination date, and refund of overpaid interest
- **Rental_Property_Data**: Income and expense data for rental properties including gross rental income, mortgage interest, property taxes, insurance, repairs, maintenance, depreciation, and property management fees
- **Schedule_E**: The IRS form used to report rental property income and expenses
- **Small_Business_Data**: Income and expense data for a sole proprietorship or single-member LLC reported on Schedule C
- **Schedule_C**: The IRS form used to report profit or loss from a sole proprietorship or single-member LLC
- **Net_Business_Income**: Gross business revenue minus allowable business expenses
- **Charitable_Contribution**: A donation to a qualified tax-exempt organization, deductible as an Itemized_Deduction
- **Home_Office_Deduction**: A deduction for the business use of a taxpayer's home, calculated using either the simplified method or the regular method
- **Simplified_Home_Office_Method**: A flat rate of $5 per square foot of home office space, up to a maximum of 300 square feet ($1,500)
- **Regular_Home_Office_Method**: Actual expenses (mortgage interest, insurance, utilities, repairs, depreciation) prorated by the percentage of home used exclusively for business
- **Filing_Status**: The taxpayer's filing category: Single, Married Filing Jointly, Married Filing Separately, Head of Household, or Qualifying Surviving Spouse
- **Adjusted_Gross_Income (AGI)**: Total gross income minus above-the-line deductions
- **Taxable_Income**: AGI minus the greater of standard deduction or itemized deductions
- **Tax_Bracket**: A range of income taxed at a specific marginal rate
- **Standard_Deduction**: A fixed deduction amount based on Filing_Status for the 2025 tax year
- **Itemized_Deduction**: Individual deductions such as mortgage interest, state/local taxes (SALT), charitable contributions, medical expenses, and business-use vehicle loan interest
- **Mortgage_Interest_Deduction**: The deduction for interest paid on a qualified mortgage used to buy, build, or substantially improve a primary residence or second home
- **Qualified_Mortgage_Debt**: Mortgage debt eligible for the interest deduction, limited to $750,000 for loans originated after December 15, 2017, or $1,000,000 for loans originated on or before that date
- **Business_Vehicle_Interest_Deduction**: The deduction for interest paid on a car loan for a vehicle used for business purposes, deductible in proportion to the business-use percentage
- **Business_Use_Percentage**: The ratio of business miles driven to total miles driven for a vehicle, used to determine the deductible portion of vehicle-related expenses
- **Capital_Gain**: The profit from the sale of a capital asset (stock, bond, mutual fund) where proceeds exceed cost basis
- **Capital_Loss**: The loss from the sale of a capital asset where cost basis exceeds proceeds
- **Short_Term_Capital_Gain**: A capital gain on an asset held for one year or less, taxed at ordinary income rates
- **Long_Term_Capital_Gain**: A capital gain on an asset held for more than one year, taxed at preferential rates (0%, 15%, or 20% depending on taxable income and filing status)
- **Net_Capital_Gain**: Total capital gains minus total capital losses across all transactions
- **Capital_Loss_Deduction**: The deductible portion of net capital losses, limited to $3,000 per year ($1,500 for Married Filing Separately)
- **Schedule_D**: The IRS form used to report capital gains and losses from the sale of capital assets
- **Tax_Credit**: A direct reduction of tax liability (e.g., Child Tax Credit, Earned Income Tax Credit)
- **Effective_Tax_Rate**: Total tax liability divided by total gross income, expressed as a percentage
- **Marginal_Tax_Rate**: The tax rate applied to the last dollar of Taxable_Income

## Requirements

### Requirement 1: Income Data Input

**User Story:** As a taxpayer, I want to provide my W-2, 1099 (including 1099-B), Form 1098, rental property, and small business income data, so that the agent can calculate my total gross income and capture mortgage interest data.

#### Acceptance Criteria

1. WHEN W2_Data is provided, THE Income_Parser SHALL extract gross wages, federal tax withheld, state tax withheld, Social Security wages, and Medicare wages from the W2_Data
2. WHEN Form_1099_Data is provided, THE Income_Parser SHALL extract income amounts and classify each by 1099 type (1099-NEC, 1099-INT, 1099-DIV, 1099-MISC)
3. WHEN Form_1099B_Data is provided, THE Income_Parser SHALL extract date acquired, date sold, proceeds, cost basis, and holding period classification (short-term or long-term) for each transaction
4. WHEN Form_1098_Data is provided, THE Income_Parser SHALL extract lender name, mortgage interest received, outstanding mortgage principal, loan origination date, and refund of overpaid interest
5. WHEN Rental_Property_Data is provided, THE Income_Parser SHALL extract gross rental income, mortgage interest, property taxes, insurance, repairs, maintenance, depreciation, and property management fees for each rental property
6. WHEN Small_Business_Data is provided, THE Income_Parser SHALL extract gross business revenue and all categorized business expenses
7. WHEN multiple income source entries are provided (W2_Data, Form_1099_Data, Form_1099B_Data, Rental_Property_Data, or Small_Business_Data), THE Income_Parser SHALL aggregate all income sources into a total gross income
8. IF W2_Data, Form_1099_Data, Form_1099B_Data, Form_1098_Data, Rental_Property_Data, or Small_Business_Data contains missing required fields, THEN THE Income_Parser SHALL return a validation error identifying the missing fields
9. IF W2_Data or Form_1099_Data contains negative income amounts, THEN THE Income_Parser SHALL return a validation error identifying the invalid values
10. IF Form_1099B_Data contains a negative proceeds amount, THEN THE Income_Parser SHALL return a validation error identifying the invalid value
11. IF Form_1098_Data contains a negative mortgage interest received amount, THEN THE Income_Parser SHALL return a validation error identifying the invalid value

### Requirement 2: Filing Status and Deductions Input

**User Story:** As a taxpayer, I want to specify my filing status and deductions, so that the agent can determine my taxable income.

#### Acceptance Criteria

1. THE Tax_Agent SHALL accept a Filing_Status value of Single, Married Filing Jointly, Married Filing Separately, Head of Household, or Qualifying Surviving Spouse
2. IF an invalid Filing_Status is provided, THEN THE Tax_Agent SHALL return a validation error listing the valid Filing_Status options
3. WHEN Itemized_Deductions are provided, THE Tax_Agent SHALL sum all Itemized_Deduction amounts including Charitable_Contributions, Mortgage_Interest_Deduction (from Form_1098_Data), and Business_Vehicle_Interest_Deduction
4. WHEN no deduction preference is specified, THE Tax_Agent SHALL apply the Standard_Deduction for the given Filing_Status
5. WHEN both Standard_Deduction and Itemized_Deductions are available, THE Tax_Agent SHALL apply the greater of the two amounts
6. IF an Itemized_Deduction for state and local taxes (SALT) exceeds $10,000, THEN THE Tax_Agent SHALL cap the SALT deduction at $10,000
7. WHEN Charitable_Contribution data is provided, THE Tax_Agent SHALL include the total Charitable_Contribution amount as an Itemized_Deduction
8. IF total Charitable_Contributions in cash exceed 60% of Adjusted_Gross_Income, THEN THE Tax_Agent SHALL cap the deductible cash Charitable_Contribution amount at 60% of AGI
9. IF a Charitable_Contribution lacks a qualified organization name or donation amount, THEN THE Tax_Agent SHALL return a validation error identifying the missing fields

### Requirement 3: Federal Tax Calculation

**User Story:** As a taxpayer, I want the agent to calculate my federal tax liability using 2025 tax brackets, so that I know how much federal tax I owe.

#### Acceptance Criteria

1. THE Tax_Engine SHALL compute Adjusted_Gross_Income by subtracting above-the-line deductions from total gross income
2. THE Tax_Engine SHALL compute Taxable_Income by subtracting the applicable deduction (Standard_Deduction or Itemized_Deductions) from Adjusted_Gross_Income
3. IF Taxable_Income is less than or equal to zero, THEN THE Tax_Engine SHALL set federal tax liability to zero
4. WHEN Taxable_Income is greater than zero, THE Tax_Engine SHALL apply the 2025 federal tax brackets progressively based on Filing_Status
5. THE Tax_Engine SHALL use the following 2025 federal marginal rates: 10%, 12%, 22%, 24%, 32%, 35%, and 37%
6. THE Tax_Engine SHALL compute the Effective_Tax_Rate as federal tax liability divided by total gross income
7. THE Tax_Engine SHALL compute the Marginal_Tax_Rate as the rate of the highest Tax_Bracket that applies to the Taxable_Income

### Requirement 4: State Tax Calculation

**User Story:** As a taxpayer, I want the agent to calculate my state tax liability, so that I have a complete picture of my tax obligations.

#### Acceptance Criteria

1. THE Tax_Agent SHALL accept a state of residence as input
2. WHEN a state with a graduated income tax is specified, THE Tax_Engine SHALL apply that state's 2025 tax brackets progressively to Taxable_Income
3. WHEN a state with a flat income tax is specified, THE Tax_Engine SHALL apply that state's flat rate to Taxable_Income
4. WHEN a state with no income tax is specified (Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington, Wyoming), THE Tax_Engine SHALL set state tax liability to zero
5. IF an unrecognized state is provided, THEN THE Tax_Agent SHALL return a validation error listing valid state options

### Requirement 5: Tax Credits Application

**User Story:** As a taxpayer, I want to apply eligible tax credits, so that my final tax liability is reduced accurately.

#### Acceptance Criteria

1. WHEN Tax_Credit data is provided, THE Tax_Engine SHALL subtract each Tax_Credit amount from the computed federal tax liability
2. IF applying Tax_Credits reduces federal tax liability below zero, THEN THE Tax_Engine SHALL set federal tax liability to zero for non-refundable credits
3. IF a refundable Tax_Credit reduces federal tax liability below zero, THEN THE Tax_Engine SHALL record the negative amount as an additional refund

### Requirement 6: Refund or Amount Owed Estimation

**User Story:** As a taxpayer, I want to know whether I will receive a refund or owe additional taxes, so that I can plan my finances.

#### Acceptance Criteria

1. THE Tax_Engine SHALL compute total federal withholding by summing federal tax withheld from all W2_Data and estimated tax payments
2. THE Tax_Engine SHALL compute total state withholding by summing state tax withheld from all W2_Data and estimated state tax payments
3. WHEN total federal withholding exceeds federal tax liability, THE Tax_Engine SHALL report the difference as a federal refund
4. WHEN federal tax liability exceeds total federal withholding, THE Tax_Engine SHALL report the difference as federal amount owed
5. WHEN total state withholding exceeds state tax liability, THE Tax_Engine SHALL report the difference as a state refund
6. WHEN state tax liability exceeds total state withholding, THE Tax_Engine SHALL report the difference as state amount owed

### Requirement 7: Summary Report Generation

**User Story:** As a taxpayer, I want a clear summary report of my tax calculation, so that I can review all the details in one place.

#### Acceptance Criteria

1. THE Report_Generator SHALL produce a report containing: total gross income, Adjusted_Gross_Income, deduction type and amount applied, Taxable_Income, federal tax liability, state tax liability, total withholdings, Effective_Tax_Rate, Marginal_Tax_Rate, and refund or amount owed for both federal and state
2. THE Report_Generator SHALL format all monetary values as US dollars with two decimal places
3. THE Report_Generator SHALL format all percentage values with two decimal places
4. THE Report_Generator SHALL include a breakdown of income by source (W-2 wages, 1099-NEC, 1099-INT, 1099-DIV, 1099-MISC, 1099-B short-term capital gains/losses, 1099-B long-term capital gains/losses, rental property net income, small business net income)
5. THE Report_Generator SHALL include a line-by-line breakdown of the federal tax bracket calculation showing each bracket range, rate, and tax amount
6. WHEN Rental_Property_Data is present, THE Report_Generator SHALL include a per-property breakdown showing gross rental income, total expenses, depreciation, and net rental income
7. WHEN Small_Business_Data is present, THE Report_Generator SHALL include a Schedule C summary showing gross revenue, total expenses, and Net_Business_Income
8. WHEN Charitable_Contributions are present, THE Report_Generator SHALL include an itemized list of charitable donations with organization name, amount, and donation type
9. WHEN a Home_Office_Deduction is applied, THE Report_Generator SHALL include the calculation method used and the deduction amount
10. WHEN Form_1099B_Data is present, THE Report_Generator SHALL include a Schedule D summary showing total short-term gains/losses, total long-term gains/losses, Net_Capital_Gain, and applicable capital gains tax
11. WHEN Form_1098_Data is present, THE Report_Generator SHALL include a mortgage interest summary showing lender name, interest paid, qualified debt limit applied, and deductible mortgage interest amount

### Requirement 8: Input Data Parsing

**User Story:** As a taxpayer, I want to provide my tax data in a structured format, so that the agent can reliably process my information.

#### Acceptance Criteria

1. THE Income_Parser SHALL accept input data in JSON format
2. WHEN valid JSON input is provided, THE Income_Parser SHALL parse the JSON into internal data structures
3. IF invalid JSON is provided, THEN THE Income_Parser SHALL return a descriptive parse error indicating the location of the syntax issue
4. THE Income_Parser SHALL format internal data structures back into valid JSON (pretty-print)
5. FOR ALL valid input data, parsing then printing then parsing SHALL produce an equivalent data structure (round-trip property)

### Requirement 9: Self-Employment Tax Calculation

**User Story:** As a self-employed taxpayer, I want the agent to calculate my self-employment tax, so that my Social Security and Medicare obligations are included.

#### Acceptance Criteria

1. WHEN 1099-NEC income is present, THE Tax_Engine SHALL compute self-employment tax as 15.3% of 92.35% of net self-employment income (12.4% Social Security up to the wage base limit of $176,100 for 2025, plus 2.9% Medicare on all net self-employment income)
2. WHEN net self-employment income exceeds $200,000 for Single filers or $250,000 for Married Filing Jointly, THE Tax_Engine SHALL apply an additional 0.9% Medicare surtax on income above the threshold
3. THE Tax_Engine SHALL add self-employment tax to the total tax liability
4. THE Tax_Engine SHALL compute the deductible portion of self-employment tax as 50% of the self-employment tax amount and include the deductible portion as an above-the-line deduction in the AGI calculation

### Requirement 10: Rental Property Income Calculation

**User Story:** As a taxpayer with rental property, I want the agent to calculate my net rental income after expenses, so that my rental income is accurately reflected in my tax liability.

#### Acceptance Criteria

1. WHEN Rental_Property_Data is provided, THE Tax_Engine SHALL compute net rental income for each property as gross rental income minus allowable expenses (mortgage interest, property taxes, insurance, repairs, maintenance, depreciation, and property management fees)
2. WHEN multiple rental properties are provided, THE Tax_Engine SHALL compute net rental income separately for each property and aggregate the results into total net rental income
3. WHEN net rental income for a property is negative (a rental loss), THE Tax_Engine SHALL apply passive activity loss rules limiting the deductible rental loss to $25,000 for taxpayers with AGI of $100,000 or less
4. WHEN AGI exceeds $100,000, THE Tax_Engine SHALL reduce the $25,000 rental loss allowance by $1 for every $2 of AGI above $100,000, phasing out completely at $150,000 AGI
5. THE Tax_Engine SHALL include total net rental income (or allowable loss) in the Adjusted_Gross_Income calculation
6. IF Rental_Property_Data contains a depreciation amount exceeding the property cost basis divided by 27.5 years, THEN THE Tax_Engine SHALL cap annual depreciation at the cost basis divided by 27.5 years (straight-line residential depreciation)

### Requirement 11: Small Business Income Calculation

**User Story:** As a small business owner, I want the agent to calculate my net business income from my sole proprietorship, so that my business profit is accurately taxed.

#### Acceptance Criteria

1. WHEN Small_Business_Data is provided, THE Tax_Engine SHALL compute Net_Business_Income as gross business revenue minus total allowable business expenses
2. THE Tax_Engine SHALL accept business expenses categorized as: advertising, car and truck expenses, contract labor, insurance, legal and professional services, office expenses, rent or lease, supplies, taxes and licenses, travel, meals (at 50% deductibility), utilities, and other expenses
3. WHEN Net_Business_Income is positive, THE Tax_Engine SHALL include Net_Business_Income in total gross income and in the self-employment tax calculation
4. WHEN Net_Business_Income is negative (a business loss), THE Tax_Engine SHALL include the loss as a reduction to total gross income subject to excess business loss limitation rules
5. IF a business loss exceeds $305,000 for Single filers or $610,000 for Married Filing Jointly (2025 excess business loss threshold), THEN THE Tax_Engine SHALL cap the deductible business loss at the applicable threshold and carry forward the excess
6. IF Small_Business_Data contains a meal expense, THEN THE Tax_Engine SHALL apply a 50% deductibility limit to the meal expense amount

### Requirement 12: Charitable Donation Deductions

**User Story:** As a taxpayer who donates to charity, I want the agent to calculate my charitable contribution deductions, so that my donations reduce my taxable income.

#### Acceptance Criteria

1. WHEN Charitable_Contribution data is provided, THE Tax_Agent SHALL accept each donation with organization name, donation amount, and donation type (cash, property, or securities)
2. THE Tax_Agent SHALL sum all Charitable_Contributions and include the total as an Itemized_Deduction
3. IF total cash Charitable_Contributions exceed 60% of Adjusted_Gross_Income, THEN THE Tax_Agent SHALL cap the deductible cash contribution at 60% of AGI
4. IF total property or securities Charitable_Contributions exceed 30% of Adjusted_Gross_Income, THEN THE Tax_Agent SHALL cap the deductible property/securities contribution at 30% of AGI
5. IF a single non-cash Charitable_Contribution exceeds $500, THEN THE Tax_Agent SHALL flag the donation as requiring Form 8283 documentation
6. WHEN Charitable_Contributions are present and the taxpayer selects Standard_Deduction, THE Tax_Agent SHALL inform the taxpayer that Charitable_Contributions are only deductible when itemizing deductions

### Requirement 13: Home Office Deduction

**User Story:** As a taxpayer who works from home for business purposes, I want the agent to calculate my home office deduction, so that my work-from-home expenses reduce my taxable income.

#### Acceptance Criteria

1. THE Tax_Agent SHALL accept home office data including: total home square footage, dedicated office square footage, and calculation method preference (Simplified_Home_Office_Method or Regular_Home_Office_Method)
2. WHEN Simplified_Home_Office_Method is selected, THE Tax_Engine SHALL compute the deduction as $5 per square foot of dedicated office space up to a maximum of 300 square feet ($1,500 maximum deduction)
3. WHEN Regular_Home_Office_Method is selected, THE Tax_Engine SHALL compute the business-use percentage as dedicated office square footage divided by total home square footage
4. WHEN Regular_Home_Office_Method is selected, THE Tax_Engine SHALL apply the business-use percentage to actual home expenses (mortgage interest or rent, insurance, utilities, repairs, and depreciation) to compute the deduction
5. IF dedicated office square footage exceeds total home square footage, THEN THE Tax_Agent SHALL return a validation error indicating office space cannot exceed total home space
6. IF Home_Office_Deduction exceeds Net_Business_Income, THEN THE Tax_Engine SHALL cap the Home_Office_Deduction at Net_Business_Income (the deduction cannot create or increase a business loss)
7. THE Tax_Engine SHALL apply the Home_Office_Deduction as a business expense deduction reducing Net_Business_Income on Schedule C


### Requirement 14: Mortgage Interest Deduction (Form 1098)

**User Story:** As a taxpayer with a mortgage, I want the agent to calculate my mortgage interest deduction using Form 1098 data, so that the interest I pay on my home loan reduces my taxable income.

#### Acceptance Criteria

1. WHEN Form_1098_Data is provided, THE Tax_Agent SHALL use the lender name, loan origination date, outstanding mortgage principal, and mortgage interest received from the Form 1098 to compute the Mortgage_Interest_Deduction
2. WHEN the loan origination date is after December 15, 2017, THE Tax_Agent SHALL classify the mortgage as subject to the $750,000 Qualified_Mortgage_Debt limit
3. WHEN the loan origination date is on or before December 15, 2017, THE Tax_Agent SHALL classify the mortgage as subject to the $1,000,000 Qualified_Mortgage_Debt limit
4. WHEN the outstanding mortgage principal from Form_1098_Data exceeds the applicable Qualified_Mortgage_Debt limit, THE Tax_Agent SHALL compute the deductible mortgage interest as mortgage interest received multiplied by the ratio of the Qualified_Mortgage_Debt limit to the outstanding mortgage principal
5. WHEN the outstanding mortgage principal from Form_1098_Data is at or below the applicable Qualified_Mortgage_Debt limit, THE Tax_Agent SHALL include the full mortgage interest received as the Mortgage_Interest_Deduction
6. WHEN multiple Form_1098_Data entries are provided, THE Tax_Agent SHALL sum the outstanding mortgage principals and apply the applicable Qualified_Mortgage_Debt limit to the combined total
7. THE Tax_Agent SHALL include the computed Mortgage_Interest_Deduction as an Itemized_Deduction
8. IF Form_1098_Data is provided and the taxpayer selects Standard_Deduction, THE Tax_Agent SHALL inform the taxpayer that the Mortgage_Interest_Deduction is only deductible when itemizing deductions
9. IF Form_1098_Data contains a negative mortgage interest received amount, THEN THE Tax_Agent SHALL return a validation error identifying the invalid value
10. IF Form_1098_Data is missing lender name, loan origination date, outstanding mortgage principal, or mortgage interest received, THEN THE Tax_Agent SHALL return a validation error identifying the missing fields

### Requirement 15: Car Loan Interest Deduction

**User Story:** As a taxpayer who uses a vehicle for business purposes, I want the agent to calculate my car loan interest deduction, so that the business-use portion of my auto loan interest reduces my taxable income.

#### Acceptance Criteria

1. WHEN car loan interest data is provided, THE Tax_Agent SHALL accept each vehicle with vehicle description, annual loan interest paid, total miles driven, and business miles driven
2. THE Tax_Agent SHALL compute the Business_Use_Percentage as business miles driven divided by total miles driven
3. THE Tax_Agent SHALL compute the deductible car loan interest as annual loan interest paid multiplied by the Business_Use_Percentage
4. WHEN Business_Use_Percentage is zero (no business use), THE Tax_Agent SHALL set the deductible car loan interest to zero and inform the taxpayer that personal car loan interest is not deductible
5. WHEN multiple vehicles with business use are provided, THE Tax_Agent SHALL compute the deductible car loan interest for each vehicle separately and sum the results
6. THE Tax_Agent SHALL include the total deductible car loan interest as a business expense deduction on Schedule C (reducing Net_Business_Income) when the taxpayer has Small_Business_Data
7. IF the taxpayer has no Small_Business_Data but has business miles, THEN THE Tax_Agent SHALL include the deductible car loan interest as an Itemized_Deduction
8. IF car loan interest data contains a negative annual loan interest paid amount, THEN THE Tax_Agent SHALL return a validation error identifying the invalid value
9. IF business miles driven exceeds total miles driven, THEN THE Tax_Agent SHALL return a validation error indicating business miles cannot exceed total miles
10. IF car loan interest data is missing vehicle description, annual loan interest paid, total miles driven, or business miles driven, THEN THE Tax_Agent SHALL return a validation error identifying the missing fields


### Requirement 16: Capital Gains and Losses Calculation (Form 1099-B)

**User Story:** As a taxpayer who sold stocks, bonds, or other securities, I want the agent to calculate my capital gains and losses using Form 1099-B data, so that my investment income is accurately reflected in my tax liability.

#### Acceptance Criteria

1. WHEN Form_1099B_Data is provided, THE Tax_Engine SHALL classify each transaction as Short_Term_Capital_Gain or Long_Term_Capital_Gain based on the holding period (one year or less is short-term, more than one year is long-term)
2. WHEN Form_1099B_Data is provided, THE Tax_Engine SHALL compute the gain or loss for each transaction as proceeds minus cost basis
3. THE Tax_Engine SHALL compute total short-term capital gains and losses by summing all short-term transaction results
4. THE Tax_Engine SHALL compute total long-term capital gains and losses by summing all long-term transaction results
5. THE Tax_Engine SHALL compute Net_Capital_Gain as total short-term net plus total long-term net
6. WHEN net short-term capital gains are positive, THE Tax_Engine SHALL tax the net short-term gains at ordinary income rates by including the net short-term gains in total gross income
7. WHEN net long-term capital gains are positive, THE Tax_Engine SHALL apply preferential long-term capital gains rates of 0%, 15%, or 20% based on Taxable_Income and Filing_Status
8. WHEN Net_Capital_Gain is negative (a net capital loss), THE Tax_Engine SHALL limit the Capital_Loss_Deduction to $3,000 per year ($1,500 for Married Filing Separately)
9. WHEN a net capital loss exceeds the Capital_Loss_Deduction limit, THE Tax_Engine SHALL report the excess loss as a capital loss carryforward amount
10. THE Tax_Engine SHALL include Net_Capital_Gain (or the allowable Capital_Loss_Deduction) in the Adjusted_Gross_Income calculation
11. IF Form_1099B_Data contains a transaction with a missing date acquired, date sold, proceeds, or cost basis, THEN THE Income_Parser SHALL return a validation error identifying the missing fields
12. IF Form_1099B_Data contains a transaction with a negative proceeds amount, THEN THE Income_Parser SHALL return a validation error identifying the invalid value
