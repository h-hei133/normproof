Project Milestone: v0.15.1 - Tighten Closure Contracts and Not-Proven Semantics

1. Purpose

v0.15 created the compiled proof path and closure boundary.

v0.15.1 is a small hardening pass.

The goal is to tighten the new boundary before any new capability work.

This milestone must not add new domains, new host integrations, broad rewrites, or automatic repair execution.

2. Main Outcomes

At the end of this milestone:

- Every norm profile obligation template must declare a closureId.
- Compiled evaluation must not silently fall back to a generic closure when closureId is missing.
- Unknown closureId must produce a clear not_proven result or validation error, never proven.
- Missing active blocking proof must produce terminal not_proven, not partial.
- Partial must be reserved for non-blocking or future continuation cases.
- Generic evidence closure must be explicitly presence-only.
- New closure code should prefer typed evidence read results for key text checks.
- Guardrail tests must prove these semantics.

3. Closure Contract

Make closureId required in:

- norm profile TypeScript types
- norm profile parser
- norm profile schema
- existing norm pack profiles
- tests that build raw profiles

Remove the implicit default closure fallback from compiled evaluation.

If a profile wants generic evidence presence behavior, it must explicitly declare a generic presence closure id.

Unknown closureId behavior must be clear and safe.

Acceptable behavior:

- profile validation rejects unknown closureId, or
- compiled evaluation marks the obligation missing with a proof gap

Unacceptable behavior:

- unknown closureId becomes satisfied
- missing closureId becomes satisfied
- missing closureId silently uses a default closure

4. Generic Presence Closure

Clarify the generic closure.

It should mean only:

Required evidence pointers are present and have enough metadata to be considered captured.

It must not claim deep semantic validation.

Rename or adjust the generic closure id if useful so its name communicates evidence presence only.

Update data-analysis and paper-writing profiles if needed so their closure ids stay explicit.

Reports and ledger reasons should not imply that complex domain semantics were proven by generic presence alone.

5. Terminal Verdict Semantics

Tighten verdict aggregation.

If any active blocking obligation is missing, terminal verdict should be not_proven unless a blocking failed condition makes it failed.

A failed blocking obligation still produces failed.

A fully satisfied blocking set produces proven.

Partial should not be used merely because some obligations are satisfied while another active blocking obligation is missing.

Update fixtures and tests that currently expect partial for missing blocking proof.

6. Typed Evidence Reads

Use typed evidence read results in the most important closure checks:

- final answer exists and non-empty
- verification exit code check
- package scripts JSON check

Do not rely only on empty string behavior for these checks.

Preserve pointer error causes.

Missing, unreadable, oversized, invalid, and read_error states must remain visible in proof gaps when relevant.

7. File Structure Cleanup

Do not perform a broad rewrite.

It is acceptable to split src/engine/closure-rules.ts only if the split is small and improves clarity.

If splitting, keep names local and simple.

No new product scope.

No new service layer.

No new host integration.

8. Guardrail Tests

Add or update tests for:

- closureId is required in profile parsing
- missing closureId cannot compile silently
- unknown closureId cannot become proven
- generic presence closure does not claim complex semantic proof
- missing blocking proof returns not_proven
- failed blocking proof returns failed
- all blocking obligations satisfied returns proven
- final answer alone cannot close verification or mutation obligations
- typed read errors remain visible through proof gaps
- old compatibility behavior remains protected

9. Documentation and Fixtures

Update fixtures only where the verdict semantics intentionally changed from partial to not_proven.

Keep fixture updates focused.

Update README only if public semantics changed and the current text would become misleading.

Do not write short-term process instructions into AGENTS.md.

10. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

If any command fails, the milestone is not done.

11. Commit Permission

If all required checks pass, commit the completed v0.15.1 hardening work.

Use a concise commit message.
