import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { parseInput, calculateTax, generateReport } from './src/index.js';

const server = new McpServer({
  name: 'tax-return-calculator',
  version: '0.1.0',
});

server.tool(
  'calculate_tax',
  'Estimate US federal and state income tax. Pass a full TaxInput JSON object.',
  { input: z.any() },
  async ({ input }) => {
    const parsed = parseInput(input);
    if (!parsed.ok) {
      return {
        content: [{ type: 'text' as const, text: `Validation errors:\n${parsed.errors.map((e: any) => `  ${e.field}: ${e.message}`).join('\n')}` }],
        isError: true,
      };
    }
    const result = calculateTax(parsed.value);
    const report = generateReport(result);
    const text = report.sections
      .map(s => `${s.title}\n${s.lines.map(l => `  ${l.label}: ${l.value}`).join('\n')}`)
      .join('\n\n');
    return { content: [{ type: 'text' as const, text }] };
  }
);

server.tool(
  'compare_filing_statuses',
  'Compare tax outcomes across all filing statuses for the same income/deductions. Pass a TaxInput JSON object — the filingStatus field will be overridden for each comparison.',
  { input: z.any() },
  async ({ input }) => {
    const statuses = [
      'Single',
      'Married Filing Jointly',
      'Married Filing Separately',
      'Head of Household',
      'Qualifying Surviving Spouse',
    ] as const;

    const lines: string[] = [];
    for (const status of statuses) {
      const modified = { ...input, filingStatus: status };
      const parsed = parseInput(modified);
      if (!parsed.ok) {
        lines.push(`${status}: invalid input`);
        continue;
      }
      const r = calculateTax(parsed.value);
      const refund = r.federal.refund > 0 ? `refund $${r.federal.refund.toFixed(2)}` : `owed $${r.federal.owed.toFixed(2)}`;
      lines.push(`${status}: federal tax $${r.federalTax.liability.toFixed(2)}, effective ${(r.effectiveTaxRate * 100).toFixed(1)}%, ${refund}`);
    }
    return { content: [{ type: 'text' as const, text: lines.join('\n') }] };
  }
);

server.tool(
  'estimate_refund',
  'Quick refund/owed estimate. Pass a TaxInput JSON object.',
  { input: z.any() },
  async ({ input }) => {
    const parsed = parseInput(input);
    if (!parsed.ok) {
      return {
        content: [{ type: 'text' as const, text: `Validation errors:\n${parsed.errors.map((e: any) => `  ${e.field}: ${e.message}`).join('\n')}` }],
        isError: true,
      };
    }
    const r = calculateTax(parsed.value);
    const lines = [
      `Federal: ${r.federal.refund > 0 ? `Refund $${r.federal.refund.toFixed(2)}` : `Owed $${r.federal.owed.toFixed(2)}`}`,
      `State:   ${r.state.refund > 0 ? `Refund $${r.state.refund.toFixed(2)}` : `Owed $${r.state.owed.toFixed(2)}`}`,
      `Effective rate: ${(r.effectiveTaxRate * 100).toFixed(1)}%`,
      `AGI: $${r.agi.toFixed(2)}`,
    ];
    return { content: [{ type: 'text' as const, text: lines.join('\n') }] };
  }
);

const transport = new StdioServerTransport();
server.connect(transport);
