import type {
  TaxInput,
  TaxResult,
  CapitalGainsResult,
  CarLoanDeductionResult,
} from './types';
import { computeTotalRentalIncome } from './rental';
import { computeNetBusinessIncome, applyExcessBusinessLossLimit, applyHomeOfficeDeduction } from './business';
import { computeCapitalGains, applyCapitalLossLimit, computeLongTermCapitalGainsTax } from './capital-gains';
import { aggregateGrossIncome } from './income';
import { computeSelfEmploymentTax } from './se-tax';
import { computeAGI } from './agi';
import { computeMortgageInterestDeduction } from './mortgage';
import { computeCarLoanInterestDeduction, routeCarLoanInterest } from './car-loan';
import { computeCharitableDeduction } from './charitable';
import { computeDeductions } from './deductions';
import { computeFederalTax } from './federal-tax';
import { applyCredits } from './credits';
import { computeStateTax } from './state-tax';
import { computeRefundOrOwed, computeFederalWithholding, computeStateWithholding } from './refund';

/**
 * Top-level orchestrator: wires the full tax computation pipeline.
 * Requirements: 1.7, 3.1, 3.2, 9.3, 10.5, 16.10
 */
export function calculateTax(input: TaxInput): TaxResult {
  // ── Step 1: Rental income (Schedule E) ──
  // We need a preliminary AGI for passive loss rules. Use 0 initially,
  // then recompute after AGI is known.
  const rentalPreliminary = computeTotalRentalIncome(input.rentalProperties, 0);

  // ── Step 2: Business income (Schedule C) + home office + car loan interest ──
  let scheduleCNetIncome: number | undefined;
  let homeOfficeResult: { method: string; amount: number } | undefined;
  const hasSmallBusiness = !!input.smallBusiness;

  // Compute car loan interest deduction and routing
  const carLoanResult = computeCarLoanInterestDeduction(input.carLoanInterest);
  const carLoanRouting = routeCarLoanInterest(carLoanResult.totalDeductible, hasSmallBusiness);

  if (input.smallBusiness) {
    let netBiz = computeNetBusinessIncome(input.smallBusiness);

    // Subtract car loan interest routed to Schedule C
    netBiz -= carLoanRouting.scheduleC;

    // Apply home office deduction (capped at net business income)
    if (input.homeOffice) {
      const hoResult = applyHomeOfficeDeduction(input.homeOffice, netBiz);
      homeOfficeResult = { method: input.homeOffice.method, amount: hoResult.deduction };
      netBiz = hoResult.adjustedNetBusinessIncome;
    }

    // Apply excess business loss limitation if loss
    if (netBiz < 0) {
      const lossResult = applyExcessBusinessLossLimit(Math.abs(netBiz), input.filingStatus);
      scheduleCNetIncome = -lossResult.deductibleLoss;
    } else {
      scheduleCNetIncome = netBiz;
    }
  }

  // ── Step 3: Capital gains and losses (Schedule D) ──
  const capGainsRaw = computeCapitalGains(input.form1099Bs);
  const capitalLossLimit = applyCapitalLossLimit(capGainsRaw.netCapitalGain, input.filingStatus);

  // ── Step 4: Aggregate gross income ──
  const incomeBreakdown = aggregateGrossIncome(input);

  // ── Step 5: Self-employment tax ──
  // Net SE income = 1099-NEC income + net business income (if positive from Schedule C)
  const netSEIncome = incomeBreakdown.nec1099 + (scheduleCNetIncome !== undefined && scheduleCNetIncome > 0 ? scheduleCNetIncome : 0);
  const seResult = computeSelfEmploymentTax(netSEIncome, input.filingStatus);

  // ── Step 6: Compute AGI ──
  const aboveTheLineDeductions = seResult.deductibleHalf;
  const agi = computeAGI(incomeBreakdown.totalGross, aboveTheLineDeductions);

  // ── Recompute rental with actual AGI for passive loss rules ──
  const rentalResult = computeTotalRentalIncome(input.rentalProperties, agi);

  // ── Step 7: Mortgage interest deduction ──
  const mortgageResult = computeMortgageInterestDeduction(input.form1098s);

  // ── Step 8: Car loan interest for itemized (already computed above) ──
  // carLoanRouting.itemized is the amount routed to itemized deductions

  // ── Step 9: Charitable deduction with AGI caps ──
  const charitableResult = computeCharitableDeduction(input.charitableContributions, agi);

  // ── Step 10: Deductions (standard vs. itemized) ──
  const deductionResult = computeDeductions(
    input.filingStatus,
    input.itemizedDeductions,
    agi,
    charitableResult.totalDeductible,
    mortgageResult.totalDeductible,
    carLoanRouting.itemized,
    input.charitableContributions,
    input.form1098s
  );

  // ── Step 11: Taxable income ──
  const taxableIncome = Math.max(0, agi - deductionResult.amount);

  // ── Step 12: Federal tax + LTCG tax ──
  const federalTaxResult = computeFederalTax(taxableIncome, input.filingStatus);
  const ltcgResult = computeLongTermCapitalGainsTax(
    Math.max(0, capGainsRaw.netLongTerm),
    taxableIncome,
    input.filingStatus
  );
  // Total federal liability = ordinary income tax + LTCG tax + SE tax
  const totalFederalLiability = federalTaxResult.liability + ltcgResult.tax + seResult.seTax;

  // ── Step 13: Apply credits ──
  const creditsResult = applyCredits(totalFederalLiability, input.credits);

  // ── Step 14: State tax ──
  const stateTaxResult = computeStateTax(taxableIncome, input.state);

  // ── Step 15: Refund or amount owed ──
  const federalWithholding = computeFederalWithholding(input.w2s, input.estimatedFederalPayments);
  const stateWithholding = computeStateWithholding(input.w2s, input.estimatedStatePayments);

  const federalRefundOwed = computeRefundOrOwed(
    creditsResult.adjustedLiability - creditsResult.refundableCreditsExcess,
    federalWithholding
  );
  const stateRefundOwed = computeRefundOrOwed(stateTaxResult.liability, stateWithholding);

  // ── Step 16: Effective tax rate ──
  const effectiveTaxRate = incomeBreakdown.totalGross > 0
    ? federalTaxResult.liability / incomeBreakdown.totalGross
    : 0;

  // ── Build capital gains result ──
  const capitalGains: CapitalGainsResult | undefined = input.form1099Bs.length > 0
    ? {
        ...capGainsRaw,
        allowableDeduction: capitalLossLimit.allowableDeduction,
        carryforward: capitalLossLimit.carryforward,
        longTermTax: ltcgResult.tax,
        longTermTaxRate: ltcgResult.rate,
      }
    : undefined;

  // ── Build car loan interest details with routing info ──
  const carLoanInterestDetails: CarLoanDeductionResult[] | undefined =
    carLoanResult.perVehicle.length > 0
      ? carLoanResult.perVehicle.map(v => ({
          ...v,
          routedTo: hasSmallBusiness ? 'scheduleC' as const : 'itemized' as const,
        }))
      : undefined;

  // ── Build TaxResult ──
  return {
    input,
    incomeBreakdown,
    rentalDetails: rentalResult.perProperty,
    scheduleCNetIncome,
    homeOfficeDeduction: homeOfficeResult,
    capitalGains,
    mortgageInterestDetails: input.form1098s.length > 0 ? mortgageResult.perMortgage : undefined,
    carLoanInterestDetails,
    selfEmploymentTax: seResult.seTax > 0
      ? { seTax: seResult.seTax, deductibleHalf: seResult.deductibleHalf }
      : undefined,
    agi,
    deduction: {
      type: deductionResult.type,
      amount: deductionResult.amount,
      details: deductionResult.details,
    },
    taxableIncome,
    federalTax: {
      liability: federalTaxResult.liability,
      bracketBreakdown: federalTaxResult.bracketBreakdown,
      marginalRate: federalTaxResult.marginalRate,
    },
    creditsApplied: creditsResult,
    stateTax: stateTaxResult,
    effectiveTaxRate,
    federal: {
      withholding: federalWithholding,
      refund: federalRefundOwed.refund,
      owed: federalRefundOwed.owed,
    },
    state: {
      withholding: stateWithholding,
      refund: stateRefundOwed.refund,
      owed: stateRefundOwed.owed,
    },
    charitableDetails: input.charitableContributions.length > 0
      ? {
          deductibleCash: charitableResult.deductibleCash,
          deductibleProperty: charitableResult.deductibleProperty,
          form8283Required: charitableResult.form8283Required,
        }
      : undefined,
    standardDeductionInfoMessages: deductionResult.standardDeductionInfoMessages,
  };
}
