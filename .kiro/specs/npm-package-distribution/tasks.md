# Implementation Plan: npm-package-distribution

## Overview

Configure the existing TypeScript tax return calculator for dual-format (ESM + CommonJS) npm distribution. All changes are configuration and build pipeline — no new runtime code. Tasks proceed incrementally: metadata → build configs → build script → API surface → validation scripts → tests.

## Tasks

- [x] 1. Update package.json metadata and distribution fields
  - [x] 1.1 Add package metadata fields to package.json
    - Set `version` to `"0.1.0"`, add `license`, `keywords`, `repository`, and `description` fields
    - Add `"type": "module"` to declare ESM as the package default
    - Add `files` field set to `["dist"]` to restrict published contents
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 6.1, 3.4, 7.4_

  - [x] 1.2 Configure exports map and legacy entry points in package.json
    - Add `exports` field with `"."` entry containing `import` and `require` conditions, each with `types` and `default` subfields
    - Set `main` to `"dist/cjs/index.js"`, `module` to `"dist/esm/index.js"`, `types` to `"dist/esm/index.d.ts"`
    - _Requirements: 2.4, 2.5, 3.3, 8.3_

- [x] 2. Create dual-format build configuration
  - [x] 2.1 Create tsconfig.esm.json
    - Extend `tsconfig.json`, override `outDir` to `"dist/esm"` and `module` to `"ES2022"`
    - _Requirements: 2.1, 2.3, 4.2_

  - [x] 2.2 Create tsconfig.cjs.json
    - Extend `tsconfig.json`, override `outDir` to `"dist/cjs"` and `module` to `"CommonJS"`
    - _Requirements: 2.2, 2.3, 4.2_

  - [x] 2.3 Update the build script in package.json
    - Replace existing `build` script with: `rm -rf dist && tsc -p tsconfig.esm.json && tsc -p tsconfig.cjs.json && echo '{"type":"module"}' > dist/esm/package.json && echo '{"type":"commonjs"}' > dist/cjs/package.json`
    - This cleans dist/, compiles both formats, and writes module-type marker files
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [x] 3. Export public types from the main entry point
  - [x] 3.1 Add type re-export to src/index.ts
    - Add `export type * from './types';` to expose all public TypeScript types and interfaces to consumers
    - _Requirements: 3.1, 3.2, 8.1, 8.2_

- [x] 4. Add lifecycle scripts for pre-publish and version validation
  - [x] 4.1 Add prepublishOnly and preversion scripts to package.json
    - Add `"prepublishOnly": "bun run test && bun run build"` to gate publishing on passing tests and successful build
    - Add `"preversion": "bun run test"` to gate version bumps on passing tests
    - Verify existing `test` and `test:watch` scripts are preserved unchanged
    - _Requirements: 5.1, 5.2, 5.3, 6.2, 9.1, 9.2_

- [x] 5. Checkpoint - Verify build and existing tests
  - Run `bun run build` to verify dual-format compilation succeeds
  - Run `bun run test` to confirm all 250 existing tests still pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Add unit tests for package configuration
  - [x] 6.1 Write unit tests for package.json metadata and structure
    - Create `tests/unit/package-config.test.ts`
    - Test that `name`, `version` (`"0.1.0"`), `description`, `license`, `keywords`, `repository` fields exist and have correct values
    - Test that `exports` map has correct `import`/`require` conditions with `types` and `default` subfields
    - Test that `files` is `["dist"]`
    - Test that `prepublishOnly`, `preversion` scripts exist with correct commands
    - Test that `test` and `test:watch` scripts are preserved
    - Test that `main`, `module`, `types` fields point to correct dist paths
    - _Requirements: 1.1–1.6, 2.4, 2.5, 3.3, 3.4, 5.1, 6.1, 6.2, 7.4, 8.3, 9.1_

  - [x] 6.2 Write unit tests for build output
    - Create `tests/unit/build-output.test.ts`
    - Test that `dist/esm/index.js` and `dist/esm/index.d.ts` exist after build
    - Test that `dist/cjs/index.js` and `dist/cjs/index.d.ts` exist after build
    - Test that `dist/esm/package.json` contains `{"type":"module"}` and `dist/cjs/package.json` contains `{"type":"commonjs"}`
    - Test clean build by verifying stale files are removed
    - _Requirements: 2.1, 2.2, 2.3, 4.1_

  - [x] 6.3 Write unit tests for public API surface
    - Create `tests/unit/api-surface.test.ts`
    - Import the compiled ESM entry point and verify only `parseInput`, `printInput`, `calculateTax`, `generateReport` are exported as functions
    - Verify `src/index.ts` contains the `export type * from './types'` re-export
    - _Requirements: 3.1, 3.2_

- [x] 7. Add property-based tests for build output correctness
  - [ ]* 7.1 Write property test: build produces compiled output for every source file
    - Create `tests/property/build-output.property.ts`
    - **Property 1: Build produces compiled output for every source file**
    - Use `fc.constantFrom(...sourceFiles)` to sample from all `.ts` files in `src/`, assert `dist/esm/{name}.js` and `dist/cjs/{name}.js` exist
    - Minimum 100 iterations
    - **Validates: Requirements 4.2**

  - [ ]* 7.2 Write property test: all compiled files have corresponding maps
    - **Property 2: All compiled files have corresponding maps**
    - For all `.js` files in `dist/esm/` and `dist/cjs/`, assert `.js.map` sibling exists; for all `.d.ts` files, assert `.d.ts.map` sibling exists
    - Use `fc.constantFrom(...compiledFiles)` to sample
    - Minimum 100 iterations
    - **Validates: Requirements 4.3, 4.4**

  - [ ]* 7.3 Write property test: type declarations cover all public API symbols
    - **Property 3: Type declarations cover all public API symbols**
    - Parse `dist/esm/index.d.ts` and for each known public symbol (functions + types), assert the declaration contains that symbol
    - Use `fc.constantFrom(...publicSymbols)` to sample
    - Minimum 100 iterations
    - **Validates: Requirements 8.1, 8.2**

- [x] 8. Final checkpoint - Ensure all tests pass
  - Run `bun run vitest --run` to confirm all tests (existing + new) pass
  - Run `bun run build` to confirm build still succeeds
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- All changes are configuration-only — no runtime code changes except the type re-export in `src/index.ts`
- The existing 250 tests must continue to pass throughout all changes
- Property tests validate universal build output correctness; unit tests validate specific config values
