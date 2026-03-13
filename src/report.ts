/**
 * Report Generator — formatting utilities and report generation.
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11
 */

import type { TaxResult, TaxReport, ReportSection, ReportLine } from './types';

/**
 * Format a number as US currency with two decimal places.
 * e.g. formatCurrency(1234.5) → "$1,234.50"
 *
 * Requirements: 7.2
 */
export function formatCurrency(amount: number): string {
  const formatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-$${formatted}` : `$${formatted}`;
}

/**
 * Format a decimal rate as a percentage with two decimal places.
 * e.g. formatPercent(0.2456) → "24.56%"
 *
 * Requirements: 7.3
 */
export function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`;
}

/**
 * Generate a full tax report from a TaxResult.
 *
 * Always includes: Income Summary, Income Breakdown, AGI, Deductions, Taxable Income,
 * Federal Tax Bracket Breakdown, Federal Tax, State Tax, Credits, Withholdings,
 * Rates, Federal Refund/Owed, State Refund/Owed.
 *
 * Conditionally includes: Rental Property Breakdown, Schedule C Summary,
 * Charitable Donations, Home Office Details, Schedule D Summary,
 * Mortgage Interest Summary, Car Loan Interest Details.
 *
 * Requirements: 7.1, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11
 */
export function generateReport(result: TaxResult): TaxReport {
  const sections: ReportSection[] = [];

  // --- Income Summary (Req 7.1) ---
  sections.push({
    title: 'Income Summary',
    lines: [
      { label: 'Total Gross Income', value: formatCurrency(result.incomeBreakdown.totalGross) },
    ],
  });

  // --- Income Breakdown by Source (Req 7.4) ---
  const breakdownLines: ReportLine[] = [];
  if (result.incomeBreakdown.w2Wages !== 0) {
    breakdownLines.push({ label: 'W-2 Wages', value: formatCurrency(result.incomeBreakdown.w2Wages) });
  }
  if (result.incomeBreakdown.nec1099 !== 0) {
    breakdownLines.push({ label: '1099-NEC Income', value: formatCurrency(result.incomeBreakdown.nec1099) });
  }
  if (result.incomeBreakdown.int1099 !== 0) {
    breakdownLines.push({ label: '1099-INT Interest', value: formatCurrency(result.incomeBreakdown.int1099) });
  }
  if (result.incomeBreakdown.div1099 !== 0) {
    breakdownLines.push({ label: '1099-DIV Dividends', value: formatCurrency(result.incomeBreakdown.div1099) });
  }
  if (result.incomeBreakdown.misc1099 !== 0) {
    breakdownLines.push({ label: '1099-MISC Income', value: formatCurrency(result.incomeBreakdown.misc1099) });
  }
  if (result.incomeBreakdown.shortTermCapitalGains !== 0) {
    breakdownLines.push({ label: 'Short-Term Capital Gains/Losses', value: formatCurrency(result.incomeBreakdown.shortTermCapitalGains) });
  }
  if (result.incomeBreakdown.longTermCapitalGains !== 0) {
    breakdownLines.push({ label: 'Long-Term Capital Gains/Losses', value: formatCurrency(result.incomeBreakdown.longTermCapitalGains) });
  }
  if (result.incomeBreakdown.netRentalIncome !== 0) {
    breakdownLines.push({ label: 'Net Rental Income', value: formatCurrency(result.incomeBreakdown.netRentalIncome) });
  }
  if (result.incomeBreakdown.netBusinessIncome !== 0) {
    breakdownLines.push({ label: 'Net Business Income', value: formatCurrency(result.incomeBreakdown.netBusinessIncome) });
  }
  sections.push({ title: 'Income Breakdown', lines: breakdownLines });

  // --- Rental Property Breakdown (Req 7.6) — conditional ---
  if (result.rentalDetails.length > 0) {
    const rentalLines: ReportLine[] = [];
    for (const r of result.rentalDetails) {
      rentalLines.push({ label: `${r.propertyName} — Gross Income`, value: formatCurrency(r.grossIncome) });
      rentalLines.push({ label: `${r.propertyName} — Total Expenses`, value: formatCurrency(r.totalExpenses) });
      rentalLines.push({ label: `${r.propertyName} — Depreciation`, value: formatCurrency(r.depreciation) });
      rentalLines.push({ label: `${r.propertyName} — Net Income`, value: formatCurrency(r.netIncome) });
    }
    sections.push({ title: 'Rental Property Breakdown', lines: rentalLines });
  }

  // --- Schedule C Summary (Req 7.7) — conditional ---
  if (result.scheduleCNetIncome !== undefined && result.input.smallBusiness) {
    sections.push({
      title: 'Schedule C Summary',
      lines: [
        { label: 'Gross Revenue', value: formatCurrency(result.input.smallBusiness.grossRevenue) },
        { label: 'Total Expenses', value: formatCurrency(result.input.smallBusiness.grossRevenue - result.scheduleCNetIncome) },
        { label: 'Net Business Income', value: formatCurrency(result.scheduleCNetIncome) },
      ],
    });
  }

  // --- Home Office Details (Req 7.9) — conditional ---
  if (result.homeOfficeDeduction) {
    sections.push({
      title: 'Home Office Deduction',
      lines: [
        { label: 'Method', value: result.homeOfficeDeduction.method },
        { label: 'Deduction Amount', value: formatCurrency(result.homeOfficeDeduction.amount) },
      ],
    });
  }

  // --- Schedule D Summary (Req 7.10) — conditional ---
  if (result.capitalGains) {
    sections.push({
      title: 'Schedule D Summary',
      lines: [
        { label: 'Total Short-Term Gains/Losses', value: formatCurrency(result.capitalGains.netShortTerm) },
        { label: 'Total Long-Term Gains/Losses', value: formatCurrency(result.capitalGains.netLongTerm) },
        { label: 'Net Capital Gain/Loss', value: formatCurrency(result.capitalGains.netCapitalGain) },
        { label: 'Capital Gains Tax', value: formatCurrency(result.capitalGains.longTermTax) },
      ],
    });
  }

  // --- Mortgage Interest Summary (Req 7.11) — conditional ---
  if (result.mortgageInterestDetails && result.mortgageInterestDetails.length > 0) {
    const mortgageLines: ReportLine[] = [];
    for (const m of result.mortgageInterestDetails) {
      mortgageLines.push({ label: `${m.lenderName} — Interest Paid`, value: formatCurrency(m.interestPaid) });
      mortgageLines.push({ label: `${m.lenderName} — Qualified Debt Limit`, value: formatCurrency(m.qualifiedDebtLimit) });
      mortgageLines.push({ label: `${m.lenderName} — Deductible Interest`, value: formatCurrency(m.deductibleInterest) });
    }
    sections.push({ title: 'Mortgage Interest Summary', lines: mortgageLines });
  }

  // --- Car Loan Interest Details — conditional ---
  if (result.carLoanInterestDetails && result.carLoanInterestDetails.length > 0) {
    const carLines: ReportLine[] = [];
    for (const c of result.carLoanInterestDetails) {
      carLines.push({ label: `${c.vehicleDescription} — Annual Interest`, value: formatCurrency(c.annualInterest) });
      carLines.push({ label: `${c.vehicleDescription} — Business Use`, value: formatPercent(c.businessUsePercentage) });
      carLines.push({ label: `${c.vehicleDescription} — Deductible Interest`, value: formatCurrency(c.deductibleInterest) });
    }
    sections.push({ title: 'Car Loan Interest Details', lines: carLines });
  }

  // --- Charitable Donations (Req 7.8) — conditional ---
  if (result.charitableDetails && result.input.charitableContributions.length > 0) {
    const charityLines: ReportLine[] = [];
    for (const c of result.input.charitableContributions) {
      charityLines.push({ label: `${c.organizationName} (${c.donationType})`, value: formatCurrency(c.amount) });
    }
    charityLines.push({ label: 'Deductible Cash', value: formatCurrency(result.charitableDetails.deductibleCash) });
    charityLines.push({ label: 'Deductible Property/Securities', value: formatCurrency(result.charitableDetails.deductibleProperty) });
    sections.push({ title: 'Charitable Donations', lines: charityLines });
  }

  // --- AGI (Req 7.1) ---
  sections.push({
    title: 'Adjusted Gross Income',
    lines: [
      { label: 'AGI', value: formatCurrency(result.agi) },
    ],
  });

  // --- Deductions (Req 7.1) ---
  sections.push({
    title: 'Deductions',
    lines: [
      { label: 'Deduction Type', value: result.deduction.type === 'standard' ? 'Standard' : 'Itemized' },
      { label: 'Deduction Amount', value: formatCurrency(result.deduction.amount) },
    ],
  });

  // --- Taxable Income (Req 7.1) ---
  sections.push({
    title: 'Taxable Income',
    lines: [
      { label: 'Taxable Income', value: formatCurrency(result.taxableIncome) },
    ],
  });

  // --- Federal Tax Bracket Breakdown (Req 7.5) ---
  const bracketLines: ReportLine[] = [];
  for (const b of result.federalTax.bracketBreakdown) {
    const maxLabel = b.bracketMax === Infinity ? '+' : formatCurrency(b.bracketMax);
    bracketLines.push({
      label: `${formatCurrency(b.bracketMin)} – ${maxLabel} @ ${formatPercent(b.rate)}`,
      value: formatCurrency(b.taxForBracket),
    });
  }
  sections.push({ title: 'Federal Tax Bracket Breakdown', lines: bracketLines });

  // --- Federal Tax (Req 7.1) ---
  sections.push({
    title: 'Federal Tax',
    lines: [
      { label: 'Federal Tax Liability', value: formatCurrency(result.federalTax.liability) },
    ],
  });

  // --- State Tax (Req 7.1) ---
  const stateTaxLines: ReportLine[] = [
    { label: 'State Tax Liability', value: formatCurrency(result.stateTax.liability) },
  ];
  if (result.stateTax.bracketBreakdown) {
    for (const b of result.stateTax.bracketBreakdown) {
      const maxLabel = b.bracketMax === Infinity ? '+' : formatCurrency(b.bracketMax);
      stateTaxLines.push({
        label: `${formatCurrency(b.bracketMin)} – ${maxLabel} @ ${formatPercent(b.rate)}`,
        value: formatCurrency(b.taxForBracket),
      });
    }
  }
  sections.push({ title: 'State Tax', lines: stateTaxLines });

  // --- Credits (Req 7.1) ---
  sections.push({
    title: 'Credits',
    lines: [
      { label: 'Adjusted Federal Liability (after credits)', value: formatCurrency(result.creditsApplied.adjustedLiability) },
      { label: 'Refundable Credits Excess', value: formatCurrency(result.creditsApplied.refundableCreditsExcess) },
    ],
  });

  // --- Withholdings (Req 7.1) ---
  sections.push({
    title: 'Withholdings',
    lines: [
      { label: 'Federal Withholding', value: formatCurrency(result.federal.withholding) },
      { label: 'State Withholding', value: formatCurrency(result.state.withholding) },
    ],
  });

  // --- Rates (Req 7.1) ---
  sections.push({
    title: 'Tax Rates',
    lines: [
      { label: 'Effective Tax Rate', value: formatPercent(result.effectiveTaxRate) },
      { label: 'Marginal Tax Rate', value: formatPercent(result.federalTax.marginalRate) },
    ],
  });

  // --- Federal Refund/Owed (Req 7.1) ---
  sections.push({
    title: 'Federal Refund/Owed',
    lines: [
      { label: 'Federal Refund', value: formatCurrency(result.federal.refund) },
      { label: 'Federal Amount Owed', value: formatCurrency(result.federal.owed) },
    ],
  });

  // --- State Refund/Owed (Req 7.1) ---
  sections.push({
    title: 'State Refund/Owed',
    lines: [
      { label: 'State Refund', value: formatCurrency(result.state.refund) },
      { label: 'State Amount Owed', value: formatCurrency(result.state.owed) },
    ],
  });

  return { sections };
}
