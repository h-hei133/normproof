# Configuration declaration and reader experiment

## Registered criteria

These criteria were written before implementing or running the collector experiment.

The measured relation is: every field declared by the captured `RuntimeConfig` interface has at
least one production read outside its declaration module. A read establishes structural use, not
runtime execution, value propagation, or useful downstream behaviour. The fixture contains an
attributed, tracked excerpt of the original interface; collection reads only the fixture root.

1. **Positive / missing reader.** All declarations joined to production reads must yield a
   `proven` kernel verdict. Removing every production reader of one field must yield `failed`
   and identify that field. Test-only reads, writes, comments and unrelated same-name properties
   do not count.
2. **Aliases.** A renamed type import and an inferred local object alias must resolve to the
   original TypeScript property symbol. Renaming either alias must not change the declaration
   identity. An unrelated object's identically spelled property must not join. Glob capture and
   path rewriting are not symbol resolution.
3. **Conditions.** This relation is existential: a read in either admitted branch counts. It
   does **not** require a reader in every branch. Both-arm, one-arm and no-reader fixtures will
   be measured separately. A supplementary stronger-policy probe will remove the reader from
   one arm while leaving another: a pass then demonstrates that this evidence does not establish
   every-arm coverage. No conclusion about the entire grammar follows from that alone.
4. **Failures.** Syntax errors yield typed `invalid`, absent required declarations yield typed
   `missing`, and unhandled source constructs yield typed `unsupported`. None carries a records
   array. Missing or malformed record fields must be rejected before the expression reader can
   interpret them as an empty reference list.
5. **Empty references.** “An explicit `references: []` on a successfully collected declaration
   means that the complete admitted source scope contains no production reader for that field.
   It is valid evidence of absence and fails the declaration-to-reader obligation. A missing,
   malformed, failed or unsupported references field is not an empty list and must not be
   admitted as one.” An empty declaration set also fails; the profile declares `onEmpty:
   "unsatisfied"` and a target record set.
6. **Replay and bounds.** Identical captured bytes and scope produce identical canonical records
   and verdicts. Relocating the fixture root does not change relative identities. Failed reads,
   escaped paths, symbolic links, file/path/record limits and foreign evidence pointers fail
   closed. No ambient compiler configuration or module files may be read.

## Scope and ownership

This is a proof-input experiment, so admission is proof-critical. It makes no durable product
mutation. Contracts own the closed schema; the filesystem adapter reuses bounded capture; the
engine owns symbol extraction from captured bytes and admission to the existing predicate.
The experiment harness compiles a tracked profile and invokes the existing Proof Kernel. There
is no additional judgement implementation, manifest collector kind or installed command.

Only the configuration interface relation is implemented. Hook union and tool registry sources
will receive a paper analysis after the experiment, without implementing either collector.

## Results

The first run rejected missing readers and named the correct field, but contradicted the
registered **status label**: the Kernel emits `missing / not_proven` for unresolved references,
including a target set that is present but empty. The experiment initially asserted `failed` and
six tests failed (`13 passed / 6 failed`). Inspection of `evaluate.ts` and `norm-engine.ts` showed
that `missingReferences` selects the existing `missing_evidence` derivation. The assertions now
pin that observed contract. This corrects the experimental prediction; it does not weaken the
required rejection or change the Kernel. An empty declaration set has no offending member and
does yield `failed` with `onEmpty: "unsatisfied"`.

## Canonical record contract

The executable closed schema is `src/contracts/proof/canonical-records.ts`. Its JSON document is
`{ "schema": "canonical-records", "version": 1, "records": [...] }`. Every record contains all of:

| Field | Contract |
| --- | --- |
| `id` | Unique bounded stable identity within the capture. A declaration uses `relative-path#RuntimeConfig.field`; a reader uses `relative-path@start:end`. |
| `role` | `declaration` or `reader`. This describes a fact, not whether an obligation holds. |
| `source` | `{path,start,end}`: normalized relative POSIX path and zero-based UTF-16 offsets, start inclusive, end exclusive. No absolute root or host filename. |
| `declaredName` | The field name from the declaration, also carried on a reader for attribution. |
| `symbolId` | The declaration id to which the compiler's property symbol resolved. It is not inferred from a field spelling or a path glob. |
| `references` | Mandatory array of distinct ids. Declarations name observed reader ids; readers name the declaration id. A declaration without readers explicitly has `[]`. |
| `authority` | Source authority, retained by schema and assigned `A0` by this collector. Admission rejects a non-A0 configuration result; the norm cannot set it. |
| `unsupportedReason` | Mandatory `null` in an admitted record. Unsupported captures instead carry a non-null bounded reason in the failure variant, with no records array. |

Missing fields, extra fields, duplicate ids, malformed references, invalid locations and authorities
are typed `invalid`. At most 1,024 records are admitted; text fields are bounded to 512 characters.
References to existing records must cross roles and retain the same symbol identity and declared
name; declarations cannot fabricate self-support or support each other. Shape admission does not
fix dangling references or decide whether a declaration has a reader: the existing predicate
rejects missing targets and empty lists. Collector output and its references are sorted by code
unit and frozen before serialization.

Collection is a discriminated result: `{status:"collected",value:CanonicalRecords}` or
`{status,reason,source,unsupportedReason}`. Failure status is one of `missing`, `unreadable`,
`denied`, `oversized`, `invalid`, `stale`, `unsupported`. `source` is a relative location when one
can be identified, otherwise `null`. Reasons are fixed collector codes, never source bodies or
compiler/OS diagnostic text. `config-evidence.ts` admits the shape again, hashes canonical bytes,
and returns a metadata-only pointer plus a reader bound to that exact pointer. A failed collection
has `content:null`; it never serializes to an empty successful set.

Declaration identity survives alias renaming and workspace relocation. A declaration rename or
module move deliberately changes identity. Reader offsets identify the captured occurrence and
may change after source edits; they do not promise persistent identity across edits. No timestamp,
locale, process randomness, machine root or rendered diagnostic contributes to identity.

## Admitted extraction scope

The fixed TypeScript 5.9.3 dependency already installed by the predecessor supplies the compiler.
The in-memory host sees only `.ts` capture entries and explicitly resolves relative imports to
those entries (`.js` specifiers substitute `.ts`). It reads no compiler configuration, standard
library, package, external file or code execution result. Syntax diagnostics produce `invalid`;
unresolved imports produce `unsupported`; semantic diagnostics produce `invalid` rather than
letting an unresolved type erase a symbol. Input limits are 32 paths, 65,536 bytes per file,
262,144 bytes total, 20,000 traversed AST nodes, depth 128 and 1,024 output records.

The single required interface is `RuntimeConfig` in the designated declaration module, with
identifier property signatures and explicit types. Merges, inherited/generic interfaces and
non-property members are unsupported. Production reads are value-position dot access whose
compiler property symbol is a member of that interface. Imported type aliases and inferred local
object aliases work through that symbol. Plain assignments (including parentheses), comments,
strings, type queries, unrelated objects, and the declaration module do not supply readers.
Compound assignments read their previous value. No claim is made about eventual value use or
whether a function/branch actually executes.

`.test.ts`, `.spec.ts`, and files under `test`, `tests`, or `__tests__` are never reader sources.
They remain in the captured compiler input, so malformed test syntax can conservatively invalidate
the capture. Config element access, destructuring bindings, object spread, optional access and
complex assignment targets and type assertions on configuration values need extraction semantics outside this experiment and return typed
`unsupported` when encountered. This is not a general TypeScript data-flow analysis or a claim of
coverage of the full original configuration interface and its runtime consumers.

Filesystem traversal uses the existing capture owner and its ignored-directory policy. It rejects
symbolic links, invalid UTF-8, non-contained paths, incomplete reads and limits; no partial sources
are returned. Individual captures have byte hashes; this experiment is a read-only snapshot of
those captures, not an atomic multi-file filesystem transaction. The existing capture owner's
concurrent-change limitations remain. Captured bytes determine the result; ambient changes after
capture are not silently reread by the compiler.

## Grammar and collector conclusions

The fixed tracked profile filters declaration records and uses `everyReferenceResolves` with
`targetRecordSet` and `backReferenceField:"references"`. This expresses the declared existential
join, including symbol aliases, without any grammar addition. Explicit empty references reject.
The bare-predicate counterexample still passes when it is given a missing references field and no
target set; schema admission rejects that same input. The generic evaluator was not globally
changed, so unrelated record formats retain their current semantics.

Both-arm and one-arm readers both satisfy this profile (four and two readers respectively). The
stronger policy “every admitted branch has a reader” is **not established**: this schema does not
enumerate branches that have no reader. That is missing collector evidence, not experimental
proof that the grammar cannot express branch coverage after branch facts are collected. No new
predicate or general control-flow parser was added. Missing-reader rejection currently reports
`missing / not_proven` with the field id; improving that attribution to a refutation is a separate
Kernel decision, not a prerequisite to rejecting the input.

| Declaration source, paper analysis only | Same record shape? | Same implemented collector? | Reason |
| --- | --- | --- | --- |
| Configuration interface → property reader | Yes, measured | Yes | TypeScript property symbol joins a declaration to dot reads. |
| Hook union member → dispatch site | Yes, for existence of an explicitly identified dispatch occurrence | No | Union literal membership is not a property symbol; dispatch calls require a distinct trusted callee/argument contract. A coincidental string is not a dispatch. Missing or computed event identity needs an attributed gap. |
| Tool registry entry → use/reachability | Yes for declaration → named use; not sufficient evidence for graph reachability | No | Registry keys, aliases, registration and invocation require registry-specific extraction. Reachability needs entry-point/edge facts, not merely an occurrence. Existing graph predicates can be investigated only once those facts exist. |

Conclusion: **these are multiple evidence adapters**. One configuration collector is implemented;
covering the other two sources would require at least two additional source-specific collectors,
three in total, even if they share TypeScript parsing infrastructure and canonical record shape.
Those two counts are a paper design conclusion, not a claim that their extraction was implemented
or measured. Work stops at this boundary; no hook-union or tool-registry parser was added.
