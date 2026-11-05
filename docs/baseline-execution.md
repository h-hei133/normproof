# Baseline execution record

Status: local implementation and acceptance complete; uncommitted. No push or remote CI was requested or run.
The operator-selected per-module contract is the scope. GOAL.md remains byte-identical to the starting tree.
The historical baseline term already exists; no grammar kind or severity was added or changed.

## Contract and migration

The executable contract is [baseline.ts](../src/contracts/proof/baseline.ts); the delivered JSON Schema is
[baseline.schema.json](baseline.schema.json). The baseline is proof input, so parsing and acceptance persistence
are proof-critical. The result of acceptance is process evidence, not a verdict or obligation closure.

| Input or event | Previous behavior | Current behavior |
| --- | --- | --- |
| Flat numeric baseline | One aggregate used for every module | Typed `baseline-migration` / `stale`; explicit accept required |
| Numeric value term | Closed numeric field lookup | Same lookup inside `values`; `declaredFunctionCount` remains largest module count |
| Existing module | Workspace maximum | Own normalized workspace-relative POSIX path entry |
| New module | Workspace maximum | Explicit `moduleFunctionSeed` from evidence, initially 20 |
| Zero-function module | Not represented by function listing | Acceptance records its path with ceiling 0 |
| Deleted module | Aggregate recalculation only | Ignored at judgement; removed and reported on accept |
| Renamed module | No identity contract | Old identity stale, new identity uses seed; no matching |
| Re-accept | Overwrite aggregate | Record current counts, including decreases; canonical bytes |
| Unresolved graph specifier | Counted as an edge line | Excluded: count comes from structured resolved edges |
| Interrupted write | Potential partial JSON | Complete temporary file, atomic rename, retained uncertain ownership |

The selected stale carrier is the **versioned result of `normproof baseline accept --json`**, specifically
`baselineMigration.staleBaselineEntries`, with each old module identity and `absent_from_current_modules`.
`sourceSnapshot`, `baselineHash`, and `previousBaselineHash` bind the result to captured input and file bytes.
This record embeds actual results below; the operator can save command stdout with the acceptance review.
The result does not modify ledger obligation status or close any proof obligation. The three existing numeric
fields remain numbers; the seed and map are independent versioned fields. Unknown keys, invalid identities,
negative/fractional counts and unsupported versions fail closed.

## Frozen acceptance commands and real output

The committed test source defines the corpus: A has 24 named functions, B has 3; mutations change one
path/count at a time. Each test creates its workspace before reading it. The following command exercises
collection, explicit acceptance and the same judgement entry used by the CLI, and prints the actual results:

```sh
rtk env BASELINE_ACCEPTANCE_OUTPUT=1 npx vitest --run test/adapters/cli/baseline-accept.test.ts test/adapters/cli/baseline-store.test.ts --reporter=verbose
```

Actual output excerpts for the nine acceptance items follow. Status/reason are read from
`verdict.obligations[id=declared_functions_within_module_ceiling]`, not inferred from overall verdict status.
The current runtime changes overall `proven` to `partial` for an advisory finding, while the command exit code
stays 0; this task does not alter that policy.

### 1. Accept A=24, B=3
```json
{
  "id": "declared_functions_within_module_ceiling",
  "title": "No module declares more function-like names than this workspace accepted",
  "blocking": false,
  "status": "satisfied",
  "evidenceIds": [
    "source_module_functions",
    "structure_baseline"
  ],
  "reason": "Obligation declared_functions_within_module_ceiling holds."
}
```
Actual `baseline.json`:

```json
{
  "moduleFunctionCeilings": {
    "src/a.ts": 24,
    "src/b.ts": 3
  },
  "moduleFunctionSeed": 20,
  "values": {
    "declaredFunctionCount": 24,
    "moduleEdgeCount": 0
  },
  "version": 2
}
```
The default manifest has no file-set entry, so `sourceFileCount` is absent, not zero. An additional test
explicitly declares that entry and records `sourceFileCount: 2` while preserving `declaredFunctionCount: 24`.

### 2. A grows from 24 to 25
```json
{
  "id": "declared_functions_within_module_ceiling",
  "title": "No module declares more function-like names than this workspace accepted",
  "blocking": false,
  "status": "failed",
  "evidenceIds": [
    "source_module_functions",
    "structure_baseline"
  ],
  "reason": "Obligation declared_functions_within_module_ceiling does not hold: 1 module(s) exceed their name ceiling (accepted ceiling from baseline structure_baseline): src/a.ts (25 declared names against a ceiling of 24)"
}
```
This distinguishes per-module acceptance from always using seed=20: A=24 passed before this mutation.
A separate B=3 to B=4 test fails, distinguishing it from always using the workspace maximum.

### 3. Delete A
```json
{
  "id": "declared_functions_within_module_ceiling",
  "title": "No module declares more function-like names than this workspace accepted",
  "blocking": false,
  "status": "satisfied",
  "evidenceIds": [
    "source_module_functions",
    "structure_baseline"
  ],
  "reason": "Obligation declared_functions_within_module_ceiling holds."
}
```
Actual versioned stale carrier (one stale entry):

```json
{
  "version": 2,
  "status": "written",
  "mutation": "written",
  "written": {
    "moduleEdgeCount": 0,
    "declaredFunctionCount": 3
  },
  "path": ".normproof/baseline.json",
  "baselineMigration": {
    "fromVersion": 2,
    "toVersion": 2,
    "staleBaselineEntries": [
      {
        "module": "src/a.ts",
        "reason": "absent_from_current_modules"
      }
    ]
  },
  "sourceSnapshot": "sha256:f445a3dd4b1e887a05dfd2289e08894b73fa88c32f78e0288fc66818eddc3c4c",
  "baselineHash": "sha256:c6ccbcbbe9458001a6105ecae989ae260920fd958171af1776f9397f3d589587",
  "previousBaselineHash": "sha256:cf066d555043b9eb534e9cb0976d1adc4b97e397186869670641184b5a1c55c6"
}
```
### 4. Rename B

At the new path, 20 names pass and 21 fail before accepting the rename:
```json
{
  "atSeed": {
    "id": "declared_functions_within_module_ceiling",
    "title": "No module declares more function-like names than this workspace accepted",
    "blocking": false,
    "status": "satisfied",
    "evidenceIds": [
      "source_module_functions",
      "structure_baseline"
    ],
    "reason": "Obligation declared_functions_within_module_ceiling holds."
  },
  "overSeed": {
    "id": "declared_functions_within_module_ceiling",
    "title": "No module declares more function-like names than this workspace accepted",
    "blocking": false,
    "status": "failed",
    "evidenceIds": [
      "source_module_functions",
      "structure_baseline"
    ],
    "reason": "Obligation declared_functions_within_module_ceiling does not hold: 1 module(s) exceed their name ceiling (accepted ceiling from baseline structure_baseline): src/renamed.ts (21 declared names against a ceiling of 20)"
  }
}
```
Actual acceptance result after restoring the renamed module to 3 names:

```json
{
  "version": 2,
  "status": "written",
  "mutation": "written",
  "written": {
    "moduleEdgeCount": 0,
    "declaredFunctionCount": 3
  },
  "path": ".normproof/baseline.json",
  "baselineMigration": {
    "fromVersion": 2,
    "toVersion": 2,
    "staleBaselineEntries": [
      {
        "module": "src/b.ts",
        "reason": "absent_from_current_modules"
      }
    ]
  },
  "sourceSnapshot": "sha256:4a67d88f9d0076b99e0567059242ea1df52b8a4d8d3202986a58cb9087348f50",
  "baselineHash": "sha256:bdb511a745bd5c695bb3ba122f31adaeb22d568528eb9d86709ba4fac3f93684",
  "previousBaselineHash": "sha256:c6ccbcbbe9458001a6105ecae989ae260920fd958171af1776f9397f3d589587"
}
```
The two acceptance files (before and after rename) differ as follows. Command:

```sh
rtk proxy diff -u tmp/baseline-before-rename.json tmp/baseline-after-rename.json
```

Actual content diff (diff exit 1 denotes differences):

```diff
--- before-accept/baseline.json
+++ after-accept/baseline.json
@@ -1,6 +1,6 @@
 {
   "moduleFunctionCeilings": {
-    "src/b.ts": 3
+    "src/renamed.ts": 3
   },
   "moduleFunctionSeed": 20,
   "values": {
```

### 5. Unresolved specifier does not count as an edge

The frozen source declares `a -> b` and `a -> missing`; only `b` exists. Actual resolved edges,
listing and accepted value:
```json
{
  "moduleEdgeCount": 1,
  "actualEdges": [
    {
      "from": "src/a.ts",
      "to": "src/b.ts"
    }
  ],
  "listing": "src/a.ts -> src/b.ts\nunresolved: src/a.ts -> ./missing.js\n"
}
```
### 6. Legacy baseline migration

After the graph probe, remove the unresolved import so the migration test is isolated. Read the flat file
`{"declaredFunctionCount":24,"sourceFileCount":2,"moduleEdgeCount":1}` through the collector and engine reader:
```json
{
  "status": "stale",
  "kind": "baseline-migration",
  "fromVersion": 1,
  "toVersion": 2,
  "failure": "baseline-migration stale: flat numeric baseline requires explicit baseline accept"
}
```
```json
{
  "verdictStatus": "partial",
  "obligation": {
    "id": "declared_functions_within_module_ceiling",
    "title": "No module declares more function-like names than this workspace accepted",
    "blocking": false,
    "status": "failed",
    "evidenceIds": [
      "source_module_functions",
      "structure_baseline"
    ],
    "reason": "Obligation declared_functions_within_module_ceiling does not hold: baseline-migration stale: flat numeric baseline requires explicit baseline accept"
  }
}
```
The collector successfully acquired the legacy file. The baseline reader, not the evidence failure enum,
owns this `stale` result. Explicit re-accept migrates it to version 2.

### 7. Atomicity, conflict and interruption

`baseline-store.ts` captures old bytes and identity before collection, obtains `baseline.json.lock` with
exclusive creation, checks the expected snapshot again, writes and syncs `baseline.json.pending`, checks
identity again, atomically renames in the same directory, and syncs the directory. An ownership marker is
synced before installation. Equal-byte replay preserves the existing file identity. Competing candidates
and changed old bytes or identities return conflict instead of silently replacing another accepted state.

The test injects interruption at the rename boundary after asserting the temporary file is complete and
the visible file still has the old complete bytes. Actual output:
```json
{
  "interrupted": {
    "status": "uncertain",
    "mutation": "uncertain",
    "failure": "baseline installation settlement is uncertain; ownership retained"
  },
  "visible": "old bytes\n",
  "pending": "new bytes\n",
  "lockRetained": true
}
```
A second test performs rename and then loses its response: the new file remains visible, outcome is
`uncertain`, and ownership remains. No automatic retry or rollback is attempted. A live competing writer
also yields a conflict. These are deterministic fault simulations, not a physical power-loss test.

### 8. Repeated acceptance

A separate compiled CLI probe created the same A=24/B=3 workspace, invoked `baseline accept --json` twice,
and copied the resulting files to `tmp/baseline-first.json` and `tmp/baseline-repeat.json`.
First result: `status: written`, `mutation: written`. Second: `status: replayed`, `mutation: none`.
Both hashes: `sha256:cf066d555043b9eb534e9cb0976d1adc4b97e397186869670641184b5a1c55c6`.

```sh
rtk proxy diff -u tmp/baseline-first.json tmp/baseline-repeat.json
```

Actual stdout/stderr: empty. Exit: 0. The test also asserts byte identity after renamed-module acceptance:
```json
{
  "status": "replayed",
  "mutation": "none",
  "baselineHash": "sha256:bdb511a745bd5c695bb3ba122f31adaeb22d568528eb9d86709ba4fac3f93684",
  "previousBaselineHash": "sha256:bdb511a745bd5c695bb3ba122f31adaeb22d568528eb9d86709ba4fac3f93684",
  "diff": ""
}
```
### 9. Full validation

```sh
rtk proxy sh -c 'npm run typecheck && npm test'
```

Actual successful output:

```text
npm notice run tsc --noEmit
Test Files  105 passed (105)
     Tests  1019 passed (1019)
```

Typecheck exit 0; suite exit 0. Structure, documentation, naming/dependency, proof-input, existing literal
pack, and deterministic ledger/verdict tests are included in this complete suite.

## Additional required checks

| Command | Actual result |
| --- | --- |
| `rtk npm run build` | exit 0; clean build, TypeScript emit, executable preparation |
| `rtk npm run verify:package-archive` | exit 0; `archiveEntries: 115` |
| `rtk npm run verify:package-imports` | exit 0; `forbidden_imports` passed |
| `rtk npm run test:package` | exit 0; 16 installed scenarios, including `installed_baseline_accept_and_replay` |
| `rtk npm run test:dogfood` | exit 0; `proven`, 19 obligations, `installedMatchesSource: true`, `completionGateBlocked: false` |
| `rtk npm run benchmark:run` | exit 0; software 6 cases, 2 proven / 3 not_proven / 1 failed |
| `rtk npm run benchmark:cross-domain` | exit 0; 23 cases, 4 proven / 18 not_proven / 1 failed |
| `rtk npm run measure:vacuity` | exit 0; `obligations: 19 has_teeth: 19 vacuous: 0 already_failing: 0` |
| `rtk npm run judge:self` before and after | exit 0; `proven`, 19 obligations, 0 proof gaps |
| `rtk git diff --check` | exit 0, no output |

Benchmark tracked outputs had no semantic diff. Cross-domain's existing `artifactStatusConsistentCount`
remains 21/23; this task does not claim to repair that prior result. The suite's 24 timestamp-only fixture
changes were byte-normalized against HEAD, verified as timestamps only, and restored.

The generated profile has the same three obligations and severity assignments before and after. Its
function ceiling expression remains a baseline reference; the evidence schema supplies module identities.
Rendered default-profile prose size was measured with the pre-change and current compiler over the same
profile: **697 -> 736 UTF-8 bytes**. Actual profile:
```json
[
  {
    "id": "source_graph_is_acyclic",
    "severity": "advisory",
    "expression": {
      "kind": "acyclic",
      "evidenceId": "source_module_graph"
    }
  },
  {
    "id": "source_graph_has_no_unresolved_specifiers",
    "severity": "blocking",
    "expression": {
      "kind": "none",
      "evidenceId": "source_module_graph",
      "matches": "unresolved: */**"
    }
  },
  {
    "id": "declared_functions_within_module_ceiling",
    "severity": "advisory",
    "expression": {
      "kind": "groupSizeUnder",
      "evidenceId": "source_module_functions",
      "ceiling": {
        "kind": "baseline",
        "evidenceId": "structure_baseline"
      },
      "onEmpty": "unsatisfied"
    }
  }
]
```
## Investigation, boundaries and limitations

The first typecheck exposed return-type inference for the collector's new structured fields; an explicit
collection result type fixed it. The first focused run had two test-authoring failures (`eq` instead of the
existing `==` operator, and an assumed file-set entry absent from the current generator); both fixtures were
corrected to the established contract. The first full suite had 1015 passes and one old prose expectation
for the aggregate maximum; it now asserts per-path acceptance and explicit seed wording. Later full runs
passed. None was treated as a transient success, no tests were skipped, and severity was not relaxed.

The old growth fixtures actually added a new path. They now grow the existing path, and the new-path case
has independent 20/21 coverage. Literal ceiling results keep their original diagnostics. Schema/parser
agreement, optional numeric fields, invalid identity shapes, unknown fields, failed reads, symlinks,
foreign workspace binding, zero ceilings, changed seed preservation and byte/identity conflicts are covered.

Only the requested repository changed. Core/engine never import adapters; RunInputs remains metadata-only;
accept is explicit and cannot be invoked by judge. No heuristic rename mapping, new grammar kind, new
severity, ambient-history baseline or object-valued BASELINE_FIELDS entry was introduced. No memory files,
operator GOAL bytes, external project files, commits, pushes or remote CI state were changed.

The existing regex function collector and module parser limits remain; this work does not prove AST-level
count accuracy or expand syntax support. Exclusive ownership coordinates NormProof accept writers; hostile
filesystem replacement in the final OS pathname interval is outside that cooperative protocol. Interrupted
ownership requires operator inspection before retry. No real power-cut or additional-platform durability
claim is made. The schema is delivered in the repository; package resources remain unchanged.
