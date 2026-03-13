/**
 * Compute Adjusted Gross Income (AGI).
 * AGI = gross income minus above-the-line deductions (e.g., deductible half of SE tax).
 */
export function computeAGI(grossIncome: number, aboveTheLineDeductions: number): number {
  return grossIncome - aboveTheLineDeductions;
}
