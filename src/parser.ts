import type {
  TaxInput,
  Result,
  ValidationError,
  W2Data,
  Form1099Data,
  Form1099BData,
  Form1098Data,
  CarLoanInterestData,
  RentalPropertyData,
  SmallBusinessData,
  CharitableContribution,
  HomeOfficeData,
  FilingStatus,
} from './types';
import { stateTaxConfigs } from './state-tax-config';

const VALID_FILING_STATUSES: FilingStatus[] = [
  'Single',
  'Married Filing Jointly',
  'Married Filing Separately',
  'Head of Household',
  'Qualifying Surviving Spouse',
];

const VALID_1099_TYPES = ['1099-NEC', '1099-INT', '1099-DIV', '1099-MISC'] as const;
const VALID_HOLDING_PERIODS = ['short-term', 'long-term'] as const;
const VALID_HOME_OFFICE_METHODS = ['simplified', 'regular'] as const;
const VALID_STATES = Object.keys(stateTaxConfigs);

// ============================================================
// Individual Validators
// ============================================================

export function validateW2(data: unknown, prefix = 'w2'): Result<W2Data, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  const requiredStrings = ['employerName'];
  const requiredNumbers = ['grossWages', 'federalTaxWithheld', 'stateTaxWithheld', 'socialSecurityWages', 'medicareWages'];

  for (const f of requiredStrings) {
    if (obj[f] === undefined || obj[f] === null) {
      errors.push({ field: `${prefix}.${f}`, message: 'is required' });
    }
  }

  for (const f of requiredNumbers) {
    if (obj[f] === undefined || obj[f] === null) {
      errors.push({ field: `${prefix}.${f}`, message: 'is required' });
    } else if (typeof obj[f] === 'number' && (obj[f] as number) < 0) {
      errors.push({ field: `${prefix}.${f}`, message: 'must not be negative' });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as W2Data };
}

export function validateForm1099(data: unknown, prefix = 'form1099'): Result<Form1099Data, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  if (obj.type === undefined || obj.type === null) {
    errors.push({ field: `${prefix}.type`, message: 'is required' });
  } else if (!VALID_1099_TYPES.includes(obj.type as typeof VALID_1099_TYPES[number])) {
    errors.push({ field: `${prefix}.type`, message: `must be one of ${VALID_1099_TYPES.join(', ')}` });
  }

  if (obj.payerName === undefined || obj.payerName === null) {
    errors.push({ field: `${prefix}.payerName`, message: 'is required' });
  }

  if (obj.amount === undefined || obj.amount === null) {
    errors.push({ field: `${prefix}.amount`, message: 'is required' });
  } else if (typeof obj.amount === 'number' && obj.amount < 0) {
    errors.push({ field: `${prefix}.amount`, message: 'must not be negative' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as Form1099Data };
}

export function validateForm1099B(data: unknown, prefix = 'form1099B'): Result<Form1099BData, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  const requiredStrings = ['description', 'dateAcquired', 'dateSold'];
  for (const f of requiredStrings) {
    if (obj[f] === undefined || obj[f] === null) {
      errors.push({ field: `${prefix}.${f}`, message: 'is required' });
    }
  }

  if (obj.proceeds === undefined || obj.proceeds === null) {
    errors.push({ field: `${prefix}.proceeds`, message: 'is required' });
  } else if (typeof obj.proceeds === 'number' && obj.proceeds < 0) {
    errors.push({ field: `${prefix}.proceeds`, message: 'must not be negative' });
  }

  if (obj.costBasis === undefined || obj.costBasis === null) {
    errors.push({ field: `${prefix}.costBasis`, message: 'is required' });
  }

  if (obj.holdingPeriod === undefined || obj.holdingPeriod === null) {
    errors.push({ field: `${prefix}.holdingPeriod`, message: 'is required' });
  } else if (!VALID_HOLDING_PERIODS.includes(obj.holdingPeriod as typeof VALID_HOLDING_PERIODS[number])) {
    errors.push({ field: `${prefix}.holdingPeriod`, message: `must be one of ${VALID_HOLDING_PERIODS.join(', ')}` });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as Form1099BData };
}

export function validateForm1098(data: unknown, prefix = 'form1098'): Result<Form1098Data, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  if (obj.lenderName === undefined || obj.lenderName === null) {
    errors.push({ field: `${prefix}.lenderName`, message: 'is required' });
  }
  if (obj.loanOriginationDate === undefined || obj.loanOriginationDate === null) {
    errors.push({ field: `${prefix}.loanOriginationDate`, message: 'is required' });
  }
  if (obj.outstandingMortgagePrincipal === undefined || obj.outstandingMortgagePrincipal === null) {
    errors.push({ field: `${prefix}.outstandingMortgagePrincipal`, message: 'is required' });
  }
  if (obj.refundOfOverpaidInterest === undefined || obj.refundOfOverpaidInterest === null) {
    errors.push({ field: `${prefix}.refundOfOverpaidInterest`, message: 'is required' });
  }

  if (obj.mortgageInterestReceived === undefined || obj.mortgageInterestReceived === null) {
    errors.push({ field: `${prefix}.mortgageInterestReceived`, message: 'is required' });
  } else if (typeof obj.mortgageInterestReceived === 'number' && obj.mortgageInterestReceived < 0) {
    errors.push({ field: `${prefix}.mortgageInterestReceived`, message: 'must not be negative' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as Form1098Data };
}

export function validateCarLoanInterest(data: unknown, prefix = 'carLoanInterest'): Result<CarLoanInterestData, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  if (obj.vehicleDescription === undefined || obj.vehicleDescription === null) {
    errors.push({ field: `${prefix}.vehicleDescription`, message: 'is required' });
  }

  if (obj.annualLoanInterestPaid === undefined || obj.annualLoanInterestPaid === null) {
    errors.push({ field: `${prefix}.annualLoanInterestPaid`, message: 'is required' });
  } else if (typeof obj.annualLoanInterestPaid === 'number' && obj.annualLoanInterestPaid < 0) {
    errors.push({ field: `${prefix}.annualLoanInterestPaid`, message: 'must not be negative' });
  }

  if (obj.totalMilesDriven === undefined || obj.totalMilesDriven === null) {
    errors.push({ field: `${prefix}.totalMilesDriven`, message: 'is required' });
  }

  if (obj.businessMilesDriven === undefined || obj.businessMilesDriven === null) {
    errors.push({ field: `${prefix}.businessMilesDriven`, message: 'is required' });
  }

  // Cross-field: business miles <= total miles (only if both present and numeric)
  if (
    typeof obj.businessMilesDriven === 'number' &&
    typeof obj.totalMilesDriven === 'number' &&
    obj.businessMilesDriven > obj.totalMilesDriven
  ) {
    errors.push({ field: `${prefix}.businessMilesDriven`, message: 'must not exceed totalMilesDriven' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as CarLoanInterestData };
}

export function validateRentalProperty(data: unknown, prefix = 'rentalProperty'): Result<RentalPropertyData, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  if (obj.propertyName === undefined || obj.propertyName === null) {
    errors.push({ field: `${prefix}.propertyName`, message: 'is required' });
  }

  const numericFields = [
    'grossRentalIncome', 'mortgageInterest', 'propertyTaxes', 'insurance',
    'repairs', 'maintenance', 'depreciation', 'propertyManagementFees', 'costBasis',
  ];

  for (const f of numericFields) {
    if (obj[f] === undefined || obj[f] === null) {
      errors.push({ field: `${prefix}.${f}`, message: 'is required' });
    } else if (typeof obj[f] === 'number' && (obj[f] as number) < 0) {
      errors.push({ field: `${prefix}.${f}`, message: 'must not be negative' });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as RentalPropertyData };
}

export function validateSmallBusiness(data: unknown, prefix = 'smallBusiness'): Result<SmallBusinessData, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  if (obj.businessName === undefined || obj.businessName === null) {
    errors.push({ field: `${prefix}.businessName`, message: 'is required' });
  }

  if (obj.grossRevenue === undefined || obj.grossRevenue === null) {
    errors.push({ field: `${prefix}.grossRevenue`, message: 'is required' });
  } else if (typeof obj.grossRevenue === 'number' && obj.grossRevenue < 0) {
    errors.push({ field: `${prefix}.grossRevenue`, message: 'must not be negative' });
  }

  // Validate expenses object
  if (obj.expenses === undefined || obj.expenses === null || typeof obj.expenses !== 'object') {
    errors.push({ field: `${prefix}.expenses`, message: 'is required' });
  } else {
    const expenses = obj.expenses as Record<string, unknown>;
    const expenseFields = [
      'advertising', 'carAndTruck', 'contractLabor', 'insurance',
      'legalAndProfessional', 'officeExpenses', 'rentOrLease', 'supplies',
      'taxesAndLicenses', 'travel', 'meals', 'utilities', 'other',
    ];
    for (const f of expenseFields) {
      if (expenses[f] === undefined || expenses[f] === null) {
        errors.push({ field: `${prefix}.expenses.${f}`, message: 'is required' });
      } else if (typeof expenses[f] === 'number' && (expenses[f] as number) < 0) {
        errors.push({ field: `${prefix}.expenses.${f}`, message: 'must not be negative' });
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as SmallBusinessData };
}

export function validateCharitableContributions(data: unknown, prefix = 'charitableContributions'): Result<CharitableContribution[], ValidationError[]> {
  const errors: ValidationError[] = [];
  if (!Array.isArray(data)) {
    return { ok: false, errors: [{ field: prefix, message: 'must be an array' }] };
  }

  const validDonationTypes = ['cash', 'property', 'securities'];
  const validated: CharitableContribution[] = [];

  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    const itemPrefix = `${prefix}[${i}]`;

    if (item === null || typeof item !== 'object') {
      errors.push({ field: itemPrefix, message: 'must be an object' });
      continue;
    }

    const obj = item as Record<string, unknown>;

    if (obj.organizationName === undefined || obj.organizationName === null) {
      errors.push({ field: `${itemPrefix}.organizationName`, message: 'is required' });
    }

    if (obj.amount === undefined || obj.amount === null) {
      errors.push({ field: `${itemPrefix}.amount`, message: 'is required' });
    } else if (typeof obj.amount === 'number' && obj.amount < 0) {
      errors.push({ field: `${itemPrefix}.amount`, message: 'must not be negative' });
    }

    if (obj.donationType === undefined || obj.donationType === null) {
      errors.push({ field: `${itemPrefix}.donationType`, message: 'is required' });
    } else if (!validDonationTypes.includes(obj.donationType as string)) {
      errors.push({ field: `${itemPrefix}.donationType`, message: `must be one of ${validDonationTypes.join(', ')}` });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: data as unknown as CharitableContribution[] };
}

export function validateHomeOffice(data: unknown, prefix = 'homeOffice'): Result<HomeOfficeData, ValidationError[]> {
  const errors: ValidationError[] = [];
  if (data === null || typeof data !== 'object') {
    return { ok: false, errors: [{ field: prefix, message: 'must be an object' }] };
  }
  const obj = data as Record<string, unknown>;

  if (obj.totalHomeSquareFootage === undefined || obj.totalHomeSquareFootage === null) {
    errors.push({ field: `${prefix}.totalHomeSquareFootage`, message: 'is required' });
  }

  if (obj.dedicatedOfficeSquareFootage === undefined || obj.dedicatedOfficeSquareFootage === null) {
    errors.push({ field: `${prefix}.dedicatedOfficeSquareFootage`, message: 'is required' });
  }

  if (obj.method === undefined || obj.method === null) {
    errors.push({ field: `${prefix}.method`, message: 'is required' });
  } else if (!VALID_HOME_OFFICE_METHODS.includes(obj.method as typeof VALID_HOME_OFFICE_METHODS[number])) {
    errors.push({ field: `${prefix}.method`, message: `must be one of ${VALID_HOME_OFFICE_METHODS.join(', ')}` });
  } else if (obj.method === 'regular') {
    // actualExpenses required for regular method
    if (obj.actualExpenses === undefined || obj.actualExpenses === null) {
      errors.push({ field: `${prefix}.actualExpenses`, message: 'is required when method is regular' });
    }
  }

  // Cross-field: office sq ft <= total home sq ft
  if (
    typeof obj.dedicatedOfficeSquareFootage === 'number' &&
    typeof obj.totalHomeSquareFootage === 'number' &&
    obj.dedicatedOfficeSquareFootage > obj.totalHomeSquareFootage
  ) {
    errors.push({ field: `${prefix}.dedicatedOfficeSquareFootage`, message: 'must not exceed totalHomeSquareFootage' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as HomeOfficeData };
}

// ============================================================
// Main Parser (updated to call validators)
// ============================================================

/**
 * Parse a JSON string into a validated TaxInput.
 *
 * 1. Attempts JSON.parse — returns a descriptive error with position info on failure.
 * 2. Validates the parsed value is a non-null object (not array, not primitive).
 * 3. Sets default values for optional array/number fields that are missing.
 * 4. Validates filingStatus, state, and all income source arrays.
 * 5. Returns the TaxInput value or accumulated validation errors.
 */
export function parseInput(jsonString: string): Result<TaxInput, ValidationError[]> {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonString);
  } catch (err) {
    const message =
      err instanceof SyntaxError ? err.message : 'Invalid JSON';
    return {
      ok: false,
      errors: [{ field: 'root', message: `JSON parse error: ${message}` }],
    };
  }

  // Must be a non-null, non-array object
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      errors: [
        {
          field: 'root',
          message: 'Input must be a JSON object',
        },
      ],
    };
  }

  const obj = raw as Record<string, unknown>;

  // Apply defaults for optional array fields
  if (!Array.isArray(obj.w2s)) obj.w2s = [];
  if (!Array.isArray(obj.form1099s)) obj.form1099s = [];
  if (!Array.isArray(obj.form1099Bs)) obj.form1099Bs = [];
  if (!Array.isArray(obj.form1098s)) obj.form1098s = [];
  if (!Array.isArray(obj.carLoanInterest)) obj.carLoanInterest = [];
  if (!Array.isArray(obj.rentalProperties)) obj.rentalProperties = [];
  if (!Array.isArray(obj.charitableContributions)) obj.charitableContributions = [];
  if (!Array.isArray(obj.credits)) obj.credits = [];

  // Apply defaults for optional numeric fields
  if (typeof obj.estimatedFederalPayments !== 'number') obj.estimatedFederalPayments = 0;
  if (typeof obj.estimatedStatePayments !== 'number') obj.estimatedStatePayments = 0;

  const errors: ValidationError[] = [];

  // Validate filingStatus
  if (obj.filingStatus === undefined || obj.filingStatus === null) {
    errors.push({ field: 'filingStatus', message: 'is required' });
  } else if (!VALID_FILING_STATUSES.includes(obj.filingStatus as FilingStatus)) {
    errors.push({
      field: 'filingStatus',
      message: `must be one of ${VALID_FILING_STATUSES.join(', ')}`,
    });
  }

  // Validate state
  if (obj.state === undefined || obj.state === null) {
    errors.push({ field: 'state', message: 'is required' });
  } else if (!VALID_STATES.includes(obj.state as string)) {
    errors.push({
      field: 'state',
      message: `must be a recognized state`,
    });
  }

  // Validate W-2s
  const w2s = obj.w2s as unknown[];
  for (let i = 0; i < w2s.length; i++) {
    const result = validateW2(w2s[i], `w2s[${i}]`);
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate 1099s
  const form1099s = obj.form1099s as unknown[];
  for (let i = 0; i < form1099s.length; i++) {
    const result = validateForm1099(form1099s[i], `form1099s[${i}]`);
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate 1099-Bs
  const form1099Bs = obj.form1099Bs as unknown[];
  for (let i = 0; i < form1099Bs.length; i++) {
    const result = validateForm1099B(form1099Bs[i], `form1099Bs[${i}]`);
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate 1098s
  const form1098s = obj.form1098s as unknown[];
  for (let i = 0; i < form1098s.length; i++) {
    const result = validateForm1098(form1098s[i], `form1098s[${i}]`);
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate car loan interest
  const carLoanInterest = obj.carLoanInterest as unknown[];
  for (let i = 0; i < carLoanInterest.length; i++) {
    const result = validateCarLoanInterest(carLoanInterest[i], `carLoanInterest[${i}]`);
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate rental properties
  const rentalProperties = obj.rentalProperties as unknown[];
  for (let i = 0; i < rentalProperties.length; i++) {
    const result = validateRentalProperty(rentalProperties[i], `rentalProperties[${i}]`);
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate small business (optional)
  if (obj.smallBusiness !== undefined && obj.smallBusiness !== null) {
    const result = validateSmallBusiness(obj.smallBusiness, 'smallBusiness');
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate home office (optional)
  if (obj.homeOffice !== undefined && obj.homeOffice !== null) {
    const result = validateHomeOffice(obj.homeOffice, 'homeOffice');
    if (!result.ok) errors.push(...result.errors);
  }

  // Validate charitable contributions
  const contributions = obj.charitableContributions as unknown[];
  if (contributions.length > 0) {
    const result = validateCharitableContributions(contributions, 'charitableContributions');
    if (!result.ok) errors.push(...result.errors);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: obj as unknown as TaxInput };
}

/**
 * Serialize a TaxInput to a pretty-printed JSON string (2-space indent).
 */
export function printInput(input: TaxInput): string {
  return JSON.stringify(input, null, 2);
}
