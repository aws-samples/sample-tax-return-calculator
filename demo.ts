import { readFileSync } from 'fs';
import { parseInput, calculateTax, generateReport } from './src/index';

const json = readFileSync('example-input.json', 'utf-8');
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
