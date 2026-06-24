Project Milestone: v0.23 - File-based Software Benchmark and Repair Usefulness Baseline

1. Purpose

v0.23 must turn the software benchmark into a file-based task pack that exercises the public sidecar command.

CLI means Command Line Interface.

JSON means JavaScript Object Notation.

This milestone must also fix the remaining proof gap identity issue from v0.22.1.

Do not add a new domain.

Do not build an agent loop.

Do not change proof semantics.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- benchmark cases are stored as file-based case directories
- each case has sidecar input JSON
- each case has evidence files or explicit missing evidence pointers
- each case has expected result JSON
- benchmark runner uses the public sidecar file command path or an equivalent public file contract path
- benchmark does not depend on adapter internals
- benchmark still has at least six software cases
- benchmark verdict counts remain stable unless a documented proof bug is fixed
- repair usefulness baseline is recorded
- sidecar artifacts are generated for each case during benchmark execution
- summary JSON records proof quality, context cost, artifact cost, and repair usefulness fields
- report markdown is generated from summary JSON
- compiled proof gap evidence identity is projected into ledger-level proof gaps
- context bundle next action uses ledger-level evidence identity when available
- denied or unreadable evidence remains not_proven or failed according to existing rules
- all required checks pass

3. File-based Benchmark Case Layout

Create a clean benchmark case layout.

Use names that describe the scenario.

Each case directory must contain:

- sidecar-input.json
- expected.json
- evidence files when evidence is present

Do not store raw generated outputs as hand-authored expected proof.

Generated outputs must be written to a benchmark output directory during the run.

The benchmark runner must be able to run all cases from files.

4. Required Case Coverage

Keep or recreate at least these six cases:

- read-only sufficient evidence
- read-only missing proof
- controlled mutation valid verification
- controlled mutation failed verification
- host claim only final answer
- artifact generation missing evidence

Each case must define expected:

- verdict status
- proof gap count or proof gap kind expectations
- terminal blocking gap count
- diagnostic gap count
- host claim acceptedAsProof false
- next action kind
- required evidence names when proof is missing

5. Repair Usefulness Baseline

Add repair usefulness metrics.

At minimum record:

- next action kind
- requested evidence count
- requested evidence names
- whether requested evidence is specific
- whether terminal blocking gaps are named
- whether host final answer is excluded from requested proof
- whether denied or unreadable evidence identity is preserved
- manual correction needed flag from expected.json

Do not auto execute repair.

Do not modify workspaces as repair.

Do not mark repair as successful without new evidence.

6. Proof Gap Evidence Identity Fix

Fix the remaining proof gap identity issue.

When a compiled proof gap has requiredEvidenceId or requiredEvidenceIds, the ledger-level proof gap must preserve that identity.

Use existing ledger-level fields where possible.

Rules:

- requiredEvidenceId should become a ledger-level evidence identity field
- requiredEvidenceIds should become ledger-level evidence identity data without raw content
- proof gap kind and reason must remain intact
- verdict derivation must not rely on report text
- context bundle proof gap cards must show the needed evidence identity when available
- next action requested evidence must use this identity when available

Add tests proving the identity survives:

- compiled obligation proof gap
- ledger proof gap
- context bundle proof gap card
- sidecar-result metadata path
- benchmark summary

7. Public Sidecar Path

The benchmark must exercise the public file sidecar contract.

It must write:

- verdict.json
- ledger.json
- enforcement.json
- open-obligations-summary.json
- report.md
- context-bundle.json
- evidence/run-trace.jsonl
- sidecar-result.json

Process success must not be treated as proof success.

not_proven must remain a valid command result.

8. Summary and Report

Update benchmark summary JSON.

It must include:

- total case count
- proven count
- not_proven count
- failed count
- false complete caught count
- missing proof surfaced count
- failed verification surfaced count
- repair usefulness metrics
- full context estimated bytes
- minimal context estimated bytes
- omitted estimated bytes
- context bundle artifact bytes
- full-cards bundle bytes
- blocking-only bundle bytes
- terminal blocking gap count
- diagnostic gap count

Update benchmark report markdown from summary JSON only.

Do not hand-edit report values independently.

9. Tests Required

Add or update tests proving:

- file-based cases load correctly
- each case runs through the public sidecar file contract path
- all required artifacts are written per case
- expected verdicts match
- repair usefulness fields are present
- requested evidence is specific for missing proof
- host final answer is not requested as proof
- denied evidence identity survives to ledger and context bundle
- unreadable evidence identity survives to ledger and context bundle
- sidecar-result.json remains metadata-only
- context-bundle.json remains artifact-only and not proof source
- existing sidecar CLI tests still pass
- existing benchmark metrics remain stable except documented byte changes

10. Scope Limits

Do not add new domains.

Do not add new host integrations.

Do not add automatic repair execution.

Do not add service mode, database, user interface, daemon, or server behavior.

Do not build an agent loop.

Do not change RunInputs.

Do not change terminal verdict semantics.

Do not weaken not_proven behavior.

Do not weaken authority checks.

Do not weaken evidence pointer rules.

Do not reintroduce registry value fields.

Do not add files or content containing the user specified banned terms.

11. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- npm run benchmark:run
- git diff --check
- git diff --cached --check

All commands must pass.

If any command fails, the milestone is not complete.

12. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.23 file-based benchmark and repair usefulness baseline.
