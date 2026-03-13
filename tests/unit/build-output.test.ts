import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import { execSync } from 'child_process';

const root = resolve(__dirname, '../..');

describe('build output - ESM files exist', () => {
  it('dist/esm/index.js exists', () => {
    expect(existsSync(resolve(root, 'dist/esm/index.js'))).toBe(true);
  });

  it('dist/esm/index.d.ts exists', () => {
    expect(existsSync(resolve(root, 'dist/esm/index.d.ts'))).toBe(true);
  });
});

describe('build output - CJS files exist', () => {
  it('dist/cjs/index.js exists', () => {
    expect(existsSync(resolve(root, 'dist/cjs/index.js'))).toBe(true);
  });

  it('dist/cjs/index.d.ts exists', () => {
    expect(existsSync(resolve(root, 'dist/cjs/index.d.ts'))).toBe(true);
  });
});

describe('build output - module type marker files', () => {
  it('dist/esm/package.json contains {"type":"module"}', () => {
    const content = JSON.parse(readFileSync(resolve(root, 'dist/esm/package.json'), 'utf-8'));
    expect(content).toEqual({ type: 'module' });
  });

  it('dist/cjs/package.json contains {"type":"commonjs"}', () => {
    const content = JSON.parse(readFileSync(resolve(root, 'dist/cjs/package.json'), 'utf-8'));
    expect(content).toEqual({ type: 'commonjs' });
  });
});

describe('build output - clean build removes stale files', () => {
  it('stale files are removed after a fresh build', () => {
    const staleDir = resolve(root, 'dist/esm');
    const staleFile = resolve(staleDir, '__stale_test_file__.js');

    // Create a stale file in dist/esm/
    mkdirSync(staleDir, { recursive: true });
    writeFileSync(staleFile, '// stale');
    expect(existsSync(staleFile)).toBe(true);

    // Run the build
    execSync('bun run build', { cwd: root, stdio: 'pipe' });

    // Stale file should be gone
    expect(existsSync(staleFile)).toBe(false);

    // Real build output should still exist
    expect(existsSync(resolve(root, 'dist/esm/index.js'))).toBe(true);
    expect(existsSync(resolve(root, 'dist/cjs/index.js'))).toBe(true);
  });
});
