import type { TaxInput, IncomeBreakdown } from './types';
import { computeCapitalGains } from './capital-gains';
import { computeNetRentalIncome } from './rental';
import { computeNetBusinessIncome } from './business';

/**
 * Aggregate gross income from all sources.
 *
 * Sums W-2 wages, 1099 amounts by type, net short-term capital gains (if positive),
 * net long-term capital gains (if positive), net rental income, and net business income.
 */
export function aggregateGrossIncome(input: TaxInput): IncomeBreakdown {
  // 1. Sum all W-2 gross wages
  const w2Wages = input.w2s.reduce((sum, w2) => sum + w2.grossWages, 0);

  // 2. Sum 1099 amounts by type
  let nec1099 = 0;
  let int1099 = 0;
  let div1099 = 0;
  let misc1099 = 0;

  for (const f of input.form1099s) {
    switch (f.type) {
      case '1099-NEC':
        nec1099 += f.amount;
        break;
      case '1099-INT':
        int1099 += f.amount;
        break;
      case '1099-DIV':
        div1099 += f.amount;
        break;
      case '1099-MISC':
        misc1099 += f.amount;
        break;
    }
  }

  // 3. Capital gains — only positive net gains included in gross income
  const capGains = computeCapitalGains(input.form1099Bs);
  const shortTermCapitalGains = Math.max(0, capGains.netShortTerm);
  const longTermCapitalGains = Math.max(0, capGains.netLongTerm);

  // 4. Net rental income — sum per-property net incomes directly
  const netRentalIncome = input.rentalProperties.reduce(
    (sum, property) => sum + computeNetRentalIncome(property),
    0
  );

  // 5. Net business income
  const netBusinessIncome = input.smallBusiness
    ? computeNetBusinessIncome(input.smallBusiness)
    : 0;

  // 6. Total gross
  const totalGross =
    w2Wages +
    nec1099 +
    int1099 +
    div1099 +
    misc1099 +
    shortTermCapitalGains +
    longTermCapitalGains +
    netRentalIncome +
    netBusinessIncome;

  return {
    w2Wages,
    nec1099,
    int1099,
    div1099,
    misc1099,
    shortTermCapitalGains,
    longTermCapitalGains,
    netRentalIncome,
    netBusinessIncome,
    totalGross,
  };
}
