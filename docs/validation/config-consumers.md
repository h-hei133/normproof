# Configuration consumer execution record

Status: Done for the bounded prototype; local changes are uncommitted. Fixture inputs are staged
so they are tracked. No commit, push or remote CI run was requested or performed. The proposed
commit message appears below.

This executes the operator's declaration-to-reader experiment. The predecessor is present at
commit `d18beb4` (pinned TypeScript source parsing); its contract and corpus are recorded in
`module-extraction.md`. The active attachment selects the configuration consumer relation and
forbids grammar additions and external repository edits. `GOAL.md` is the historical baseline
input identified by the supplied decisions, remains byte-identical to HEAD, and is not rewritten.

## Deliverables and boundaries

- `src/contracts/proof/canonical-records.ts`: strict schema, identity and role consistency,
  source locations, mandatory reference arrays, authority, unsupported reasons and typed failures.
- `src/adapters/sidecar-file/config-sources.ts`: bounded capture using the existing filesystem owner.
- `src/engine/proof/expression/config-consumers.ts`: the one configuration source collector over
  captured TypeScript, with canonical symbol joins and production-only readers.
- `src/engine/proof/expression/config-evidence.ts`: schema revalidation and content bound to an
  exact metadata-only pointer, including a typed stale-pointer failure.
- `test/fixtures/config-consumers/`: 29 tracked files, including nine independent capture roots
  and a fixed profile using the existing predicate. No runtime reference to the external source.
- `test/experiment/config-consumers.ts`: reproducible capture → schema → profile → Kernel experiment.
- `docs/architecture/config-consumer-experiment.md`: pre-implementation registered criteria,
  schema semantics, supported scope, experiment conclusions and two paper analyses.
- `STRUCTURE.md` and the implementation map: current ownership. The TypeScript project excludes
  deliberately malformed fixture source while retaining its collector tests.

The collector produces facts; the profile declares the join; the existing Proof Kernel returns
the verdict. RunInputs, the grammar, evaluator, Kernel derivation, shipped packs, dependencies,
installed command and publication authority are unchanged. No adapter decides proof truth, no
general parser is introduced, and no hook or registry collector is implemented.

## Acceptance commands and observed output

Detailed output is retained in [config-consumer-output.txt](config-consumer-output.txt). The file
omits only the runner's absolute-workspace banner and start/duration lines; per-case JSON and test
results are actual stdout. Commands below use the required RTK wrapper.

### Cases and Kernel verdicts

Command: `rtk proxy node --import tsx test/experiment/config-consumers.ts` (exit 0).

| Case | Collection | Declaration / reader count | Actual verdict |
| --- | --- | --- | --- |
| positive | collected | 2 / 2 | proven |
| missing-reader | collected | 2 / 1 | not_proven |
| alias | collected | 2 / 2 | proven |
| unrelated same-name property | collected | 2 / 1 | not_proven |
| both-branches | collected | 2 / 4 | proven |
| one-branch | collected | 2 / 2 | proven |
| no-branch | collected | 2 / 1 | not_proven |
| parse-failure | invalid | no records | not_proven |
| unsupported element access | unsupported | no records | not_proven |

Actual missing-reader reason:

```text
Obligation config_fields_have_readers does not hold: 1 record(s) in config_records have unresolved references: runtime-config.ts#RuntimeConfig.maxTurns (missing: [config_records])
```

Actual parse-failure output:

```json
{"case":"parse-failure","collection":"invalid","reason":"config_parse_diagnostics","hasRecords":false,"verdict":"not_proven","obligations":[{"status":"missing","reason":"Required evidence file config_records contains invalid content."}]}
```

The pre-registered alias criterion is original property-symbol identity, not glob rewriting.
The renamed import and local object alias pass; the unrelated same-name property fails. Renaming
aliases preserves declaration ids. Conditions were pre-registered as existential, matching the
source check: a read in either branch counts. The stronger every-arm experiment deliberately
removes one arm's readers and still passes; these facts do not prove every-arm coverage.

### Empty references, malformed evidence and failure boundaries

Command:

```text
rtk npx vitest run test/engine/proof/expression/config-consumers.test.ts test/adapters/config-sources.test.ts --maxWorkers=1 --reporter=verbose
```

Actual output: `Test Files 2 passed (2)`; `Tests 29 passed (29)`; exit 0. The retained verbose
output names each case, including the bare-predicate vacuity reproduction, absent/malformed fields,
typed invalid without records, alias identity, stronger-branch probe, duplicate/self-support,
pointer binding, empty declarations, limits and root relocation.

The schema's exact empty-reference semantics are:

> An explicit `references: []` on a successfully collected declaration means that the complete
> admitted source scope contains no production reader for that field. It is valid evidence of
> absence and fails the declaration-to-reader obligation. A missing, malformed, failed or
> unsupported references field is not an empty list and must not be admitted as one.

Command used to read that original paragraph and the paper analysis from the contract:

```text
rtk proxy node --import tsx --input-type=module -e 'import { readFile } from "node:fs/promises"; const text = await readFile("docs/architecture/config-consumer-experiment.md", "utf8"); for (const heading of ["5. **Empty references.**", "| Declaration source, paper analysis only", "Conclusion: **these are multiple evidence adapters**."]) { const start = text.indexOf(heading); if (start < 0) throw new Error("contract text missing"); const end = text.indexOf("\n\n", start); console.log(text.slice(start, end === -1 ? undefined : end)); }'
```

Exit 0; stdout contained the paragraph above and the three-row analysis table. This read is a
document inspection, not a test of source extraction.

### Second and third declaration sources: paper result

The printed conclusion was:

```text
Conclusion: **these are multiple evidence adapters**. One configuration collector is implemented;
covering the other two sources would require at least two additional source-specific collectors,
three in total, even if they share TypeScript parsing infrastructure and canonical record shape.
```

Hook unions require event membership plus an identified dispatch-call/argument contract; a string
occurrence does not establish dispatch. Tool registries require registry identities and invocation
binding; reachability additionally requires graph/entry-point evidence. The record schema can
carry both existence relations but this property-symbol collector cannot extract either. No
claim of their implementation or measured conformance is made. The requested stop boundary was
observed.

### Repository validation

Command: `rtk proxy bash -c 'npm run typecheck && npm test -- --maxWorkers=1'`.

Final actual output after the strict-authority negative case was added (exit 0):

```text
npm notice run normproof@0.1.0 typecheck
npm notice run tsc --noEmit
npm notice run normproof@0.1.0 test
npm notice run vitest --run --maxWorkers=1
Test Files 108 passed (108)
Tests 1083 passed (1083)
Duration 50.12s
```

Heavy commands ran serially. No test was skipped or weakened to obtain this result.

`rtk npm run build` returned `ok`, exit 0. The source prototype is not connected to the installed
entry graph; this build checks compatibility of the existing product, while `typecheck` compiles
the new experiment owners. Package metadata and build entry configuration did not change.

`rtk git diff --check` returned exit 0 with no output. The full suite includes structure, naming,
documentation, tracked-input, dependency and existing shipped-pack regression tests. An earlier
focused guard run returned `7 passed` files / `24 passed` tests, exit 0.

After the execution record was written, the documentation, structure, repository-boundary and
tracked-input guards returned `5 passed` files / `20 passed` tests, exit 0. Final inspection found
zero generated fixture diffs and zero remaining experiment workspaces. GOAL working-tree, index
and HEAD bytes were identical. Both unstaged and staged `git diff --check` passed. The new owners
are absent from the installed build graph, matching the stated experiment-only delivery boundary.

Fixture tracking was inspected with `git ls-files test/fixtures/config-consumers`, comparing its
list to every file below the fixture root, and `git check-ignore --stdin` over that list:

```text
Tracked fixture files: 29
Untracked or ignored fixture inputs: 0
No external fixture links: True
```

The nine declaration copies were compared, field line by field line, to the committed source
identified in the fixture README: `Verbatim field-line excerpts verified against committed
source: 9`. This was a read-only provenance check during development; no test depends on that
external repository. Fixture root relocation produced identical records and identical Kernel
results. Fixture declaration ids and paths contain no machine root.

## Failed attempts and investigation

1. **Pre-registered label prediction was wrong.** The first focused run returned `6 failed / 13
   passed`, all six expecting `failed` but receiving `not_proven`. Source inspection confirmed
   that `everyReferenceResolves` supplies `missingReferences`; the existing Kernel derives
   `missing_evidence` and `not_proven`. Tests now require that exact status and the offending field.
   No proof rule, expected rejection, severity or derivation was weakened. The initial prediction
   and correction remain in the registered-criteria document.
2. **Deliberate reverse test.** Replaced the test-file classifier temporarily with `false`, ran
   `rtk npx vitest run test/engine/proof/expression/config-consumers.test.ts --maxWorkers=1 -t
   'missing-reader has'`, then restored the source bytes in `finally`:

   ```text
   AssertionError: expected 'proven' to be 'not_proven'
   Tests 1 failed | 21 skipped (22)
   mutation exit: 1
   collector restored byte-for-byte: True
   ```

   The skipped count belongs only to the explicitly filtered mutation probe. The restored focused
   suite returned 29 passed, with no skipped tests. The final full suite also has no skipped tests.
3. **Fixture residue check refused first.** The suite rewrote 24 existing generated fixture
   artifacts. A semantic cleanup check initially allowed only `generatedAt` and `timestamp`, so
   it stopped at an `enforcement.json` diff. Inspection showed the remaining field was `createdAt`.
   After comparing parsed JSON/JSONL with exactly these three timestamp keys removed, all 24 were
   restored byte for byte. No semantic fixture change was discarded.

No intermittent product test failure was observed. No remote CI or external platform evidence is
claimed. The bounded corpus establishes the selected relation; it does not establish full-source
conformance, every-path reading, runtime execution, downstream usefulness, or cross-platform
filesystem behaviour. Collection reuses existing per-file capture and does not claim atomic
multi-file acquisition.

## Commit message version

No commit has been created. Ready-to-use message:

```text
feat(evidence): prototype canonical configuration consumer records

Collect a tracked configuration fixture through bounded capture and TypeScript symbol identity.
Admit closed declaration and reader records to the existing everyReferenceResolves predicate.
Keep missing fields and parse failures distinct from explicit empty references.

Record alias and conditional-reader experiments, actual Kernel verdicts, reverse validation,
and the separate collectors needed for hook and registry declaration sources.
```
