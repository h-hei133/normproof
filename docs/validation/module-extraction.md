# Module extraction validation

Status: locally validated; corpus inputs are tracked. No push or remote CI was requested or performed.

## Implementation and boundaries

Work is confined to NormProof. The operator attachment authorizes the AST collector and mandatory pinned runtime parser. The repository GOAL.md is the prior baseline task input, identified as historical by the supplied decision record; its exact bytes are preserved. No shipped obligation, severity, or 8,192 edge limit changed.

The collector is a proof-input boundary and is treated as proof-critical. It acquires declared files through the existing bounded containment owner, parses raw syntax with TypeScript 5.9.3, then returns metadata-only pointers and canonical listings. The parser never reads tsconfig, resolves packages, executes code, or loads undeclared files. RunInputs and proof authority remain unchanged. The write gate shares parsing and preserves failed facts; its existing allow-and-report behavior on collection failure remains unchanged.

The AST function metric preserves the historical comparison definition: unique identifier names of function declarations, methods/getters/setters and variables directly initialized with functions or arrows, per file. Overloads and accessor pairs deduplicate. Anonymous callbacks, constructors, fields, property assignments, computed/string/private names and alias assignments are excluded by definition. Export visibility is not measured. The heuristic ceiling remains advisory.

Graph syntax includes named/default/namespace/type-only/side-effect imports, exports, import-equals, import types and literal dynamic imports, across TS/TSX/JS/JSX/MTS/CTS/MJS/CJS. Candidate resolution is scoped to the captured set and separates two questions. An explicit path may not fall through to a *different* file: explicit `.js` reaches only the same stem's `.ts`, `.tsx` or `.js`, explicit `.ts`/`.tsx` names only itself, and none of them reaches an index. An explicit path may name *itself*: because the resolver rewrites `.js` to `.ts` for the ESM-source convention, the candidate list puts the written extension back, so a real `.js` in a collected set still resolves. Without that, a JavaScript workspace would fail its blocking unresolved-specifier obligation while every import in it was correct. Extensionless paths keep the full family — `.ts`, `.tsx`, `.js`, `.jsx` and their `/index` forms — and `.mjs`/`.cjs` and `.mts`/`.cts` each map to themselves and to their counterpart. Order is fixed and independent of set membership: a checked-in `.ts` wins over the `.js` a build step would emit. External packages and declared non-source asset extensions are excluded; asset existence and bundler semantics are not proven. A direct named `createRequire` import from exactly `node:module` is accepted only when a `const` loader uses `import.meta.url` and the loader call has one string argument; relative source targets then use the existing captured-set resolver, while assets and packages remain outside graph scope. Unknown global `require`, local shadowing, foreign or mutable loader aliases, computed arguments, wrong arity, pre-initialization calls and other unsupported forms retain typed unresolved records. The parser records binding and argument facts separately but never executes source or loads a package. Syntax diagnostics return typed invalid; unsupported extensions return typed unsupported; edge overflow returns oversized with an incomplete collection. Failed captures have no synthesized listing or graph. Module traversals encountering symlinks reject conservatively; the existing file-set behavior is unchanged.

## Parser installation and envelope

`package.json` moves TypeScript from `devDependencies: ^5.9.3` to `dependencies: 5.9.3`. `package-lock.json` records the root dependency pin and removes the installed compiler dev-only marker. Collector version 2 records parser name, actual parser version, dependency version, exact lockfile SHA-256 and NormProof package/collector identity in each module capture envelope. Existing collector version 1 envelopes remain valid; new metadata is closed and rejects absent, conflicting and unknown parser fields. Tests bind the embedded identity to the checked-in package and lockfile.

Lockfile identity: `sha256:8ec56cda9494e9d03d08bae820b49d491e5f98f3becb21dee5b7e9c17c1d0f06`.

| Distribution inspected | Graph cap | Parser | Node floor | Archive bytes |
| --- | ---: | --- | --- | ---: |
| NormProof local source/build | 8192 | runtime dependency TypeScript 5.9.3 | >=24 | 161502 |
| `/home/wang/projects/cheers/.normproof/normproof-0.1.0.tgz` | 16384 | vendored TypeScript 5.9.3 graph scanner | >=24 | 1805002 |

The external archive is the patched distribution and was inspected read-only, not executed as the implementation or oracle. Its graph scanner uses AST; its function counter still uses regex. Its SHA-256 is `6c1a37e95434bcc149f29ce2568bbccb3a3aeec91df6547535675865f6aca985`. The local archive SHA-256 is `1631cc57d3bfca2d5f6e2065234c9aa7d26dc6e3f44e52ebc827fdc40bf60a95`, with 116 entries and 695836 unpacked bytes. The local archive excludes the compiler payload and installs its pinned dependency; archive size alone is not total installed footprint.

## Frozen corpus

Inputs and independent hand-authored expectations live in tracked `test/fixtures/module-extraction/`. The fixture profile copies the three existing module obligations exactly; a test compares it to the shipped declarations. Stress and symlink recipes live in the manifest and are materialized only in unique `.tmp/` directories with cleanup. Intentionally invalid syntax is excluded from project compilation, not from collector tests.

Command: `rtk proxy npm test -- --maxWorkers=1 --reporter=verbose test/adapters/module-corpus.test.ts`.

| Fixture | Expected capture / verdict | Actual capture / verdict | Exact edges | Replay |
| --- | --- | --- | ---: | --- |
| single | present / proven | present / proven | 1 | stable |
| multiline | present / partial | present / partial | 1 | stable |
| type-only | present / partial | present / partial | 1 | stable |
| side-effect | present / partial | present / partial | 1 | stable |
| import-equals | present / partial | present / partial | 1 | stable |
| dynamic | present / partial | present / partial | 1 | stable |
| require | present / failed | present / failed | 0 | stable |
| exports | present / partial | present / partial | 1 | stable |
| long-import | present / partial | present / partial | 1 | stable |
| tsx | present / proven | present / proven | 1 | stable |
| json-attributes | present / proven | present / proven | 0 | stable |
| function-forms | present / proven | present / proven | 0 | stable |
| missing-target | present / failed | present / failed | 0 | stable |
| outside-pattern | present / failed | present / failed | 0 | stable |
| wrong-root | missing / not_proven | missing / not_proven | unavailable | stable |
| syntax-error | invalid / not_proven | invalid / not_proven | unavailable | stable |
| unsupported-extension | unsupported / not_proven | unsupported / not_proven | unavailable | stable |
| computed-dependency | present / failed | present / failed | 0 | stable |
| alias | present / failed | present / failed | 0 | stable |
| lexical-escape | present / failed | present / failed | 0 | stable |
| cycle | present / partial | present / partial | 2 | stable |
| self-cycle | present / partial | present / partial | 1 | stable |
| symlink-escape | denied / not_proven | denied / not_proven | unavailable | stable |
| oversized-edges | oversized / not_proven | oversized / not_proven | unavailable | stable |
| oversized-paths | oversized / not_proven | oversized / not_proven | unavailable | stable |
| symlink-entry | denied / not_proven | denied / not_proven | unavailable | stable |
| comment-string-regex | present / partial | present / partial | 1 | stable |
| escaped-specifier | present / partial | present / partial | 1 | stable |
| directory-index | present / partial | present / partial | 1 | stable |
| jsx | present / proven | present / proven | 1 | stable |
| js-workspace | present / proven | present / proven | 2 | stable |
| explicit-js-index-miss | present / failed | present / failed | 0 | stable |
| explicit-ts-tsx-miss | present / failed | present / failed | 0 | stable |
| explicit-ts-index-miss | present / failed | present / failed | 0 | stable |
| extension-mts | present / partial | present / partial | 1 | stable |
| extension-cts | present / partial | present / partial | 1 | stable |
| extension-mjs | present / partial | present / partial | 1 | stable |
| extension-cjs | present / partial | present / partial | 1 | stable |

All 38 fixtures matched. There are 31 successful graph captures with 22 expected edges in aggregate: soundness 22/22, completeness 22/22, zero extra or missing edges. Seven failed captures emitted no graph. `git ls-files test/fixtures/module-extraction` lists 41 files; `git check-ignore --stdin` returned no paths (exit 1). Scope fidelity passed for explicit-extension misses, missing targets, narrowed patterns, wrong root, aliases, computed input, unsupported extensions, asset exclusion, both containment cases, and both limits. Replay stability passed 38/38 for complete capture metadata and ledger/verdict bytes after replacing only generatedAt. These results establish conformance on the declared corpus, not general graph accuracy or architectural correctness.

Empty function inventories legitimately produce partial under the unchanged advisory onEmpty rule. Cycles remain advisory partial; unresolved targets are blocking failed; capture failures produce not_proven. No failure is converted into proven.

Long import actual output:
```text
long-import: present; edges=1; verdict=partial; replay=stable; src/main.ts -> src/target.ts
syntax-error: invalid; edges=unavailable; verdict=not_proven; replay=stable
```

## Reversal test

Temporarily changed the static branch from `if (node.moduleSpecifier) addSpecifier(node.moduleSpecifier)` to skip ImportDeclaration, then ran `rtk proxy npm test -- --maxWorkers=1 test/adapters/module-corpus.test.ts -t long-import`. The original parser bytes were restored in finally and checked for equality. This was an intentional mutation, not a flaky test.

```text
mutation exit: 1
FAIL ... frozen module extraction corpus > long-import
AssertionError: completeness: expected [ 'src/main.ts -> src/target.ts' ] to deeply equal []
Tests 1 failed | 34 skipped (35)
parser restored byte-for-byte: True
```

The complete restored corpus then passed; the skipped count above is solely the explicit single-test mutation filter. The full acceptance suite has no skipped tests.

## Counter disagreement

Both instruments run over identical bytes per file. The old regex and masking implementation is frozen in `test/adapters/counter-legacy.ts`; it is used only for comparison and never supplies corpus expectations. The new instrument is this repository's AST source implementation, not either packaged bundle. Reports include source state, commit, per-file hashes, source snapshot, old/new counts, differing names, source lines and syntax-based explanations.

| Source tree | Scope and state | Different file counts / denominator | Rate | Regex / AST name totals |
| --- | --- | ---: | ---: | ---: |
| `/home/wang/projects/normproof` | `src/**`, captured working tree | 17 / 124 | 13.7097% | 673 / 680 |
| `/home/wang/projects/cheers` | `packages/*/src/**`, committed tree `c7219e6aa0fdae09ca2de06c2090f57098add057` | 483 / 3092 | 15.6210% | 10127 / 10196 |

The denominator is files, never occurrences or inferred modules. Include tests and declaration files within these source trees; exclude files outside them. Both final datasets have zero parser failures. A failure would be separately reported and excluded from compared, never counted as an empty name set. Equal counts with different names are separately retained and do not increase the disagreement numerator. Historical 481/3085 (15.6%) remains a different snapshot, and is not rewritten. None of these rates is FP/FN or a false-positive rate.

Commands:
```bash
rtk proxy node --import tsx test/adapters/counter-measurement.ts /home/wang/projects/normproof ':(glob)src/**' docs/validation/counter-normproof.json
rtk proxy node --import tsx test/adapters/counter-measurement.ts /home/wang/projects/cheers ':(glob)packages/*/src/**' docs/validation/counter-external.json c7219e6aa0fdae09ca2de06c2090f57098add057
```

Actual output:
```text
{"workspace":"/home/wang/projects/normproof","discovered":124,"compared":124,"disagreement":17,"percent":13.7097,"failures":0,"regexTotal":673,"astTotal":680}
{"workspace":"/home/wang/projects/cheers","discovered":3092,"compared":3092,"disagreement":483,"percent":15.621,"failures":0,"regexTotal":10127,"astTotal":10196}
```

Complete itemized records: [local](counter-normproof.json), [external](counter-external.json). Explanations classify non-function parenthesized initializers, generic declarations, typed/unparenthesized arrow bindings, nested method parameters, line/modifier mismatches and legacy string/template masking. These syntax classifications explain instrument differences and are not an independent accuracy oracle.

Local differing name sets (one additional file has equal counts but different names):

| File | Regex → AST | Removed regex names | Added AST names |
| --- | ---: | --- | --- |
| src/adapters/completion-gate/hook.ts | 5 → 6 | — | readJsonFile |
| src/adapters/pi-shadow/capture/verification-capture.ts | 4 → 3 | errorCode | — |
| src/adapters/protocol/stdio-server.ts | 3 → 2 | args | — |
| src/adapters/sidecar-file/source-parser.ts | 6 → 5 | diagnostics | — |
| src/adapters/virtual-host/virtual-runner.ts | 3 → 4 | — | fsEvidenceReader |
| src/contracts/advisory/feedback-to-norm-proposal-contracts.ts | 4 → 2 | ch, rs | — |
| src/contracts/artifacts/context-bundle-contracts.ts | 2 → 16 | — | requireCompactString, sanitizeContextBundleText, validateBundleMode, validateClaimCards, validateContextBundleOutput, validateContract, validateCostTelemetrySummary, validateEvidenceCards, validateNextActionRequest, validateObligationCards, validateOmittedContextNotes, validateProofGapCards, validateSourceArtifactPaths, validateVerdictStatus |
| src/contracts/base/interface-contracts.ts | 8 → 7 | errStr | — |
| src/contracts/evaluation/benchmark-metrics-contracts.ts | 3 → 2 | c | — |
| src/engine/artifacts/junit-report-builder.ts | 1 → 2 | — | formatJunitReport |
| src/engine/proof/closures/mutation.ts | 13 → 12 | hasWildcards | — |
| src/engine/proof/norm-engine.ts | 11 → 10 | authority | — |
| src/engine/task/task-ir-builder.ts | 3 → 2 | nonGoals | — |
| src/runtime/check-run.ts | 3 → 3 | contextVolume | observeLimit |
| src/runtime/sidecar-check-run.ts | 6 → 5 | obligationTelemetryBytes | — |
| src/runtime/write-gate/decision.ts | 5 → 4 | filename | — |
| src/utils/deep-freeze.ts | 0 → 1 | — | deepFreeze |
| src/utils/scope-control.ts | 5 → 6 | — | truncateItems |

## Validation commands and actual results

| Command | Actual result |
| --- | --- |
| `rtk proxy bash -c 'npm run typecheck && npm test -- --maxWorkers=2'` | typecheck exit 0; 106 test files, 1054 tests passed |
| focused corpus and implementation-map tests | 2 files, 41 tests passed |
| `rtk proxy npm run judge:self` | proven; 19 obligations; 0 proof gaps |
| `rtk proxy npm run build` | exit 0 |
| `rtk proxy npm run verify:package-archive` | 116 archive entries, exit 0 |
| `rtk proxy npm run verify:package-imports` | forbidden_imports passed, exit 0 |
| `rtk proxy npm run test:package` | 17 scenarios passed, including installed_ast_parser_and_long_import |
| `rtk proxy npm run test:dogfood` | proven; exitCode 0; obligationCount 19; installedMatchesSource true |
| `rtk proxy npm run benchmark:run` | 6 cases, all expected statuses |
| `rtk proxy npm run benchmark:cross-domain` | 23 cases, all expected statuses |
| `rtk proxy npm run measure:vacuity` | obligations 19; has_teeth 19; vacuous 0; already_failing 0 |
| `rtk proxy git diff --check` and `git diff --cached --check` | exit 0, no output |
| final documentation and naming guards | 3 files, 13 tests passed |

Complete raw local outputs are retained in [module-extraction-output.txt](module-extraction-output.txt). Package installation was exercised with an isolated empty npm cache, production dependencies only, and scripts disabled. The installed command recognized a >512-character import and counted a generic function, proving the runtime parser was installed and used. Node v24.15.0/Linux were exercised; no additional platform or remote CI claim is made.

## Investigated failures and limitations

- The first architecture guard reported 12 unstable modules against 11. Returning parser identity through the graph owner's existing surface removed an unnecessary collector dependency; the unchanged guard passed.
- Initial corpus expectations incorrectly called empty function inventories proven; the copied profile's onEmpty rule requires partial. Expectations were corrected from the profile definition without changing rules. A symlink relative target was corrected, and a directory-index fixture was renamed from the deliberately excluded build directory target to feature.
- An initial broader function metric counted property functions; inspection of the historical AST definition led to preserving the original metric and replacing the preliminary measurements.
- First package acceptance reached its scenarios but the final repository-state guard failed while a concurrent corpus test created temporary paths. Serial package acceptance and dogfood then passed; no guard was weakened.
- A new write-gate test initially omitted required toolName and failed typecheck. It was corrected. A new comment used reserved wording and failed the naming guard; it was reworded.
- The external working tree changed during measurement (3098 then 3101 files). Final reporting uses an immutable committed tree. The first committed-tree command used unsupported git ls-tree glob magic; listing the tree then applying a declared glob fixed the measurement utility.
- Tests rewrote 24 existing fixture artifacts only in timestamp fields; semantic comparison preceded byte restoration. Benchmarks retained their existing expected outcomes, including their pre-existing artifact-status-consistency metric of 21/23.

No new obligation or severity changes; no edits in the external repository; no capacity-policy change; no new proof authority in adapters. The old baseline goal input remains untouched. The existing graph scope excludes package/asset resolution and ignored build directories. Mandatory installation now needs a registry or a populated cache; there is no optional-parser fallback. Registry publication, push and remote CI were not performed.
