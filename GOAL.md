Project Milestone: v0.14.3 - Contract Freeze, Boundary Closure, and v0.14 Hardening Completion

1. Version Purpose

v0.14.3 is not a new capability milestone.

Its purpose is to complete the v0.14 hardening series by closing the remaining boundary gaps left after v0.14.2.

The system must leave this milestone with a frozen core input contract, strict evidence pointer discipline, precise evidence error reporting, safe trace output, and clear separation between adapter state and core state.

2. Version Completion Requirements

- RunInput Contract Freeze:
  Every object passed into the core as RunInputs must be explicitly typed as RunInputs.
  It must contain only runId, taskText, taskAllowsMutation, and evidences.
  It must not carry taskManifestText, runMetadataJson, verification output text, final answer text, git diff text, package script text, or any old flat evidence field.

- Adapter State Separation:
  task manifest text, run metadata text, repair plan text, and validation-only text may exist inside adapters as local variables.
  They may be parsed before calling core or passed through explicit options.
  They must not be hidden inside RunInputs.

- Strict Path Containment:
  Filesystem backed evidence readers must reject any pointer whose resolved file target is outside the allowed run directory or scenario directory.
  The containment check must not rely only on string prefix comparison.
  It must use a robust relative path check and reject upward traversal and absolute escape cases.

- Explicit Legacy Fallback:
  Evidence registry placeholder generation must not use a default hardcoded legacy evidence list unless a caller explicitly opts into legacy fallback behavior.
  The preferred sources of placeholder kinds are compiled obligations and explicit knownKinds options.
  Legacy fallback must be visible at the call site.

- Evidence Error to Proof Gap:
  EvidencePointer.error must be treated as a first class signal.
  Missing, unreadable, oversized, denied, invalid, and read_error states must be mapped into clear proof gap reasons where relevant.
  A blank string returned from content loading must not erase the underlying error cause.

- Trace Strict Mode:
  run-trace.jsonl must remain machine safe by default.
  Trace metadata should prioritize ids, statuses, sizes, kinds, authorities, and linkage fields.
  Human text fields such as reason, summary, and message must be either removed from metadata or aggressively reduced to safe bounded diagnostic labels.
  Full evidence payloads, model generated explanations, host answers, reports, and command output must never appear in trace logs.

- v0.14 Documentation Alignment:
  GOAL.md may be updated by this milestone.
  README or docs may be updated only if needed to describe the frozen v0.14 contract.
  Documentation must describe the v0.14 architecture as evidence pointer first, lazy content only, adapter owned IO, and domain neutral core.

3. Development Constraints

- No New Domain Work:
  Do not add new domain packs.
  Do not add new semantic obligations unless required to test the hardening behavior.
  Do not expand product scope beyond closing v0.14 gaps.

- No Broad Rewrite:
  Prefer small typed edits.
  Preserve existing behavior unless the current behavior violates the v0.14 contract.
  Keep changes easy to inspect.

- Pure Core:
  Core modules must not import filesystem APIs.
  Core modules must not import adapter modules.
  Core modules must not depend on fixed domain evidence keys except where an existing software norm closure rule explicitly requires them.

- Adapter Owned IO:
  Directory scanning, stat calls, file reading, and containment checks belong to adapter or IO boundary code.
  Core receives pointers and reader capability, not direct filesystem access.

- Error Preservation:
  If content loading fails, the error must stay attached to the evidence pointer or be returned through a typed result.
  The next layer must be able to explain whether proof is missing because the file is absent, unreadable, oversized, denied, or invalid.

- Safe Trace:
  The trace logger must be safe even if callers accidentally pass a large or sensitive metadata object.
  Unknown metadata keys must be dropped.
  Large strings must not survive into run-trace.jsonl.

4. Execution Methodology

- Step 1:
  Audit all RunInputs construction sites.
  Add explicit RunInputs annotations where useful.
  Remove any extra runtime properties from RunInputs objects.

- Step 2:
  Move manifest text, run metadata text, repair plan text, and validation-only text into adapter local variables or explicit options.
  Do not attach them to RunInputs.

- Step 3:
  Replace prefix based path containment checks with robust relative path containment.
  Add tests for sibling directory escape, upward traversal, absolute escape, and normal allowed reads.

- Step 4:
  Change evidence registry legacy fallback into an explicit option.
  Ensure normal registry construction prefers compiledObligations.requiredEvidence and knownKinds.
  Add tests proving the registry does not invent domain specific placeholders unless the caller opts in.

- Step 5:
  Add a small evidence error helper if needed.
  Use it in final answer, verification, package script, and mutation related closure checks where content read failure changes the proof gap explanation.

- Step 6:
  Tighten EventLogger safe metadata filtering.
  Prefer machine fields over prose fields.
  Ensure reason, summary, and message cannot carry long user text or evidence snippets into trace metadata.

- Step 7:
  Add or strengthen tests:
  RunInputs rejects or avoids extra old fields at construction sites.
  Adapter local text does not leak into RunInputs.
  Path containment rejects escape attempts.
  Registry fallback is explicit.
  Oversized evidence becomes a specific proof gap.
  Unreadable evidence becomes a specific proof gap.
  Blank final answer remains missing.
  Trace logs drop unknown large text fields.

- Step 8:
  Run npm run typecheck.
  Run npm test.
  Inspect trace output behavior through tests or a generated fixture.

5. End and Exit Criteria

- Type Strictness:
  npm run typecheck must pass with zero errors.

- Test Integrity:
  npm test must pass completely.
  The expected passing count must include all new hardening tests.

- RunInputs Purity:
  No core-bound RunInputs object may contain hidden old flat fields or full text evidence fields.

- Filesystem Boundary:
  Evidence content readers must safely reject path escape attempts.
  The pure core must remain free of filesystem imports.

- Registry Neutrality:
  Placeholder evidence kinds must come from compiled obligations or explicit caller options.
  Legacy fallback must be opt in.

- Precise Proof Gaps:
  Evidence read errors must become useful proof gap reasons rather than generic missing text.

- Trace Safety:
  run-trace.jsonl must remain free of full evidence payloads, host final answers, reports, large command outputs, and arbitrary large strings.

- Commit Permission:
  After typecheck passes, tests pass, and trace safety is verified, a commit is authorized.
  Use a concise commit message for v0.14.3 contract hardening.

6. Structural Clarity Rules

- The core contract is now frozen for the v0.14 line.
  Future domains must not add fields to RunInputs.

- The evidence map is the only normal evidence input surface.
  Content is transient and loaded only for a specific check.

- The registry records evidence pointer state.
  Verifiers and closure rules perform content interpretation.

- Adapters translate messy external state into clean evidence pointers.
  They do not decide terminal truth.

- Trace is for safe machine diagnosis.
  It is not a place to store evidence content or human narrative.

7. Risk Mitigation

- Prevent Hidden Regression:
  Explicit RunInputs construction prevents old fields from quietly returning.

- Prevent Path Escape:
  Relative path containment protects filesystem backed readers from unsafe pointer paths.

- Prevent Domain Drift:
  Explicit registry fallback prevents core from becoming a hidden domain key catalog.

- Prevent Weak Proof Gaps:
  Propagating evidence errors makes not proven outcomes explainable and repairable.

- Prevent Trace Leakage:
  Strict metadata filtering keeps traces small, safe, and stable.

8. Non Goals

- No new domain pack.
- No new adapter family.
- No user interface work.
- No automatic repair execution.
- No large refactor outside the v0.14 hardening boundary.
