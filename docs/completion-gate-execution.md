# Completion gate Stop result execution record

This record executes R0a under P1-D14, P1-F35, P1-C17, P1-C23 and P1-C26. It records adapter
behavior and command evidence; it is not a Proof Kernel verdict.

## Initial state

`--emit-result` already existed for the write gate. The Stop gate had no flag wiring at any of its
three CLI layers: `dispatch.ts` called `gateStop()` without argv, `normproof.ts` declared a no-arg
entry, and completion-gate `main()` accepted no argv. The two gates therefore have separate CLI
connections rather than a shared one. Completion allow projection returned `undefined`, making
empty stdout ambiguous.

## Changes

- `gate stop` passes `rest.slice(1)` through `CliEntries`, the installed CLI thunk, and
  `completion-gate/hook.ts` `main(argv)`.
- `--emit-result` selects a versioned `normproof.completion-gate.stop` `0.1.0` envelope. Without
  it, default output is unchanged: allow/report-only paths are silent and blocks retain their old
  `{ decision: "block", reason }` body.
- `runId` is copied only from this run's `OpenObligationsSummary`. Evidence identity is collected
  only from this run's verdict and ledger IDs, sorted and deduplicated; no ID is invented, and an
  empty set is `["unspecified"]`.
- Invalid JSON maps to `unsupported/invalid_input`; internal hook exceptions map to
  `failed/internal_error` in the explicit envelope. Existing `decideCompletionGate` semantics are
  unchanged.

## Envelope fields

| Field | Source |
| --- | --- |
| `contract` | `COMPLETION_GATE_CONTRACT_NAME` and `COMPLETION_GATE_CONTRACT_VERSION`, emitted as paired `name` and `version` |
| `decision` | `allow`, `block`, `unknown`, `unsupported`, or `failed` projection |
| `reasonCode` | Existing allow reasons plus closed `actionable_gap`, `invalid_input`, and `internal_error`; `not_configured` projects to `unsupported` |
| `reason` | Human-readable gate reason, bounded to 4,000 UTF-8 bytes |
| `runId` | Summary `runId`; omitted when no summary exists |
| `evidenceIdentity` | Existing verdict/ledger evidence IDs; `["unspecified"]` when empty |
| `proofVerdict` | `proven`, `partial`, `not_proven`, `failed`, or `not_reported`; `unknown` is intentionally excluded |

## Termination mapping

| Gate path | Decision | Reason code | Proof verdict |
| --- | --- | --- | --- |
| proven | allow | proven | proven |
| advisory only | allow | advisory_only | partial |
| stop re-entry | allow | already_blocked_once | not_reported |
| no judge input | unsupported | not_configured | not_reported |
| null verdict or empty blocking summary | unknown | could_not_judge | not_reported |
| actionable blocking gap | block | actionable_gap | not_proven or failed |
| invalid JSON | unsupported | invalid_input | not_reported |
| internal exception | failed | internal_error | not_reported |

## Re-entry issue retained for R0b

`stop_hook_active` still short-circuits before a new judgement. The envelope makes that fact visible,
but the second Stop cannot verify whether repair succeeded, so C2's bounded re-entry cannot obtain a
second judgement from this path. Two directions remain unselected: (A) retain yield and require
Claude Code/Codex to accept completed-but-unproven with a host-side bound; or (B) re-judge on re-entry,
which requires the host to own a counter and progress fingerprint because the current boolean payload
alone cannot safely bound a loop.

## Acceptance evidence

All first-attempt payloads set `stop_hook_active: false`.

- Proven workspace with the flag emitted `decision: "allow"`, `reasonCode: "proven"`,
  `runId: "repository-engineering"`, the collected evidence IDs, and `proofVerdict: "proven"`.
- The same workspace without the flag had zero stdout bytes.
- A temporary unproven workspace emitted `decision: "block"`, `reasonCode: "actionable_gap"`,
  a bounded reason, and `proofVerdict: "not_proven"`; without the flag it emitted the original
  block body. Its explicit re-entry emitted `allow/already_blocked_once/not_reported`.
- A workspace without `judge-input.json` emitted `unsupported/not_configured`.
- Invalid stdin emitted `unsupported/invalid_input`; a parseable payload without `cwd` against a
  malformed judge input emitted `unknown/could_not_judge`. Both used `proofVerdict: "not_reported"`.

Raw stdout captured from the acceptance probes:

```text
{"contract":{"name":"normproof.completion-gate.stop","version":"0.1.0"},"decision":"allow","reasonCode":"proven","reason":"Every blocking obligation holds.","runId":"repository-engineering","evidenceIdentity":["adapter_sources","agent_invariants","core_filesystem_references","core_sources","engine_closures","guard_tests","product_direction","run_metadata","runtime_adapter_references","runtime_sources","source_module_functions","source_module_graph","structure_ownership","task","task_manifest"],"proofVerdict":"proven"}
```

The matching default invocation had an empty stdout (`0` bytes). The re-entry probe emitted:

```text
{"contract":{"name":"normproof.completion-gate.stop","version":"0.1.0"},"decision":"allow","reasonCode":"already_blocked_once","reason":"The host marked this Stop as a re-entry after a previous block; no new judgement was made.","runId":"repository-engineering","evidenceIdentity":["adapter_sources","agent_invariants","core_filesystem_references","core_sources","engine_closures","guard_tests","product_direction","run_metadata","runtime_adapter_references","runtime_sources","source_module_functions","source_module_graph","structure_ownership","task","task_manifest"],"proofVerdict":"not_reported"}
```

The other explicit results were:

```text
{"contract":{"name":"normproof.completion-gate.stop","version":"0.1.0"},"decision":"unsupported","reasonCode":"not_configured","reason":"No completion-gate configuration was found for this workspace.","evidenceIdentity":["unspecified"],"proofVerdict":"not_reported"}
{"contract":{"name":"normproof.completion-gate.stop","version":"0.1.0"},"decision":"unsupported","reasonCode":"invalid_input","reason":"The completion gate input was not valid JSON.","evidenceIdentity":["unspecified"],"proofVerdict":"not_reported"}
{"contract":{"name":"normproof.completion-gate.stop","version":"0.1.0"},"decision":"unknown","reasonCode":"could_not_judge","reason":"The completion gate could not reach a verdict.","evidenceIdentity":["unspecified"],"proofVerdict":"not_reported"}
```

The unproven explicit result carried the complete bounded block reason on the same JSON line; its
stable prefix was:

```text
{"contract":{"name":"normproof.completion-gate.stop","version":"0.1.0"},"decision":"block","reasonCode":"actionable_gap","reason":"NormProof completion gate: blocking obligations are still open.
```

## Validation

- `npm run typecheck`: exit 0 (`ok`).
- `npm test`: 109 files and 1089 tests passed.
- Focused completion/dispatch tests: 3 files and 28 tests passed.
- `npm run build`: exit 0 (`ok`).
- `npm run verify:package-archive`: 116 archive entries.
- `npm run verify:package-imports`: 116 archive entries; forbidden-import scenario passed.
- `npm run test:package`: all 17 installed scenarios passed.
- `npm run test:dogfood`: verdict `proven`, exit code 0, 19 obligations, source/installed match.
- `git diff --check`: exit 0 after fixture timestamp restoration and temporary-output cleanup.

## Commit message version

`feat(completion-gate): emit versioned Stop result envelopes`

No Cheers files, ledger/verdict formats, grammar kinds, obligations, severities, or
`decideCompletionGate` rules were changed. Push and remote CI were not run.
