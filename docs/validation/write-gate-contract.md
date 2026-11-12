# Write gate contract

This is the C3a handoff for a host adapter consuming the existing NormProof write gate. It freezes the
pre-action scope and the machine outcomes without adding a second proof path or a default whole-repository
pre-checker.

The write gate is a bounded `PreToolUse` adapter. It can deny a proposed write when a declared rule fires;
it cannot close an obligation, establish a proof verdict, or claim that the final workspace is compliant.
The complete frozen request cases are in [`contract-cases.json`](../../test/fixtures/write-gate/contract-cases.json).

## Semantic split

| Surface | Pre-action subject | Whole-workspace subject | Frozen boundary | Counter-example retained |
| --- | --- | --- | --- | --- |
| `filenameTokens` | The final path segment of a **new** file | A state invariant may inspect all current files | This is a grandfathered transition. Existing files are not re-judged by the pre rule. | Editing existing `src/runtime/legacy-temp.ts` is allowed even though its name contains `-temp`. |
| Baseline ratchet | No baseline read is performed | The declared `.normproof/baseline.json` is the accepted state for a full judgement | A ratchet compares current collected facts with the committed accepted input. It is not a new-file transition. | A module equal to its accepted per-path ceiling passes; growth beyond it fails. Delete and rename policy stays with the full judgement. |
| Direct layering (`forbiddenImport`) | One proposed source path and its literal relative import paths | The captured graph can judge all admitted direct edges | Type-only imports are included. Non-relative aliases/packages are outside this local resolver. Target existence is not asserted by the pre gate. | `src/runtime/type-leak.ts` importing `../adapters/type-only.js` is denied even if that target is not present; a package alias is not a local direct edge. |
| Reachability / transitive layering | Not decidable from one write | A future graph rule may judge captured paths and edges | A transitive or future-graph claim remains a scope gap; `could_not_decide` is not a pass. | A write that adds a legal direct edge cannot be reported as proving that every reachable path is legal. |
| Source/test classification | The rule's explicit `from`, `to`, and `pattern` globs | The full pack's declared evidence scope | There is no implicit source/test classifier and no alias expansion in the pre gate. | A `test/**` path is outside a `src/runtime/**` rule unless a fixture declares a second rule. |

`filenameTokens` therefore remains a transition rule by policy choice. The old `-temp` modification from
C06 is retained as a negative control; this task does not silently convert it into a state-wide denial.
The baseline is a ratchet owned by the full judgement, not a reason to make every pre write stateful.

The proposed target itself must be physically contained, using its existing ancestor when a leaf or
parent is missing. After containment succeeds, only an `ENOENT` target inspection establishes a new
file; denied, exhausted-resource and other failed inspections remain `could_not_decide`. Existing
non-regular targets also remain unknown. Every leaf symbolic link is unknown, including links to an
existing workspace file: rules apply to the host's proposed path spelling, and this input does not
establish whether the host follows or replaces that link. Containment failures, including dangling
links, never establish absence. Ordinary missing-file creation and regular-file replacement remain
supported. This pre-action observation does not bind a later host write against filesystem races.

Source parsing is requested only by a matching `forbiddenImport` or `moduleFunctionCeiling` rule.
Path, filename and directory rules can judge Markdown, JSON or other content without interpreting it
as source code. Function counting retains required content and shared-parser failures, but does not
require computed dependencies to resolve or acquire import candidate directories. Those facts are
required only by an applicable import rule. The shared parser still rejects source names that cannot
be represented in its module-evidence format, including import names, even for function-only rules.
An absent applicable numeric fact leaves the pure decision `could_not_decide`; an unmatched rule or
directory replacement needs no count. A known violation still denies when another count is unknown,
without implying that the other rule was decided. No empty fact substitutes for a required read.

The existing full-judgement baseline contract remains the source of whole-workspace ratchet examples.
Its minimum accepted input is versioned and per-module:

```json
{
  "version": 2,
  "values": { "declaredFunctionCount": 24, "moduleEdgeCount": 1 },
  "moduleFunctionSeed": 20,
  "moduleFunctionCeilings": { "src/a.ts": 24 }
}
```

With that input, `src/a.ts` at 24 names is accepted and the same path at 25 is a full-judgement
failure. That state result is independent of the pre result for the write that introduced it; the
pre gate can only report a direct rule it actually received and evaluated.

The direct seam is intentionally narrower than reachable analysis. `forbiddenImport` reuses the parser and
the candidate policy owned by the module graph. Which file an ambiguous source specifier
names depends on the project — `./x.js` is `x.ts` in TypeScript and `x.js` in plain JavaScript — so the
write collector asks the workspace's own directory listings and keeps the first candidate that exists.
That is the same authority TypeScript and Node consult, and the same fixed order the graph uses, so a
`.ts` source wins over a build-emitted `.js` in both consumers. The gate still does not read the captured
module set, so a workspace whose evidence glob is narrower than its tree can still disagree with the
judge. Extensionless imports also check the graph's file and directory-index candidates in its fixed
order. A missing candidate directory is known absence, while an unreadable, oversized or physically
uncontained candidate directory yields `could_not_decide`; it must not become a lexical clean result.
Containment validation failures, including dangling symbolic links, remain unknown even when their
cause is `ENOENT`. Only a missing directory after successful containment validation is known absence.
If every candidate is known absent, the lexical path remains without asserting target existence.
An examined candidate leaf that is a symbolic link remains `could_not_decide`, without following the
link or skipping it for a later candidate. Unrelated links in the same directory do not affect the
candidate. A link cannot become a known-absent regular file through directory-entry filtering.
The graph may emit an unresolved row or a typed collection failure later; the pre gate cannot claim
that result early.

One `readdir` per distinct directory is taken when a specifier needs the ambiguity resolved, sharing a
single listing across every import that points into it. Earlier measurements, before the added
physical-containment checks, were near 0.7 ms for 51 imports, about 10 ms with per-import `stat`, and
about 375 ms for full evidence collection. These historical observations do not establish current
latency or a performance bound. Directory listings over the entry bound are treated as unknown, not
as empty.

For `Write` and `Edit`, only an explicit complete `content` string is projected as proposed content. A raw
replacement fragment (`new_string`, `newText`, `new_source` or `text`) is not complete content, and
partial arguments prevent an accompanying `content` field from being judged. Applicable content
rules then retain `could_not_decide`; single-target path rules may still judge the reported path.
Explicit `files`, `targets` or `operations` inputs remain `not_a_judged_write`, as do `edits` entries
that name any path other than the outer target. A pathless edit or an edit naming the identical outer
path retains single-target partial-edit handling. Different path spellings are not normalized into
the same target, and the parser does not infer arbitrary tool semantics from opaque input fields.
Multiple-target input cannot establish a clean result by supplying one allowed decoy path.
`NotebookEdit`, `MultiEdit` and `apply_patch`
remain `not_a_judged_write`; a host must supply a verified whole-file projection before using this
single-file seam for their effects.

## Version and compatibility

Write-rule validation is closed at version `0.1.0`: unknown rule kinds and fields fail validation. The
fixture uses only the existing `forbiddenImport` and `filenameTokens` variants and is supplied explicitly;
`normproof init` continues to write `{"version":"0.1.0","rules":[]}` because generated workspace
obligations need whole-workspace evidence. No default rule is compiled into a generic pre checker.

The default `normproof gate write` output is the existing host wire:

- allow: no stdout bytes, so the host's ordinary approval flow continues;
- deny: `hookSpecificOutput.permissionDecision = "deny"` and a bounded `permissionDecisionReason`.

The opt-in `--emit-result` output is the additive adapter result already owned by
`src/contracts/hooks/write-gate-contracts.ts`:

```json
{"decision":"allow","reasonCode":"no_violation","reason":"The applicable write rules found no violation."}
```

It has no second durable artifact and no new proof authority. A C3b consumer must pin the existing CLI and
write-rule contract (`0.1.0`), preserve the legacy host wire, and treat an unknown future reason code as
unknown. The following reason codes are currently closed:

| Explicit result | Meaning for a consumer | Proof meaning |
| --- | --- | --- |
| `allow / no_violation` | Every applicable local rule had a known non-violation result | Local pre observation only; never whole-workspace proof |
| `allow / could_not_decide` | Input, declared rule loading, containment, parser, or bounded fact collection was insufficient | Unknown; must not enter a compliance-success denominator |
| `allow / not_configured` | The rule configuration file was absent | Unknown/disabled; not compliance |
| `allow / not_a_judged_write` | The payload did not identify one of the supported write tools | Unsupported; not compliance |
| `block / violation` | A declared local rule fired | A local denial; still not a final proof verdict |

Malformed hook JSON is emitted as `allow / could_not_decide` only when `--emit-result` is requested; the
legacy path remains silent and writes the diagnostic to stderr. An explicitly empty content string is
known input and can be judged; missing content is unknown whenever an applicable content rule needs it.
A missing rule file beneath a real configuration directory, or an absent configuration directory,
remains `not_configured`.
A readable valid empty rule set produces `no_violation`. Malformed JSON, invalid rule schemas,
unreadable files, directory targets, invalid parents and dangling rule-file links produce
`could_not_decide`; they cannot silently disable a declared gate. A failed read reporting `ENOENT`
inspects only the rule leaf and fixed configuration parent, with no ancestor walk. Failed inspection
is unknown. A linked configuration parent with an absent leaf remains unknown even when its target
is a real directory; readable valid rules through that link retain their existing behavior.
Rule contents and native read/parser errors do not enter stdout or stderr.
The default hook remains silent for this unknown result; a host consuming `--emit-result` applies
its declared unknown policy. These are observable adapter states, not proof states.

## Frozen JSON cases

The fixture's cases are intentionally explicit and use the existing result shape. Representative actual
outputs are:

```json
{"decision":"block","reasonCode":"violation","reason":"NormProof write gate: this write violates a declared rule.\n\nPath: src/runtime/type-leak.ts\n\n- runtime_must_not_import_adapters: imports src/adapters/type-only.ts\n  Move the adapter call behind a runtime boundary.\n\nAdjust the write to satisfy the rule. If the rule is wrong, say so and stop rather than working around the gate."}
```

```json
{"decision":"allow","reasonCode":"could_not_decide","reason":"The write gate could not reach a decision."}
```

```json
{"decision":"allow","reasonCode":"not_configured","reason":"No write rules are configured for this workspace."}
```

```json
{"decision":"allow","reasonCode":"not_a_judged_write","reason":"The payload does not identify a supported write."}
```

The corresponding legacy deny is still the host subset, with no `continue: false`:

```json
{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"<the same bounded reason>"}}
```

## Policy choices left for C3b

The NormProof contract supplies facts and dispositions. The host experiment must choose and record one
consumer policy before counting outcomes:

1. **Observe-only (current default):** invoke the pre gate, block only `violation`, and classify all three
   other allow reasons separately. `no_violation` is a local direct-rule observation, not a compliance
   claim.
2. **Block on unknown:** treat `could_not_decide`, `not_configured`, and `not_a_judged_write` as a host
   policy refusal. This changes host behavior and therefore requires an explicit C3b decision; it is not
   enabled here.
3. **Whole-workspace comparison:** run the normal judge on the final snapshot as a separate arm. It is the
   only arm that can evaluate baseline ratchets, reachable graph questions, target existence, and all
   declared evidence. It must not be reported as the pre gate.

The first policy keeps the current permission and severity defaults. Whichever policy C3b selects, started
trials with unknown or unsupported outcomes remain in the denominator with their cause; they are never
relabelled as `allow` success or as Proof Kernel truth.
