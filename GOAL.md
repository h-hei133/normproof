Project Milestone: v0.18.2 - Final Runtime Debt Fix

1. Purpose

v0.18.1 completed most of the debt burn down work, but a few required fixes remain.

v0.18.2 must finish the remaining cleanup without adding new capability.

This milestone is mandatory.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- pi-shadow check-run no longer uses Promise.withResolvers
- timeout waiting uses a simple compatible Promise wrapper
- runtime no longer reads verification command text only for trace metadata
- runtime trace never contains raw command text
- runtime trace never contains raw final answer text
- runtime trace never contains raw git diff text
- architecture boundary tests enforce that src/contracts does not import src/core
- architecture boundary tests enforce that src/contracts does not import src/policy
- tests prove Promise.withResolvers does not appear in pi-shadow check-run
- tests prove trace omits raw verification command text
- all existing behavior remains compatible
- all required checks pass

3. Adapter Compatibility Fix

Update src/adapters/pi-shadow/check-run.ts.

Remove Promise.withResolvers completely.

Use a compatible sleep helper such as a normal Promise with setTimeout.

Do not change polling behavior except for compatibility.

Add a test that fails if Promise.withResolvers appears in the pi-shadow check-run source file.

4. Trace Safety Fix

Update src/runtime/check-run.ts.

Do not read verification command text or verification exit code only for trace metadata.

Trace may contain small safe metadata only, such as ids, counts, statuses, mode, and boolean flags.

Trace must not contain raw evidence content.

Add or update tests proving trace does not contain:

- raw verification command text
- raw final answer text
- raw git diff text

Keep completion event in trace.

5. Architecture Boundary Fix

Update architecture boundary tests.

For every file in src/contracts, forbid imports from:

- src/core
- src/policy
- src/runtime
- src/adapters

Keep existing checks.

Add negative samples proving the scanner catches core and policy imports.

6. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add broad domain rule systems.

Do not add files or content containing the user specified banned terms.

7. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

8. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.18.2 final runtime debt fix.
