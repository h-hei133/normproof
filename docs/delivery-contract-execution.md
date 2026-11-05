# Delivery contract execution record

The operator requested six independently reversible fixes. The starting commit is `77f5ce9`.
Only this repository is in scope. GOAL.md is retained byte-for-byte; it describes the baseline
capability already delivered before this task. No obligation severity or proof authority changes.
Operational protocol and hook output are delivery contracts; report and result paths project existing
proof results. The kernel, blocking summary and enforcement remain their semantic owners.

The evidence-envelope prerequisite is satisfied by committed `77f5ce9`: ledger 0.9 and envelope 1
have closed validation, with field sources and compatibility recorded in
`docs/evidence-contract-execution.md`. Report/envelope edits start only after this inspection.
Raw command logs and acceptance artifacts live under ignored `.normproof/runs/delivery-contracts/`.
They are engineering evidence, not an alternative source of proof truth.

## Profile object delivery

Chosen contract: `compile_norm_prose.profile` is an object, as advertised by tool discovery.
The handler serializes that object into the existing profile parser; it rejects JSON text, arrays,
null, scalar values and missing arguments with `-32602`. Invalid profile fields and unknown expression
fields also return `-32602` through the existing parser. No dual-shape compatibility or schema
relaxation was added. The user guide now documents the object form.

Reproduction: `rtk npx vitest run test/adapters/protocol/stdio-server.test.ts` with the new tests and
the original handler returned `Tests 9 failed | 10 passed (19)` (`prose-before.log`). The object
call received the old JSON-text error. With the handler fixed it returned `Tests 19 passed (19)`
(`prose-after.log`). Wrong-shape cases assert the exact error code and message. An initially written
test wrongly assumed the top-level parser rejects unknown fields, then assumed the first shipped
obligation was expression-based; inspection corrected the fixture to an explicit expression with an
unknown field. The original full-suite run therefore had one fixture failure; the corrected suite
passed. The shared parser's existing semantics were not changed to accommodate the fixture.

The same test compares `judge_workspace` to `runSidecarCli`, including byte-identical verdict files,
and compares `check_file_write` to `collectWriteGateFacts` plus `decideWriteGate`. These are the same
existing owners used by CLI judgement and the write hook; neither protocol path gained evaluation
logic. Source inspection confirms those calls remain in `stdio-server.ts`.

Validation before commit:

- `rtk npm run typecheck`: exit 0 (`typecheck-first.log`).
- `rtk npm test`: `Test Files 101 passed (101); Tests 965 passed (965)` (`prose-suite.log`).
- `rtk npm run build`: exit 0 (`build-first.log`).
- `rtk npm run judge:self`: exit 0, `verdictStatus: proven`, zero open obligations and proof gaps
  (`judge-first.log`).
- `rtk git diff --check`: exit 0.

Commit subject: `fix(protocol): accept the advertised profile object`.
Push and remote CI are not requested and are not claimed.

## Protocol negotiation

The supported set is exactly `2026-07-28`, `2025-11-25`. `initialize` validates version,
capabilities and client identity; a supported revision is echoed with server identity and tools
capability. Unsupported revisions return deterministic `-32602`, a readable full list and
`data.supportedProtocolVersions`. Notifications receive no response and `ping` returns `{}`.
Initialization creates no proof session; existing discovery and direct tool calls remain usable.
No incompatible published interface change was required.

Reproduction: `rtk npx vitest run test/adapters/protocol/stdio-server.test.ts` before the fix returned
`Tests 9 failed | 19 passed (28)` (`negotiation-before.log`): initialize answered method-not-found.
After the fix, `rtk npx vitest run test/adapters/protocol` returned `Test Files 2 passed (2);
Tests 30 passed (30)` (`negotiation-after.log`). The process tests run an actual pinned SDK 1.31.0
client, whose latest revision is asserted as `2025-11-25`, and a separate `2026-07-28` wire client.
Both initialize over stdio and make a subsequent tool call; the SDK also lists tools. The SDK is an
exact dev dependency, never a runtime dependency. Tests exercise the source entry; package/build
acceptance separately checks the compiled delivery surface.

`rtk npm run typecheck` and `rtk npm run build` exited 0. `rtk npm test` returned
`Test Files 102 passed (102); Tests 976 passed (976)`. `rtk npm run judge:self` remained proven.
Logs are `negotiation-typecheck.log`, `negotiation-build.log`, `negotiation-suite.log`, and
`negotiation-judge.log`. `rtk git diff --check` passed.

Commit subject: `fix(protocol): negotiate supported MCP revisions`.

## Exit policy and observation

README, the user guide, and `normproof judge --help` distinguish blocking (default), advisory, and
observation. Both CLI thresholds preserve 1 for could-not-judge; blocking returns 0 for advisory-only
partial, while advisory returns 2. Threshold selection does not alter severity, enforcement or proof
truth. A watch workflow that forces exit 0 is observation and cannot supply release-gate evidence.
No external workflow was changed.

The help path now works without workspace configuration. Before the fix,
`rtk npx vitest run test/adapters/cli/judge-argv.test.ts` returned `1 failed | 5 passed (6)`:
`judge --help` exited 1 asking the operator to initialize. Afterward it returned `6 passed (6)`.
`rtk node --import tsx src/adapters/cli/normproof.ts judge --help` exits 0 and prints both thresholds,
all exit codes, and the observation warning (`exit-help.txt`). The exact reviewable change is retained
in `exit-semantics.diff`.

Concurrent implementation tests were intentionally red when a combined run was attempted: three
report/audit assertions failed, and the unfinished generator note mutation failed typecheck with
`Property 'push' does not exist on type 'readonly string[]'`. Package archive validation stopped at
that same type error. These are development failures, not acceptance passes. To validate this commit
independently, the staged patch was applied to detached HEAD in `tmp/exit-contract-check` and run with
`rtk proxy bash -c 'npm run typecheck && npm test && npm run build && npm run judge:self && git diff --check'`.
It exited 0: `Test Files 102 passed (102); Tests 977 passed (977)` and `verdictStatus: proven`
(`exit-isolated.log`). The temporary checkout contains no additional product change.

Commit subject: `docs(cli): distinguish observation and judgement exit policies`.

## Generated pack and write-rule agreement

`init` now emits three source obligations: cycle freedom (advisory), unresolved-specifier absence
(blocking), and the accepted module-function bound (advisory). The source-volume obligation and its
unused file-set evidence are retired. No remaining severity changed. Typed resource limits remain
in collection and are covered by the evidence-envelope tests, independently of module quality.
An observed constitution still adds its own existence obligation. Unsupported source languages with
no constitution now decline generation instead of receiving only a volume obligation.

The orphan filename rule is retired. The generated rules are explicitly empty and init explains
`not_configured`; graph and baseline obligations need workspace evidence and have no equivalent
single-write rule. Operators can author pack-backed rules. The installed acceptance fixture does so
explicitly to preserve real denial and allow tests. The matcher is exactly
`^(?:Write|Edit|MultiEdit|NotebookEdit)$`; lowercase and host-specific spellings stay adapter concerns.

Pre-fix reproduction commands and actual results:

```text
rtk npx vitest run test/adapters/cli/init.test.ts -t 'pack-backed|exact matcher' --reporter=verbose
Tests 2 failed | 15 skipped (17)
generated write rule filenames_carry_no_phase_labels has no generated obligation
prefixWrite: expected true to be false

rtk npx vitest run test/adapters/cli/generated-pack.test.ts -t 'does not generate a source-volume' --reporter=verbose
Tests 1 failed | 6 skipped (7)
expected { ... } to be undefined; id source_volume_within_ceiling, literal value 20
```

Skipped here means outside the explicit test-name filter; no tests were disabled. The subsequent
five-file generator/tier suite passed 33 tests. Root validation added prose and resource-envelope
coverage: `rtk npx vitest run test/adapters/cli test/engine/norm-prose-compiler.test.ts
test/guard/gate-tier-agreement.test.ts test/runtime/evidence-envelope.test.ts` passed 9 files / 92 tests
(`generator-after.log`). The temporary workspace probe is reproducible with
`rtk node --import tsx .normproof/runs/delivery-contracts/init-probe.mts`:

```text
obligations: source_graph_is_acyclic, source_graph_has_no_unresolved_specifiers, declared_functions_within_module_ceiling
writeRuleIds: []; tierAgreement: true
Write true; Edit true; MultiEdit true; NotebookEdit true
prefixWrite false; EditSuffix false; write false; apply_patch false
```

The first manual probe supplied only one file and correctly declined the existing two-file detection
threshold; the probe now supplies two files and explicitly checks `declined` before reading outputs.
No detector threshold changed. The readonly note issue was repaired by copying the returned notes.

Integrated checks before commit: typecheck, 102 test files / 985 tests, build, judge:self proven, and
diff check all passed (`validated.log`). Package archive/import checks, installed package acceptance,
and installed dogfood passed (`package-validation-after.log`); dogfood reports 19 obligations,
proven, and installed/source agreement. The initial package-state guard failure was caused by root
restoring timestamp-only fixtures while the check ran; a stationary-worktree rerun passed.

Commit subject: `fix(init): align generated write rules and retire volume limits`.

## Explicit write-hook result

`normproof gate write --emit-result` emits one JSON object for every outcome:
`{ decision: allow|block, reasonCode, reason }`. The default formatter remains untouched: allows emit
nothing and denial uses the existing host permission frame. The explicit result replaces that frame
only when requested. It reports the gate disposition, never host permission or proof truth.

`rtk npx vitest run test/adapters/write-gate.test.ts` with tests and the old hook returned
`2 failed | 14 passed (16)` (`hook-before.log`): allow stdout was empty and block still had only the
default permission frame. After implementation, the adapter/runtime suites passed 48 tests; adding
unsupported/malformed-input result cases brought them to 49 (`hook-final.log`). The typecheck also
passed. `rtk npm test` subsequently passed 102 files / 986 tests (`hook-suite.log`).

The compiled-entry probe `rtk node .normproof/runs/delivery-contracts/hook-probe.mjs` returned:

```json
{"decision":"allow","reasonCode":"no_violation","reason":"The applicable write rules found no violation."}
{"decision":"allow","reasonCode":"not_configured","reason":"No write rules are configured for this workspace."}
{"decision":"allow","reasonCode":"could_not_decide","reason":"The write gate could not reach a decision."}
```

All three exited 0; the accompanying regression test asserts empty default stdout for each and the
unchanged denial frame. No default-output stop condition occurred. Build and installed hook acceptance
were included in the preceding integrated/package validation. The added final test changes no source.

Commit subject: `feat(hooks): expose explicit write-gate results on request`.

## Advisory report and emitted artifact paths

Chosen envelope shape: conditional audit paths, retaining the flat string map. No `required` wrapper
shape is introduced. A successful default run declares seven emitted paths; audit mode declares ten.
Both `--include-audit-artifacts` and the existing `--with-audit-artifacts` are accepted. Inspection also
found failed invocations declared nonexistent core artifacts: they now declare only sidecar-result.json
when that write succeeds, and no paths when the result write cannot be confirmed. Missing/uncertain
publication is not promoted to success; exit remains 1. Internal nominal artifact registries remain
unchanged.

The report has an explicit all-severity missing/failed section and chooses repair guidance from actual
failed obligations. No change to kernel verdict derivation, `openBlockingObligations`, enforcement or
exit thresholds was needed. Consumer inspection found no stop condition: enforcement, open summary and
completion gate consume structured verdict/summary fields; none parses the report's failure section.

Pre-fix command:
`rtk npx vitest run test/runtime/sidecar-cli.test.ts -t 'handwritten advisory|core proof artifacts|accepts --'`
returned `3 failed | 1 passed`, with 13 outside the filter (`advisory-red.log`). The failures were the
hidden advisory, absent-but-declared audit files and unrecognized audit flag. The handwritten pack
uses a single advisory `count(sample) <= 0` expression over one present sample; it genuinely fails.
The existing partial verdict, default exit 0 and empty blocking enforcement already passed.

After repair, the runtime/contract/report/completion focused suite passed 4 files / 50 tests
(`advisory-after.log`). Further failure-output tests and the complete suite passed 102 files / 986
tests (`hook-suite.log`). Typecheck, build, judge:self and diff check passed. Report heading snapshots
were regenerated with `rtk npm run fixtures:regen`, while domain fixtures were regenerated by their
tests; timestamp-only churn was restored. Benchmark summary changes are the report's 17 additional
heading bytes and deterministic artifact-key ordering, with no verdict/count changes.

Actual retained fixture command:
`rtk node --import tsx .normproof/runs/delivery-contracts/advisory/probe.mts`.
The initial manual input omitted required taskManifest.version and correctly failed validation; it
was corrected to 0.5 before acceptance. Final output (`advisory/probe.log`):

```json
{"audit":false,"exitCode":0,"verdictStatus":"partial","openBlockingObligations":[],"declaredExistingPaths":7}
{"audit":true,"exitCode":0,"verdictStatus":"partial","openBlockingObligations":[],"declaredExistingPaths":10}
```

The artifacts are `advisory/default/report.md`, `advisory/default/sidecar-result.json`,
`advisory/audit/report.md`, and `advisory/audit/sidecar-result.json` beneath the run directory.
The test separately verifies `--fail-on advisory` exits 2 without changing the partial verdict.
Failed input and unwritable result paths have explicit regression coverage.

Final package revalidation after the failure-envelope change: `rtk npm run test:package` and
`rtk npm run test:dogfood` both passed (`package-final.log`), archive 113 entries, 19 obligations,
proven, installed/source agreement. The compiled protocol entry also passed SDK 1.31.0 negotiation
and a tool call (`compiled-clients.log`). Both benchmark commands exited 0, and `measure:vacuity`
reported `obligations: 19 has_teeth: 19 vacuous: 0 already_failing: 0` (`benchmarks-vacuity.log`).

Commit subject: `fix(report): expose advisory failures and emitted artifact paths`.

## Delivery accounting

| Operator item | Independent commit |
| --- | --- |
| N3-1 | `d2d9e1a` — advertised profile object |
| N3-2 | `147b928` — supported MCP negotiation |
| N3-3 | Final commit with subject above — report and artifact projection |
| N3-4 | `9274d22` — generator agreement and volume retirement |
| N3-5 | `91e8fc5` — explicit hook result |
| N3-6 | `163ddfd` — exit semantics and help |

GOAL.md working-tree, index and committed bytes match SHA-256
`bb68f6b21be7b44091068644ae6627c804ce69143bab2e68ae370e22b278e8fa`; its unchanged blob is
included in every commit tree. No external repository changed. Push and remote CI were not requested
and have not run. Tests prove local delivery behavior, not real-host integration, provider behavior,
or release readiness. Generated empty rules intentionally provide no write enforcement until authored.
The SDK is a development-only dependency; no runtime dependency or proof authority was added.

Independent rollback validation initially found conflicts in the appended execution record and
adjacent README additions. The six local commits were rebuilt with the complete execution record
owned by this final delivery commit and separated README paragraphs; implementation content is unchanged.
A compiled object-profile probe initially asserted the template title, but prose renders expression
semantics. It was corrected to assert the returned dependency-cycle text; the request had succeeded.

Final rollback audit: each of the six commits was reverted separately from the final tree with
`git revert --no-commit <commit>`, followed by `npm run typecheck && npm test`. All six operations
were conflict-free and all six validation runs exited 0. Each isolated tree was reset between cases.
Logs: `reversal-after.json`, `reversal-tests.json`, and `revert-<commit>.log` in the run directory.
The rebuilt final tree passed 102 files / 986 tests, typecheck, build, judge:self proven and diff check
(`rebuilt-validation.log`). Only README placement and execution-record commit ownership changed
when rebuilding the six local commits; source, tests, fixtures and package contents stayed identical.
