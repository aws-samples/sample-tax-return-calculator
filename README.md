# Sample Tax Return Calculator

A TypeScript library for estimating US federal and state income tax, built with Kiro using spec-driven development and property-based testing.

> **⚠️ Disclaimer:** This library is provided for educational and informational purposes only. It is not a substitute for professional tax advice. Tax laws are complex and change frequently. Always verify results with a Certified Public Accountant (CPA), Enrolled Agent (EA), or other licensed tax professional before making any financial decisions or filing a tax return. The authors assume no liability for the accuracy of calculations or any consequences arising from the use of this software.

## Features

- Federal income tax calculation with 2025 brackets
- State income tax for 50 states + DC (flat, graduated, and no-income-tax states)
- W-2 wages, 1099-INT, 1099-DIV, 1099-NEC, 1099-MISC income
- Capital gains/losses (short-term and long-term) with Schedule D logic
- Self-employment tax (Schedule SE)
- Small business income/expenses (Schedule C)
- Home office deduction (simplified and regular methods)
- Mortgage interest deduction (Form 1098) with qualified debt limits
- Car loan interest (business use percentage)
- Rental property income and expenses
- Charitable contribution deductions with AGI caps
- Standard vs. itemized deduction comparison
- Tax credits (refundable and non-refundable)
- Refund/amount owed calculation
- Formatted tax report generation

## Installation

```bash
npm install sample-tax-return-calculator
```

## Quick Start

```typescript
import { parseInput, calculateTax, generateReport } from 'sample-tax-return-calculator';

const json = JSON.stringify({
  filingStatus: 'Single',
  state: 'Texas',
  w2s: [{
    employerName: 'Acme Corp',
    grossWages: 85000,
    federalTaxWithheld: 12000,
    stateTaxWithheld: 0,
    socialSecurityWages: 85000,
    medicareWages: 85000
  }],
  form1099s: [],
  form1099Bs: [],
  form1098s: [],
  carLoanInterest: [],
  rentalProperties: [],
  charitableContributions: [],
  credits: [],
  estimatedFederalPayments: 0,
  estimatedStatePayments: 0
});

const parsed = parseInput(json);
if (!parsed.ok) {
  console.error('Validation errors:', parsed.errors);
  process.exit(1);
}

const result = calculateTax(parsed.value);
const report = generateReport(result);

for (const section of report.sections) {
  console.log(`\n=== ${section.title} ===`);
  for (const line of section.lines) {
    console.log(`  ${line.label}: ${line.value}`);
  }
}
```

## API

The library exports four functions and all TypeScript types:

```typescript
import {
  parseInput,    // JSON string → validated TaxInput (with error handling)
  printInput,    // TaxInput → JSON string
  calculateTax,  // TaxInput → TaxResult
  generateReport // TaxResult → TaxReport (formatted sections)
} from 'sample-tax-return-calculator';
```

### `parseInput(jsonString: string): Result<TaxInput, ValidationError[]>`

Parses and validates a JSON string into a `TaxInput` object. Returns `{ ok: true, value: TaxInput }` on success or `{ ok: false, errors: ValidationError[] }` on failure.

### `calculateTax(input: TaxInput): TaxResult`

Runs the full tax calculation pipeline and returns a detailed `TaxResult` with income breakdown, deductions, federal/state tax, credits, and refund/owed amounts.

### `generateReport(result: TaxResult): TaxReport`

Generates a human-readable report with formatted currency and percentage values.

### `printInput(input: TaxInput): string`

Serializes a `TaxInput` object back to a formatted JSON string.

## Supported States

States use full names (e.g., `"California"`, `"New York"`, `"Texas"`).

**No income tax:** Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas, Washington, Wyoming

**Flat tax:** Arizona, Colorado, Georgia, Idaho, Illinois, Indiana, Iowa, Kentucky, Massachusetts, Michigan, Mississippi, New Mexico, North Carolina, North Dakota, Ohio, Oklahoma, Pennsylvania, Utah

**Graduated tax:** Alabama, Arkansas, California, Connecticut, Delaware, District of Columbia, Hawaii, Kansas, Louisiana, Maine, Maryland, Minnesota, Missouri, Montana, Nebraska, New Jersey, New York, Oregon, Rhode Island, South Carolina, Vermont, Virginia, West Virginia, Wisconsin

## Deployment Examples

The library is pure TypeScript with zero runtime dependencies, so it runs anywhere JavaScript runs.

### Express REST API

```typescript
import express from 'express';
import { parseInput, calculateTax, generateReport } from 'sample-tax-return-calculator';

const app = express();
app.use(express.json());

app.post('/api/calculate', (req, res) => {
  const result = parseInput(req.body);
  if (!result.ok) return res.status(400).json({ errors: result.errors });

  const taxResult = calculateTax(result.value);
  const report = generateReport(taxResult);
  res.json({ result: taxResult, report });
});

app.listen(3000, () => console.log('Tax API running on :3000'));
```

### AWS Lambda

```typescript
import { parseInput, calculateTax, generateReport } from 'sample-tax-return-calculator';

export const handler = async (event: any) => {
  const body = JSON.parse(event.body);
  const result = parseInput(body);

  if (!result.ok) {
    return { statusCode: 400, body: JSON.stringify({ errors: result.errors }) };
  }

  const taxResult = calculateTax(result.value);
  const report = generateReport(taxResult);

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ result: taxResult, report }),
  };
};
```

Bundle with esbuild or similar and deploy behind API Gateway. Pure computation with no I/O means fast cold starts.

### Next.js API Route

```typescript
// app/api/tax/route.ts (Next.js App Router)
import { NextRequest, NextResponse } from 'next/server';
import { parseInput, calculateTax, generateReport } from 'sample-tax-return-calculator';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result = parseInput(body);

  if (!result.ok) return NextResponse.json({ errors: result.errors }, { status: 400 });

  const taxResult = calculateTax(result.value);
  const report = generateReport(taxResult);
  return NextResponse.json({ result: taxResult, report });
}
```

### CLI Tool

```typescript
#!/usr/bin/env node
import { readFileSync } from 'fs';
import { parseInput, calculateTax, generateReport } from 'sample-tax-return-calculator';

const file = process.argv[2];
if (!file) { console.error('Usage: tax-calc <input.json>'); process.exit(1); }

const raw = JSON.parse(readFileSync(file, 'utf-8'));
const result = parseInput(raw);

if (!result.ok) { console.error('Validation errors:', result.errors); process.exit(1); }

const taxResult = calculateTax(result.value);
const report = generateReport(taxResult);
report.sections.forEach(s => {
  console.log(`\n=== ${s.title} ===`);
  s.lines.forEach(l => console.log(`  ${l.label}: ${l.value}`));
});
```

Add a `"bin"` field to `package.json` to make it a standalone CLI.

### React / Browser (Client-Side)

Since the library has zero dependencies, it runs directly in the browser:

```tsx
import { parseInput, calculateTax, generateReport } from 'sample-tax-return-calculator';

function TaxForm() {
  const [report, setReport] = useState(null);

  const onSubmit = (formData: any) => {
    const result = parseInput(formData);
    if (!result.ok) { /* show validation errors */ return; }

    const taxResult = calculateTax(result.value);
    setReport(generateReport(taxResult));
  };

  return (
    <div>
      {/* form fields */}
      {report && report.sections.map(s => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.lines.map(l => <p key={l.label}>{l.label}: {l.value}</p>)}
        </section>
      ))}
    </div>
  );
}
```

### MCP Server (AI Agent Integration)

The repo includes `mcp-server.ts`, a [Model Context Protocol](https://modelcontextprotocol.io/) server that exposes the calculator as tools for AI agents (e.g., Kiro, Claude Desktop). It provides three tools:

- `calculate_tax` — full tax calculation with formatted report
- `compare_filing_statuses` — compare outcomes across all five filing statuses
- `estimate_refund` — quick refund/owed summary

To use with Kiro, the MCP config is already set up at `.kiro/settings/mcp.json`. For other MCP clients, run:

```bash
npx tsx mcp-server.ts
```

## Development

```bash
# Install dependencies
bun install

# Run tests
bun run test

# Run tests in watch mode
bun run test:watch

# Build for distribution
bun run build
```

## License

MIT
