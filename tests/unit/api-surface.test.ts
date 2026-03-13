import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import * as api from '../../src/index';

const root = resolve(__dirname, '../..');

describe('public API surface - exported functions', () => {
  it('exports parseInput as a function', () => {
    expect(typeof api.parseInput).toBe('function');
  });

  it('exports printInput as a function', () => {
    expect(typeof api.printInput).toBe('function');
  });

  it('exports calculateTax as a function', () => {
    expect(typeof api.calculateTax).toBe('function');
  });

  it('exports generateReport as a function', () => {
    expect(typeof api.generateReport).toBe('function');
  });

  it('exports only the four public API functions', () => {
    const exportedKeys = Object.keys(api);
    expect(exportedKeys.sort()).toEqual(
      ['calculateTax', 'generateReport', 'parseInput', 'printInput'].sort()
    );
  });
});

describe('public API surface - type re-exports', () => {
  it('src/index.ts contains export type * from ./types', () => {
    const source = readFileSync(resolve(root, 'src/index.ts'), 'utf-8');
    expect(source).toContain("export type * from './types'");
  });
});
