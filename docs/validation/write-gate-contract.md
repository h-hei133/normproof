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
the candidate policy owned by the module graph. Which file a `.js`, `.jsx`, `.mjs` or `.cjs` specifier
names depends on the project — `./x.js` is `x.ts` in TypeScript and `x.js` in plain JavaScript — so the
write collector asks the workspace's own directory listings and keeps the first candidate that exists.
That is the same authority TypeScript and Node consult, and the same fixed order the graph uses, so a
`.ts` source wins over a build-emitted `.js` in both consumers. The gate still does not read the captured
module set, so a workspace whose evidence glob is narrower than its tree can still disagree with the
judge, and a directory that cannot be listed falls back to the lexical `.ts` mapping. Neither the gate
nor this contract asserts that the target exists. The graph may emit an unresolved row or a typed
collection failure later; the pre gate cannot claim that result early.

One `readdir` per distinct directory is taken when a specifier needs the ambiguity resolved, sharing a
single listing across every import that points into it. That keeps a 51-import file near 0.7 ms rather
than the ~10 ms a per-import `stat` would cost, and stays far below the ~375 ms evidence collection the
header comment contrasts against. Directory listings over the entry bound are treated as unknown, not
as empty.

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
| `allow / could_not_decide` | Input, containment, parser, or bounded fact collection was insufficient | Unknown; must not enter a compliance-success denominator |
| `allow / not_configured` | No readable rule configuration was available | Unknown/disabled; not compliance |
| `allow / not_a_judged_write` | The payload did not identify one of the supported write tools | Unsupported; not compliance |
| `block / violation` | A declared local rule fired | A local denial; still not a final proof verdict |

Malformed hook JSON is emitted as `allow / could_not_decide` only when `--emit-result` is requested; the
legacy path remains silent and writes the diagnostic to stderr. An explicitly empty content string is
known input and can be judged; missing content is unknown whenever an applicable content rule needs it.
A malformed or missing rule file is treated as `not_configured` by the existing loader. Those are
observable adapter states, not proof states.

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
