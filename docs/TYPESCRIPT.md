# TypeScript development · Build 23

Use Node.js 24.21 or later from the full source checkout. The browser and SDK keep their existing public JavaScript paths. Edit the TypeScript source, then rebuild and check the paired output.

| Editable sources | Generated files | Modules |
|---|---|---:|
| `backend/**/*.mts` and `backend/server.mts` | Node application `.mjs` files | 84 |
| `typescript/web/*.ts` | `web/*.js` | 48 |
| `typescript/client/*.ts` | `client/*.js` | 4 |
| `typescript/sdk/*.mts` | `sdk/*.mjs` | 5 |
| `typescript/wallets/app.ts` | `wallets/app.js` | 1 |
| `typescript/miners/*.ts` | `miners/*.js` | 2 |
| `typescript/pool/dashboard.ts` | `pool/dashboard.js` | 1 |
| `tooling/**/*.mts` | Compatibility `.mjs` files for commands, tests and build tools | 155 |

## Edit and verify

```sh
npm ci --ignore-scripts
npm run check:typescript
npm run build:typescript
npm run typecheck
node --test --test-concurrency=1 sdk/light10.test.mjs miners/proof.test.mjs test/portable.test.mjs
```

The first check compares 145 application modules and 155 tooling outputs without changing them. After editing a source file, run the build before the comparison. The build regenerates outputs in place, so preserve desired changes made directly in a generated file by moving them into its source first. Include the source and generated output in the same review.

The generator uses Node's type erasure to preserve the existing runtime syntax, markup, comments and line endings. It removes padding introduced by erasure and compares the resulting program with the TypeScript compiler's JavaScript output before writing. Run `npm run check:backend` to check the backend alone or `npm run build:backend` to update its outputs. The Node runtime can print an experimental API warning. An error or a nonzero exit code requires investigation. The build accepts only erasable syntax. Keep runtime imports relative to the emitted module with their `.js` or `.mjs` extensions.

These are source modules for separate packaging steps. Rebuild dependent wallet, miner and browser bundles when their inputs change, then run the corresponding integration tests. Editing an SDK or UI module does not regenerate application installers or sign release files.

## Backend boundaries

Edit `backend/server.mts` and the matching files under `backend/{exchange,ledger,network,pool,runtime,services,staking,transport}`. The separate records module contains type-only views. Use .mjs suffixes for relative runtime imports. The compiler resolves input sources via rootDirs. The published runtime paths still work without a compiler. Tests, standalone scenarios, platform adapters, release pins and third-party bundles do not count as application outputs.

The full application backend uses strict mode and noEmitOnError. Both backend projects check all 84 runtime modules and the shared record declarations. To repeat the original migration check, run `node node_modules/typescript/bin/tsc -p backend/tsconfig.json --strict --pretty false`. The original 2,285 diagnostics came from the Build 19 backend with strict checking forced on. The build also checks type erasure against each runtime module. Strict mode does not prove the shapes of parsed JSON, third-party responses or values covered by a type assertion. Validate them at the trust boundary.

## Type checking

- `typescript/sdk/tsconfig.json` applies strict checking to the five SDK implementations and the existing `sdk/native.ts` reader. The SDK imports the public types from `sdk/index.d.mts` and `sdk/exchange.d.mts`. Validate API declarations and implementation changes together.
- `typescript/strict.json` applies strict checking to browser key handling, envelope parsing, mining proof classification, signing, private statements, attachments, fee calculation and selected other modules. It also checks shared modules imported by these sources.
- `typescript/tsconfig.json` checks the full browser and device set. Build 21 enabled strict mode across this project, including its views and platform callbacks. Build drivers and integration fixtures have a separate project described below.
- `npm run typecheck` runs the project checks and verifies that the checked-in outputs match the source. Type checks do not authenticate data. Runtime signature, network, nonce, receipt and input validation remain mandatory.

## Test and tooling sources

The 155 outputs include test fixtures, network drills, Rust interoperability checks, platform packaging scripts and release tooling. For an existing command like `node tools/native-rate.mjs`, edit `tooling/tools/native-rate.mts`. For `ledger/batch.test.mjs`, edit `tooling/ledger/batch.case.mts`. The top-level `test/` directory maps to `tooling/cases/`. These names keep Node from discovering tests twice. Run tests at their regular `.mjs` paths so fixture URLs resolve as packaged.

- Run `npm run build:tooling` to regenerate the listed outputs. Run `node tools/tooling.mts` to compare them without writing. Both commands run the compiler before checking erasure.
- `tooling/tsconfig.json` now checks all 155 tooling sources in strict mode, including test fixtures, invalid-input cases, benchmarks and release checks. The project has ten additional type-only inputs. Nine declarations forward selected APIs to the typed implementations where JavaScript erasure would lose optional parameters or array element types. The other file, `tooling/shared.d.ts`, supplies shared declarations.
- `tooling/strict.json` checks 13 standalone TypeScript files separately, including the build drivers, cluster check, network runtime, gateway and release evidence tools and their tests. These files run directly with Node. The JavaScript CLI entry points `tools/typecheck.mjs` and `tools/typescript.mjs` still work.
- For a test that requires a value, use an assertion or the helpers in `tooling/tools/fixture.mts` to check it before accessing fields. Keep optional results explicit when missing data is part of the test. A type declaration cannot validate untrusted input.
- When adding a generated tool, include the path in `tools/tooling.mts`, add the corresponding source, update the release inventory and check the output before marking it generated. Keep release pins and dependency bundles separate.

## Use the SDK

Run the following TypeScript application from the root of a local installation after starting the separate web Devnet. The default HTTP client targets the web service on port 19748. The native committee has its own genesis and RPC ports.

```ts
import { Orethium, type NetworkDescriptor } from './sdk/index.mjs';

const client = new Orethium('http://127.0.0.1:19748');
const network: NetworkDescriptor = await client.network();
if (network.validatorSuite !== 4 || network.publicLaunch !== false) {
  throw Error('Unexpected development network');
}
console.log(network.name, network.height, network.genesis);
```

This example only reports metadata from a trusted local endpoint. Before relying on a ledger, compare the genesis commitment with a separately authenticated copy and verify the relevant certificate. Use disposable test credentials throughout development.
