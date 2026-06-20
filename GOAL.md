Project Milestone: v0.15 - Compiled Proof Engine Independence and Closure Boundary

1. Version Purpose

v0.15 exists to make the compiled proof path the main proof path.

The system must move from legacy-assisted proof toward a clean profile-driven proof engine:

Norm Profile
  -> Compiled Obligations
  -> Closure Rules
  -> Evidence Binding
  -> Verdict Aggregation
  -> Ledger, Verdict, Report

This milestone must not expand into new domains, new host integrations, or automatic repair execution.

The main goal is structural clarity.

2. Core Outcome

At the end of this milestone:

- Compiled run evaluation must not call the legacy truth kernel by default.
- Legacy behavior must remain available only through an explicit compatibility option or legacy entry path.
- Norm Engine must compile and coordinate obligations, not own all closure logic.
- Software-specific closure logic must live behind a closure rule boundary.
- Evidence registry must remain metadata-only.
- Evidence binding must not become a hidden software evidence dictionary.
- Evidence errors must map to proof gaps through one shared helper.
- Unknown requiredWhen or closure identifiers must fail clearly instead of disappearing silently.
- Missing proof must remain not_proven.
- Host final answer must not close deterministic blocking obligations.

3. Required Architectural Shape

Keep the following ownership boundaries:

- src/contracts owns shared contracts and boundary validation.
- src/core owns proof state, evidence binding, proof gaps, verdict aggregation, ledgers, and host-neutral proof utilities.
- src/engine owns profile compilation, requiredWhen evaluation, closure rule dispatch, and compiled run coordination.
- src/adapters owns filesystem access, process execution, run directory layout, and evidence readers.
- norm-packs owns obligation declarations and required evidence declarations.
- verifier or closure files own content parsing and semantic checks.

Core must not import adapter modules.

Adapters must not decide terminal truth.

The evidence registry must not parse evidence content.

4. Development Method

Use Serena MCP for symbol inspection, dependency tracing, rename-safe edits, and targeted code navigation.

Use Superpowers Plugin for planning, review discipline, test strategy, and implementation checkpoints.

Prefer small coherent edits.

Do not perform a broad project rewrite.

Do not add new product scope.

Do not add new host integrations.

Do not add new domain packs.

Do not introduce a complex expression language.

Do not introduce network services, databases, UI frameworks, or long running daemons.

During development, file names and file contents must avoid the banned terms specified by the user and must avoid unrelated project names.

5. Phase 0: Repository Hygiene

Remove stray platform metadata files under docs or elsewhere if present.

Add ignore coverage so those files do not return.

Do not delete real architecture documents.

Run tests after cleanup if any tracked files are removed.

6. Phase 1: Guardrail Tests First

Before major movement, add or strengthen tests that prove:

- compiled run evaluation can operate without the legacy truth kernel by default
- legacy compatibility must be explicit
- unknown requiredWhen fails clearly
- unknown closure id fails clearly or produces a clear not_proven contract failure
- final answer cannot close verification or mutation proof obligations
- missing deterministic evidence produces not_proven with a concrete proof gap
- failed verification is distinct from missing verification
- evidence registry construction does not read evidence content
- evidence error mapping is shared and stable
- existing compatibility fixtures remain green

7. Phase 2: RequiredWhen Evaluator

Create a small requiredWhen evaluator in the engine layer.

It should support only the existing simple conditions already used by current profiles.

It must not silently return false for an unknown condition.

Unknown conditions must become a clear compile error or validation error.

Keep this evaluator deterministic and dependency-light.

8. Phase 3: Closure Identifier Support

Extend norm profile types so each obligation template can declare a closure id.

Update the software completion profile to include closure ids for existing obligations.

Do not invent many new obligations.

Do not change the meaning of existing obligations unless required to preserve proof discipline.

Closure ids should be stable, plain, and local to this project.

9. Phase 4: Closure Rule Boundary

Introduce a closure rule boundary.

The compiled engine should dispatch each active obligation to a closure evaluator by closure id.

Move software-specific closure checks out of the large engine switch into closure rule files.

Closure evaluators may inspect required evidence through the evidence map and reader capability.

Closure evaluators must return structured status, evidence ids, reason, and proof gap when applicable.

Unknown closure id must not pass silently.

10. Phase 5: Legacy Independence

Change compiled run evaluation so it does not call the legacy truth kernel by default.

The compiled path should derive obligation states from closure rules and derive terminal verdict through the verdict aggregator.

If legacy behavior is needed, it must be passed through an explicit option or isolated legacy entry path.

Keep old behavior covered by tests.

Do not remove legacy code unless it is unreachable and tests prove compatibility is preserved.

11. Phase 6: Registry Purity

Make evidence registry metadata-only.

Move verification run parsing, package script parsing, and content-specific parsing out of evidence registry.

The registry may normalize ids, record authority, record presence, record byte size, record path, and record pointer error.

It must not load content.

It must not parse verifier output.

It must not decide closure.

12. Phase 7: Shared Evidence Helpers

Add or consolidate helpers for:

- canonical evidence id handling
- alias matching for existing final answer compatibility
- evidence pointer lookup
- evidence error to proof gap mapping

Engine and binding code must use the same evidence error mapping helper.

Avoid duplicate missing, oversized, unreadable, denied, invalid, and read_error mapping logic.

13. Phase 8: Evidence Binding Cleanup

Evidence binding should bind required evidence to registry items using canonical ids and explicit metadata.

Do not keep a growing hardcoded table of software evidence kinds in core binding logic.

Binding should answer:

- which obligation required this evidence
- which registry item was found
- whether authority was sufficient
- whether the evidence was missing, untrusted, failed, or bound
- which proof gap explains the result

Binding must not decide terminal truth by itself.

14. Phase 9: Typed Evidence Read Result

Add a typed content read helper if needed.

New closure code should avoid relying only on empty string results.

A read result should preserve:

- loaded status
- missing status
- unreadable status
- oversized status
- invalid status when applicable
- pointer error
- optional content

The old string helper may remain for compatibility, but new closure logic should prefer the typed helper.

15. Runtime Artifacts

After this milestone, ledger, verdict, and report should continue to show:

- norm profile id and version
- active obligations
- closure rule identity where useful
- evidence bindings
- proof gaps
- verdict derivation
- compatibility mode when legacy behavior is explicitly used

Report must remain a human projection.

Verdict and ledger remain the machine truth.

16. Acceptance Criteria

This milestone is complete only if:

- npm run typecheck passes
- npm test passes
- git diff --check passes
- platform metadata files are removed and ignored
- compiled proof path works without default legacy truth kernel calls
- legacy behavior is still available through explicit compatibility behavior
- unknown requiredWhen is not silent
- unknown closure id is not silent
- evidence registry is metadata-only
- duplicated evidence error mapping is removed
- evidence binding no longer depends on a growing software evidence kind table
- final answer cannot close deterministic blocking proof obligations
- missing proof remains not_proven
- old compatibility behavior remains protected by tests

17. Commit Permission

If all required checks pass, a commit is allowed.

Use a concise commit message for v0.15 compiled proof engine independence and closure boundary.
