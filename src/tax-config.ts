import type { FederalTaxConfig } from './types';

export const federalTaxConfig: FederalTaxConfig = {
  brackets: {
    'Single': [
      { min: 0, max: 11925, rate: 0.10 },
      { min: 11925, max: 48475, rate: 0.12 },
      { min: 48475, max: 103350, rate: 0.22 },
      { min: 103350, max: 197300, rate: 0.24 },
      { min: 197300, max: 250525, rate: 0.32 },
      { min: 250525, max: 626350, rate: 0.35 },
      { min: 626350, max: Infinity, rate: 0.37 },
    ],
    'Married Filing Jointly': [
      { min: 0, max: 23850, rate: 0.10 },
      { min: 23850, max: 96950, rate: 0.12 },
      { min: 96950, max: 206700, rate: 0.22 },
      { min: 206700, max: 394600, rate: 0.24 },
      { min: 394600, max: 501050, rate: 0.32 },
      { min: 501050, max: 751600, rate: 0.35 },
      { min: 751600, max: Infinity, rate: 0.37 },
    ],
    'Married Filing Separately': [
      { min: 0, max: 11925, rate: 0.10 },
      { min: 11925, max: 48475, rate: 0.12 },
      { min: 48475, max: 103350, rate: 0.22 },
      { min: 103350, max: 197300, rate: 0.24 },
      { min: 197300, max: 250525, rate: 0.32 },
      { min: 250525, max: 375800, rate: 0.35 },
      { min: 375800, max: Infinity, rate: 0.37 },
    ],
    'Head of Household': [
      { min: 0, max: 17000, rate: 0.10 },
      { min: 17000, max: 64850, rate: 0.12 },
      { min: 64850, max: 103350, rate: 0.22 },
      { min: 103350, max: 197300, rate: 0.24 },
      { min: 197300, max: 250500, rate: 0.32 },
      { min: 250500, max: 626350, rate: 0.35 },
      { min: 626350, max: Infinity, rate: 0.37 },
    ],
    'Qualifying Surviving Spouse': [
      { min: 0, max: 23850, rate: 0.10 },
      { min: 23850, max: 96950, rate: 0.12 },
      { min: 96950, max: 206700, rate: 0.22 },
      { min: 206700, max: 394600, rate: 0.24 },
      { min: 394600, max: 501050, rate: 0.32 },
      { min: 501050, max: 751600, rate: 0.35 },
      { min: 751600, max: Infinity, rate: 0.37 },
    ],
  },

  standardDeduction: {
    'Single': 15000,
    'Married Filing Jointly': 30000,
    'Married Filing Separately': 15000,
    'Head of Household': 22500,
    'Qualifying Surviving Spouse': 30000,
  },

  socialSecurityWageBase: 176100,
  seTaxRate: 0.153,
  seIncomeMultiplier: 0.9235,

  medicareSurtaxThresholds: {
    'Single': 200000,
    'Married Filing Jointly': 250000,
    'Married Filing Separately': 125000,
    'Head of Household': 200000,
    'Qualifying Surviving Spouse': 250000,
  },
  medicareSurtaxRate: 0.009,

  saltCap: 10000,
  charitableCashCapRate: 0.60,
  charitablePropertyCapRate: 0.30,
  form8283Threshold: 500,

  rentalLossLimit: 25000,
  rentalLossPhaseoutStart: 100000,
  rentalLossPhaseoutEnd: 150000,

  excessBusinessLossLimit: {
    'Single': 305000,
    'Joint': 610000,
  },

  homeOfficeSimplifiedRate: 5,
  homeOfficeMaxSquareFeet: 300,

  longTermCapitalGainsBrackets: {
    'Single': [
      { min: 0, max: 48350, rate: 0.00 },
      { min: 48350, max: 533400, rate: 0.15 },
      { min: 533400, max: Infinity, rate: 0.20 },
    ],
    'Married Filing Jointly': [
      { min: 0, max: 96700, rate: 0.00 },
      { min: 96700, max: 600050, rate: 0.15 },
      { min: 600050, max: Infinity, rate: 0.20 },
    ],
    'Married Filing Separately': [
      { min: 0, max: 48350, rate: 0.00 },
      { min: 48350, max: 300025, rate: 0.15 },
      { min: 300025, max: Infinity, rate: 0.20 },
    ],
    'Head of Household': [
      { min: 0, max: 64750, rate: 0.00 },
      { min: 64750, max: 566700, rate: 0.15 },
      { min: 566700, max: Infinity, rate: 0.20 },
    ],
    'Qualifying Surviving Spouse': [
      { min: 0, max: 96700, rate: 0.00 },
      { min: 96700, max: 600050, rate: 0.15 },
      { min: 600050, max: Infinity, rate: 0.20 },
    ],
  },

  capitalLossLimit: {
    'default': 3000,
    'MarriedFilingSeparately': 1500,
  },

  qualifiedMortgageDebtLimitPost2017: 750000,
  qualifiedMortgageDebtLimitPre2017: 1000000,
  mortgageDebtCutoffDate: '2017-12-15',
};
