# Design Document: npm-package-distribution

## Overview

This design describes the configuration and build pipeline changes needed to distribute the existing TypeScript tax return calculator as a dual-format (ESM + CommonJS) npm package. The library currently compiles to ESM only via `tsc`. The goal is to extend the build to also produce CommonJS output, configure the `package.json` export map for conditional resolution, control the public API surface, and add pre-publish validation — all while preserving the existing development workflow (Vitest + fast-check tests, Bun runtime).

No new runtime code is introduced. The changes are entirely in configuration files (`package.json`, `tsconfig.json` variants) and build scripts.

## Architecture

The packaging architecture adds a dual-compilation strategy on top of the existing single-pass TypeScript build:

```mermaid
graph TD
    A[src/*.ts] -->|tsc -p tsconfig.esm.json| B[dist/esm/*.js + *.d.ts]
    A -->|tsc -p tsconfig.cjs.json| C[dist/cjs/*.js + *.d.ts]
    B --> D[package.json exports.import]
    C --> E[package.json exports.require]
    D --> F[Consumer ESM import]
    E --> G[Consumer CommonJS require]
```

### Build Strategy: Dual tsconfig

The project will use two TypeScript project configurations that extend the base `tsconfig.json`:

- `tsconfig.esm.json` — compiles to `dist/esm/` with `"module": "ES2022"`
- `tsconfig.cjs.json` — compiles to `dist/cjs/` with `"module": "CommonJS"`

Both produce declaration files, declaration maps, and source maps. The base `tsconfig.json` remains unchanged for development (IDE support, test compilation).

### Package Entry Points

The `package.json` `exports` field uses conditional exports to route consumers:

- `import` condition → `dist/esm/index.js` (with `types` → `dist/esm/index.d.ts`)
- `require` condition → `dist/cjs/index.js` (with `types` → `dist/cjs/index.d.ts`)

A `dist/cjs/package.json` file containing `{"type": "commonjs"}` will be generated during the build to ensure Node.js correctly interprets `.js` files in the CJS directory as CommonJS modules. Similarly, a `dist/esm/package.json` with `{"type": "module"}` ensures ESM resolution.

## Components and Interfaces

### 1. Build Configuration Files

#### `tsconfig.esm.json` (new)
Extends `tsconfig.json`. Overrides:
- `compilerOptions.outDir`: `"dist/esm"`
- `compilerOptions.module`: `"ES2022"`

#### `tsconfig.cjs.json` (new)
Extends `tsconfig.json`. Overrides:
- `compilerOptions.outDir`: `"dist/cjs"`
- `compilerOptions.module`: `"CommonJS"`

#### `tsconfig.json` (unchanged)
Remains the development-time config. No modifications needed — it already has `declaration: true`, `declarationMap: true`, `sourceMap: true`.

### 2. Package Manifest (`package.json`) Changes

Key fields to add or modify:

| Field | Value | Purpose |
|-------|-------|---------|
| `name` | `"tax-return-calculator"` | Keep existing name |
| `version` | `"0.1.0"` | Initial development version per Req 6.1 |
| `license` | `"MIT"` | Standard open-source license |
| `keywords` | `["tax", "calculator", "tax-return", "irs", "typescript"]` | npm discovery |
| `repository` | `{ "type": "git", "url": "..." }` | Source location |
| `type` | `"module"` | Package default is ESM |
| `exports` | Conditional export map (see below) | Dual-format resolution |
| `main` | `"dist/cjs/index.js"` | Legacy CJS fallback |
| `module` | `"dist/esm/index.js"` | Legacy ESM hint for bundlers |
| `types` | `"dist/esm/index.d.ts"` | Primary type declarations |
| `files` | `["dist"]` | Restrict published contents |
| `scripts.build` | Clean + dual compile + emit CJS/ESM package.json markers | Build pipeline |
| `scripts.prepublishOnly` | `"bun run test && bun run build"` | Pre-publish gate |
| `scripts.preversion` | `"bun run test"` | Pre-version gate |

#### Export Map Structure

```json
{
  "exports": {
    ".": {
      "import": {
        "types": "./dist/esm/index.d.ts",
        "default": "./dist/esm/index.js"
      },
      "require": {
        "types": "./dist/cjs/index.d.ts",
        "default": "./dist/cjs/index.js"
      }
    }
  }
}
```

### 3. Build Script

The `build` script will:
1. Remove `dist/` directory (clean build per Req 4.1)
2. Run `tsc -p tsconfig.esm.json` (ESM output)
3. Run `tsc -p tsconfig.cjs.json` (CJS output)
4. Write `dist/esm/package.json` with `{"type": "module"}`
5. Write `dist/cjs/package.json` with `{"type": "commonjs"}`

Implementation as a shell command chain in `package.json`:
```
"build": "rm -rf dist && tsc -p tsconfig.esm.json && tsc -p tsconfig.cjs.json && echo '{\"type\":\"module\"}' > dist/esm/package.json && echo '{\"type\":\"commonjs\"}' > dist/cjs/package.json"
```

### 4. Public API Surface

The existing `src/index.ts` already controls the public API:
- `parseInput`, `printInput` from `./parser`
- `calculateTax` from `./calculator`
- `generateReport` from `./report`

To also export all public types from `src/types.ts` (Req 3.2), the `src/index.ts` file needs a type re-export:
```typescript
export type * from './types';
```

This ensures consumers get full type information without exposing internal module structure.

### 5. Distribution Hygiene

The `files` field in `package.json` set to `["dist"]` ensures only compiled output is published. This automatically excludes:
- `src/` (TypeScript source)
- `tests/` (test files)
- `tsconfig*.json` (build configs)
- `vitest.config.ts`
- `.kiro/`

No `.npmignore` file is needed when `files` is used — it acts as an allowlist.

## Data Models

No new data models are introduced. The packaging changes are purely configuration. The existing types in `src/types.ts` become the published type surface via the `export type *` re-export.

The compiled output structure will be:

```
dist/
├── esm/
│   ├── package.json          # {"type": "module"}
│   ├── index.js              # ESM entry point
│   ├── index.d.ts            # Type declarations
│   ├── index.js.map          # Source map
│   ├── index.d.ts.map        # Declaration map
│   ├── types.js              # Compiled types (re-exports)
│   ├── types.d.ts            # Type declarations
│   └── ... (all compiled modules)
├── cjs/
│   ├── package.json          # {"type": "commonjs"}
│   ├── index.js              # CJS entry point
│   ├── index.d.ts            # Type declarations
│   ├── index.js.map          # Source map
│   ├── index.d.ts.map        # Declaration map
│   ├── types.js
│   ├── types.d.ts
│   └── ... (all compiled modules)
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Build produces compiled output for every source file

*For any* TypeScript source file in `src/`, after running the build pipeline, there SHALL exist a corresponding `.js` file in both `dist/esm/` and `dist/cjs/` with the same base name.

**Validates: Requirements 4.2**

### Property 2: All compiled files have corresponding maps

*For any* `.js` file in `dist/esm/` or `dist/cjs/`, a corresponding `.js.map` source map file SHALL exist in the same directory. *For any* `.d.ts` file in those directories, a corresponding `.d.ts.map` declaration map file SHALL exist.

**Validates: Requirements 4.3, 4.4**

### Property 3: Type declarations cover all public API symbols

*For any* function or type exported from `src/index.ts`, the generated `dist/esm/index.d.ts` declaration file SHALL contain a corresponding type declaration for that symbol.

**Validates: Requirements 8.1, 8.2**

## Error Handling

### Build Failures

- If `tsc` encounters type errors during either the ESM or CJS compilation pass, the build script exits with a non-zero status code due to the `&&` chaining of commands. The `dist/` directory may be partially populated (ESM built, CJS failed) — this is acceptable because the clean step runs at the start of the next build.
- If the `rm -rf dist` step fails (e.g., permission issues), the subsequent `tsc` commands will still overwrite existing files, but stale files from a previous build may remain. This is an unlikely edge case on standard development machines.

### Pre-Publish Failures

- The `prepublishOnly` script runs `bun run test && bun run build`. If tests fail, the `&&` operator prevents the build from running, and npm aborts the publish. If tests pass but the build fails, npm also aborts. In both cases, the exit code propagates to npm, which halts the publish.

### Version Bump Failures

- The `preversion` script runs `bun run test`. If tests fail, `npm version` aborts and the version in `package.json` is not changed.

### Consumer Import Errors

- If a consumer's bundler or runtime does not support the `exports` field, the `main` field (`dist/cjs/index.js`) serves as a fallback for CommonJS environments. The `module` field (`dist/esm/index.js`) serves as a fallback hint for bundlers like webpack and rollup.

## Testing Strategy

### Unit Tests (Example-Based)

Unit tests verify specific, concrete expectations about the package configuration and build output. These are best suited for the many acceptance criteria that check specific field values or structural properties of `package.json`.

Tests to write:

1. **Package manifest metadata** — Verify `package.json` contains all required fields (`name`, `version` = `"0.1.0"`, `description`, `license`, `keywords`, `repository`). Covers Requirements 1.1–1.6, 6.1.
2. **Export map structure** — Verify `exports` field has correct `import`/`require` conditions with `types` and `default` subfields pointing to correct paths. Covers Requirements 2.4, 8.3.
3. **Files field** — Verify `files` is `["dist"]`. Covers Requirements 3.4, 7.4.
4. **Lifecycle scripts** — Verify `prepublishOnly`, `preversion` scripts exist with correct commands, and `test`/`test:watch` scripts are preserved. Covers Requirements 5.1, 6.2, 9.1.
5. **Build output existence (ESM)** — Run build, verify `dist/esm/index.js` and `dist/esm/index.d.ts` exist. Covers Requirement 2.1.
6. **Build output existence (CJS)** — Run build, verify `dist/cjs/index.js` and `dist/cjs/index.d.ts` exist. Covers Requirement 2.2, 2.3.
7. **Clean build** — Place a stale file in `dist/`, run build, verify stale file is gone. Covers Requirement 4.1.
8. **Public API surface** — Import the compiled ESM entry point and verify only `parseInput`, `printInput`, `calculateTax`, `generateReport` are exported as functions. Covers Requirement 3.1.
9. **Type re-exports** — Verify `src/index.ts` contains `export type * from './types'`. Covers Requirement 3.2.
10. **Entry point resolution** — Verify `main`, `module`, `types` fields point to `dist/` paths. Covers Requirement 3.3.
11. **Existing tests still pass** — Run the full test suite to confirm no regressions. Covers Requirements 9.1, 9.2.

### Property-Based Tests

Property-based tests use fast-check to verify universal properties across generated inputs. Each test runs a minimum of 100 iterations.

Each property test must be tagged with a comment in the format:
**Feature: npm-package-distribution, Property {number}: {property_text}**

1. **Property 1: Build produces compiled output for every source file** — Generate the list of all `.ts` files in `src/`, and for each, assert that `dist/esm/{name}.js` and `dist/cjs/{name}.js` exist after a build. Uses `fc.constantFrom(...sourceFiles)` to sample from the source file list.
2. **Property 2: All compiled files have corresponding maps** — For all `.js` files found in `dist/esm/` and `dist/cjs/`, assert a `.js.map` sibling exists. For all `.d.ts` files, assert a `.d.ts.map` sibling exists. Uses `fc.constantFrom(...compiledFiles)` to sample.
3. **Property 3: Type declarations cover all public API symbols** — Parse the generated `dist/esm/index.d.ts` and for each known public symbol (functions + types), assert the declaration file contains a declaration for that symbol. Uses `fc.constantFrom(...publicSymbols)` to sample.

### Test Configuration

- **Framework**: Vitest (existing)
- **PBT Library**: fast-check (existing, `^4.1.1`)
- **Runner**: `bun run vitest --run`
- **Property test iterations**: Minimum 100 per property
- **Test location**: `tests/property/` for property tests, `tests/unit/` for unit tests
