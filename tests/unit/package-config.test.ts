import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const pkgPath = resolve(__dirname, '../../package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));

describe('package.json metadata', () => {
  it('has name set to "sample-tax-return-calculator"', () => {
    expect(pkg.name).toBe('sample-tax-return-calculator');
  });

  it('has version set to "0.1.0"', () => {
    expect(pkg.version).toBe('0.1.0');
  });

  it('has a description', () => {
    expect(pkg.description).toBe('A TypeScript library for estimating US federal and state income tax, built with Kiro using spec-driven development and property-based testing');
  });

  it('has license set to "MIT"', () => {
    expect(pkg.license).toBe('MIT');
  });

  it('has keywords for npm discovery', () => {
    expect(pkg.keywords).toEqual(['tax', 'calculator', 'tax-return', 'irs', 'typescript']);
  });

  it('has a repository field', () => {
    expect(pkg.repository).toEqual({
      type: 'git',
      url: 'https://github.com/aws-samples/sample-tax-return-calculator.git',
    });
  });
});

describe('package.json exports map', () => {
  it('has an exports field with "." entry', () => {
    expect(pkg.exports).toBeDefined();
    expect(pkg.exports['.']).toBeDefined();
  });

  it('has import condition with types and default', () => {
    const importCondition = pkg.exports['.'].import;
    expect(importCondition.types).toBe('./dist/esm/index.d.ts');
    expect(importCondition.default).toBe('./dist/esm/index.js');
  });

  it('has require condition with types and default', () => {
    const requireCondition = pkg.exports['.'].require;
    expect(requireCondition.types).toBe('./dist/cjs/index.d.ts');
    expect(requireCondition.default).toBe('./dist/cjs/index.js');
  });
});

describe('package.json files field', () => {
  it('restricts published contents to dist', () => {
    expect(pkg.files).toEqual(['dist']);
  });
});

describe('package.json lifecycle scripts', () => {
  it('has prepublishOnly that runs tests then build', () => {
    expect(pkg.scripts.prepublishOnly).toBe('bun run test && bun run build');
  });

  it('has preversion that runs tests', () => {
    expect(pkg.scripts.preversion).toBe('bun run test');
  });

  it('preserves the test script', () => {
    expect(pkg.scripts.test).toBe('vitest --run');
  });

  it('preserves the test:watch script', () => {
    expect(pkg.scripts['test:watch']).toBe('vitest');
  });
});

describe('package.json entry points', () => {
  it('has main pointing to CJS entry', () => {
    expect(pkg.main).toBe('dist/cjs/index.js');
  });

  it('has module pointing to ESM entry', () => {
    expect(pkg.module).toBe('dist/esm/index.js');
  });

  it('has types pointing to ESM declarations', () => {
    expect(pkg.types).toBe('dist/esm/index.d.ts');
  });
});
