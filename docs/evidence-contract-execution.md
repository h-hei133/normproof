# Evidence contract execution record

## Initial inspection and version decision

The ledger already carries version, runId, generatedAt, manifest, normProfile,
verificationCommandMatch, compiledObligations, obligationSourceSummary, schemaContracts,
evidenceRegistry, obligations, evidenceBindings, claimBindings, proofGaps, summary and derivation.
Its summary has statusCounts, openCount, failedCount, proofGapCount and obligationFirings.
The registry records identity, kind, path, authority, presence, producer, summary and optional errors.
It does not carry a source snapshot, collector version, per-evidence effective limits, byte hashes
or a structured capture result that distinguishes an empty collection from a failed collection.

Extending ledger requires a version bump and a schema change: the validator's allowedKeys,
the schema's additionalProperties:false and the literal version "0.8" lock the existing shape
together. Manifest collection uses ledger 0.9, with evidence envelope version 1. Existing
pre-built pointers keep producing ledger 0.8: their collector identity and source snapshot are
unavailable, so they cannot honestly produce the new envelope. The 0.8 validator rejects the
envelope field. Obligation status sets do not change.

The proof input, failure attribution and ledger contract are proof-critical. Collection stays in
the filesystem adapter; the envelope records provenance and projects the kernel's verdict, and
cannot grant proof authority. RunInputs remains metadata-only with its existing four fields.

The filesystem walker currently catches directory read failures and continues, so its empty
listing alone cannot establish a clean collection. This must be fixed before accepting the new
envelope. Single-file collection currently stats without reading; hashing must happen in the
bounded acquisition path, and the evidence reader must reuse that acquisition without rereading.

Determinism acceptance covers verdict.json and report.md verbatim, and ledger.json with only
generatedAt removed. This task does not guarantee byte-identical enforcement.json,
open-obligations-summary.json or evidence/run-trace.jsonl; their timestamps remain operational
records. Baseline lifecycle changes and parser completeness are outside this task.

The benchmark runners rebuild their generated case artifacts from tracked case inputs. Serialized
ledger fixtures must be regenerated using fixtures:regen rather than edited by hand; any necessary
tracked fixture regeneration will have its own commit.

GOAL.md is retained byte-for-byte. It describes the baseline capability already in the starting
commit. This execution adds the explicitly requested evidence contract without changing the norm
packs or adding expression kinds.

## Commit message

- feat(evidence): bind judgement artifacts to versioned capture provenance

No fixture migration commit is needed: fixtures:regen produced no tracked content change.

## Envelope field sources

All hashes use SHA-256, lowercase hex with the `sha256:` prefix. Metadata objects use the existing
canonical JSON serializer. The envelope is metadata only; file bodies remain outside RunInputs.

| Field | Source and meaning |
| --- | --- |
| version | Closed envelope contract, `1`. Ledger version is independently `0.9`. |
| runId | Validated sidecar invocation; must match the ledger. |
| workspace | Collector's workspace relative to the evidence-manifest directory; no absolute machine path. |
| sourceSnapshot | Hash of the evidence-id-keyed capture snapshot map. Identifies observed declared scope, not undeclared files. |
| manifestHash | Canonical validated evidence manifest, including effective default byte limit and all source declarations. |
| profile.id / version | The actual profile loaded and compiled by the judgement path. Must match ledger.normProfile. |
| profile.hash | Canonical parsed profile content, not its pathname or modification time. |
| captures[id].path / sourceKind | Manifest path or glob and the source kind that was actually collected. |
| captures[id].collector | `filesystem/<source-kind>`, implementation contract version `1`. Regex module extraction remains bounded to the existing scanner. |
| captures[id].authority | `evidenceSourceAuthority`, supplied by collection and bound to the same services authority map; never inferred from an evidence id. |
| captures[id].status | `present`, or missing/unreadable/denied/oversized/invalid/stale/unsupported. Failure is checked before presence. |
| captures[id].sourceSnapshot | Hash of source declaration, observed path list, hashes of successfully acquired file bytes and capture status. A failed capture is explicitly incomplete; this is not a complete-workspace hash. |
| captures[id].artifactHash | Same hash as EvidencePointer.hash, or null when no complete artifact was acquired. File, baseline and record-projection sources hash original file bytes. File-set/module sources hash synthesized artifact bytes. |
| captures[id].limits | Only the limits actually queried by this collector/evaluation, under that evidence id; see below. |
| captureFailures | Exact evidence-id-sorted projection of failed captures and their typed cause. No raw exception or evidence body. |
| verdictStatus | Existing Proof Kernel verdict, checked against ledger.derivation; the envelope makes no proof decision. |
| artifactHashes | Evidence-id-keyed non-null pointer hashes. Includes acquired invalid JSON bytes; excludes incomplete collection artifacts. Not a self-hash of ledger or timestamped diagnostics. |

`contentLoaded:false` means no raw content is attached to the proof pointer. It does not mean the
collector never read the file. The bounded acquisition computes the byte hash before decoding;
the adapter's captured-content reader reuses the acquisition rather than reading the file again.
For baseline and JSON projection, the hash identifies the original artifact while the engine reads
its canonical projection. For synthesized sets and graphs, sourceSnapshot additionally binds the
underlying source bytes, so a source edit cannot hide behind an unchanged list of paths or edges.

| Limit key | Owning query |
| --- | --- |
| maxPaths | Manifest collection's existing 4096-path walk ceiling. |
| maxFileBytes | Effective manifest byte ceiling at file acquisition (default 1048576). |
| maxRecords | Record projection's 1024-record ceiling, when JSON navigation reaches records. |
| maxGraphEdges | MODULE_GRAPH_MAX_EDGES, 8192 resolved collector edges. Unresolved records are not counted as edges. |
| expressionMaxSetMembers | Actual serialized member/record budget queried by the expression reader; 8192 for graph listings, 1024 for record sets. |
| expressionMaxGraphEdges | OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES, 8192 resolved edges after parsing. |
| expressionMaxGraphSteps | Existing 20000-step reachable-path budget, only when reachability is evaluated. |

The serialized graph member budget also bounds unresolved records. This is reported as a member
budget, separately from edge ceilings. No baseline measurement or obligation threshold changed.

Verdict remains proven/partial/not_proven/failed. Base obligations remain satisfied/missing/failed.
Ledger obligations remain open/satisfied/failed/not_proven/waived, including the fixed summary keys.
Unsupported is an evidence state only. A blocking rule testing for an unsupported capture still
cannot close through it: the norm engine's existing required-evidence error gate retains the gap.

## Implementation and failure coverage

The existing collector now uses one bounded acquisition owner for file reads and contained walks.
Directory read errors are returned rather than dropped. Single-file oversized evidence retains its
known presence and byte size. Manifest inputs are validated for direct collector calls as well as
CLI calls. Module patterns matching a source extension outside the declared scanner family produce
unsupported. Existing JavaScript/TypeScript scanner completeness is not expanded or certified.

Envelope construction binds ids, paths, hashes, authority and state back to collected pointers;
foreign/conflicting metadata fails before any artifact is written. A repeated construction yields
the same envelope. Unknown fields, versions, invalid hashes, foreign run/profile identities and an
unsupported obligation status are rejected. The source snapshot aggregate is recomputed in validation.
A writer that installs ledger bytes and then loses its acknowledgement causes the invocation to
reject; it is not retried and later artifacts are not written. This is not cross-artifact atomicity.

The collector can distinguish a clean empty set from failure, so the first stop condition does not
hold. Benchmark-generated artifacts are untracked, generated by the existing runners from tracked
inputs, and were successfully rebuilt. No unbuildable benchmark fixture was found.

## Acceptance evidence

Commands below were run from the repository root with the RTK prefix. Full operational logs and
actual artifacts are under `.normproof/runs/evidence-contract/`; they are ignored process residue,
not committed proof inputs. The committed executable coverage is
`test/runtime/evidence-envelope.test.ts` plus the existing collection and determinism suites.

### Frozen-input replay

Two consecutive commands over the same workspace, manifest and profile:

```sh
rtk npm run sidecar:run -- .normproof/judge-input.json .normproof/runs/evidence-contract/replay/first --evidence-manifest .normproof/evidence-manifest.json
rtk npm run sidecar:run -- .normproof/judge-input.json .normproof/runs/evidence-contract/replay/second --evidence-manifest .normproof/evidence-manifest.json
```

Both emitted proven. JSON parsing removed only the top-level generatedAt from each ledger,
then serialized both with the same indentation. The actual diff results were:

```text
diff -u first/verdict.json second/verdict.json: exit=0, stdout=''
diff -u first/report.md second/report.md: exit=0, stdout=''
diff -u first/ledger-masked.json second/ledger-masked.json: exit=0, stdout=''
```

The mask and comparison are reproducible from the repository root:

```sh
rtk proxy python3 - <<'PY'
import json, subprocess
from pathlib import Path
base = Path('.normproof/runs/evidence-contract/replay')
for name in ('first', 'second'):
    ledger = json.loads((base / name / 'ledger.json').read_text())
    del ledger['generatedAt']
    (base / name / 'ledger-masked.json').write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + '\n')
for artifact in ('verdict.json', 'report.md', 'ledger-masked.json'):
    result = subprocess.run(['diff', '-u', str(base / 'first' / artifact), str(base / 'second' / artifact)], capture_output=True, text=True)
    print(artifact, result.returncode, repr(result.stdout))
    assert result.returncode == 0
PY
```

The regression tests additionally change only mtime (same outputs), source bytes (different snapshot),
manifest limit (different manifest hash), and profile content under the same id (different profile hash).
The existing baseline determinism tests cover separate workspace locations and absent run history.

### Actual collector failures and repaired counterparts

`rtk npx vitest run test/runtime/evidence-envelope.test.ts` exercises each failure through
collectEvidence and runSidecarCli, then repairs its source and asserts proven. It does not inject an
error string for these six fixtures. Separate typed-status tests cover stale without a stale producer.
The same fixture inputs were also run through the CLI adapter and persisted under acceptance/.

| Fixture | Real producer | verdict.json status and obligation reason |
| --- | --- | --- |
| missing | Absent file | not_proven — `Failed to read evidence file sample: missing: evidence path does not exist` |
| unreadable | Regular file used as a directory; filesystem ENOTDIR | not_proven — `Failed to read evidence file sample: unreadable: evidence path cannot be read` |
| denied | Symlink escaping workspace | not_proven — `Failed to read evidence file sample: denied: evidence path resolves outside the workspace` |
| oversized | File exceeding manifest maxFileBytes=8 | not_proven — `Failed to read evidence file sample: oversized: sample.txt exceeds the 8 byte ceiling` |
| invalid | Malformed JSON through record-projection | not_proven — `Required evidence file sample contains invalid content.` |
| unsupported | Module graph pattern matching a Rust source | not_proven — `Failed to read evidence file sample: unsupported: module syntax is outside the collector scope` |

The recorded reasons can be inspected directly:

```sh
rtk proxy python3 - <<'PY'
import json
from pathlib import Path
for path in sorted(Path('.normproof/runs/evidence-contract/acceptance').glob('*/out/verdict.json')):
    verdict = json.loads(path.read_text())
    print(path.parent.parent.name, verdict['status'], verdict['obligations'][0]['reason'])
PY
```

The empty workspace and failed workspace produced these ledger projections:

```json
{"version":"0.9","capture":{"sourceKind":"file-set","status":"present","artifactHash":"sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","limits":{"maxPaths":4096}},"captureFailures":[],"verdictStatus":"proven"}
{"version":"0.9","capture":{"sourceKind":"file","status":"unreadable","artifactHash":null,"limits":{"maxFileBytes":1048576}},"captureFailures":[{"evidenceId":"sample","cause":"unreadable"}],"verdictStatus":"not_proven"}
```

The test also compares an empty file-set with a file-set whose root is unreadable. Empty collections
have a complete empty-artifact hash; failed ones have no synthesized artifact hash.

### Validation results

| Command | Actual result |
| --- | --- |
| npm run typecheck && npm test | Passed; 101 files, 958 tests. |
| npm run judge:self | proven, 19 obligations, 0 proof gaps, before and after. |
| npm run build | Passed. |
| npm run verify:package-archive | Passed; 113 archive entries. |
| npm run verify:package-imports | Passed; forbidden imports checked. |
| npm run test:package | Passed; all 15 installed-command/import/cleanup scenarios. |
| npm run test:dogfood | Passed; proven, exitCode 0, obligationCount 19, installedMatchesSource true. Rebuilt and rerun after the final source changes. |
| npm run benchmark:run | Passed; 6 cases: 2 proven, 3 not_proven, 1 failed; 4 false-completion cases caught. |
| npm run benchmark:cross-domain | Passed; 23 cases: 4 proven, 18 not_proven, 1 failed; 19 false-completion cases caught. |
| npm run measure:vacuity | baseline proven; obligations 19, has_teeth 19, vacuous 0, already_failing 0. |
| npm run fixtures:regen | Passed; regenerated successful-multi-command (proven), failed-multi-command (failed), missing-evidence-manifest (not_proven). No tracked fixture content changes. |
| Python jsonschema Draft202012Validator | 9 actual ledgers validated; 0 errors. |
| git diff --check | Passed. Documentation, naming, structure, dependency and architecture guards passed in the full suite. |

The schema diff is reproducible with:

```sh
rtk git diff --no-index -- schemas/ledger-v0.8.schema.json schemas/ledger-v0.9.schema.json
```

Its semantic changes are the 0.9 identity, required closed evidenceEnvelope and normProfile, and
alignment with current compiled obligations (no obsolete required type field; advisory accepted).
The old schema is unchanged. Evidence-registry version stays 0.8; its shape did not change.

### Failures investigated during execution

- Initial focused collection tests caught two compatibility regressions: oversized file presence/size
  and the failing member's relative path. Both were restored; existing tests were not weakened.
- New test inputs initially used wrong profile/expression field names and omitted profile.name.
  They were corrected to the existing contract before producing acceptance evidence.
- The first unrestricted npm test entered an existing ignored research copy under tmp and hung in a
  foreign test. Inspector state identified its exact active test; that process was interrupted with
  exit 130. vitest.config.ts now discovers the complete repository test tree only. No repository test
  was excluded or skipped.
- The first full run also exposed a type-only dependency cycle and an architecture count of 13 over
  the existing bound 11. Removing the cycle and placing traversal with bounded acquisition, with
  limits supplied by the manifest owner, restored the existing guards without raising thresholds.
- A commentary update initially mistook successful command exit for a proven self judgement. The
  full ledger showed partial from that cycle. The update was corrected, and subsequent machine
  results explicitly checked proven, 19 obligations and 0 gaps.
- Independent schema validation exposed the obsolete compiled-obligation type requirement in the
  copied schema. Only the new schema was corrected; all 9 actual ledgers then validated.
- A new graph test incorrectly expected acyclic to reject unresolved imports. Direct collector and
  evaluator inspection showed unresolved is preserved but governed by a separate obligation. The
  test now asserts zero resolved edges and the exact unresolved record. The early diagnosis of a
  scanner miss was withdrawn; no parser change was made.

### Delivery boundaries and limitations

Only this repository changed. Norm pack obligations and severities, expression kinds, baseline
acceptance, hook allow/block semantics, and RunInputs fields are unchanged. No external host code or
real-provider checks were involved. Push and remote CI were not requested and have not been run.

The envelope covers declared collection scope and observed bytes. It does not claim an atomic
whole-workspace snapshot under concurrent edits, a complete parser, or baseline migration semantics.
The acquisition rejects a file changing during its read; it does not reread files to establish a
global filesystem transaction. The file-set source now reads matched files to obtain byte identity,
so an unreadable or oversized member is attributable instead of silently appearing as a path-only fact.
Multiple artifact writes are not an atomic publication transaction. Unknown write settlement rejects
without retry or a successful invocation claim; an already written artifact may remain.
