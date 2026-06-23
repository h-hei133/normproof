Project Milestone: v0.19 - Stable Sidecar Contract and Context Cost Telemetry

1. Purpose

v0.19 turns the current internal check-run flow into a stable sidecar contract that an external host can call.

This version must also start measuring context cost so future token reduction work has a real baseline.

Do not build a full context bundle system yet.

Do not add new domains.

2. Required Outcomes

This milestone is complete only when all of the following are true:

- a stable sidecar input contract exists
- a stable sidecar output contract exists
- an external host can call NormProof without knowing pi-shadow internals
- sidecar output includes verdict, ledger, enforcement, open obligation summary, artifact paths, and validation metadata
- sidecar output includes context cost telemetry
- context cost telemetry is derived from artifact sizes, evidence pointer sizes, obligation counts, proof gap counts, and projected minimal context size
- context cost telemetry does not read raw evidence content
- pi-shadow check-run behavior remains compatible
- mock host fixture proves host claim cannot decide terminal verdict
- report remains a human projection only
- all required checks pass

3. Sidecar Contract

Create a public sidecar contract for check-run.

The contract must be host-neutral.

It must not depend on pi-shadow internals.

It must define:

- input shape
- output shape
- artifact paths
- validation status
- error behavior
- compatibility rules

Use contracts or runtime modules where appropriate.

Do not put implementation-layer types into the public contract.

4. Public Runtime Entry

Expose a narrow public runtime entry for sidecar check-run.

It may wrap the current runtime flow.

It must not duplicate proof semantics.

It must not let host status decide completion.

It must not require raw evidence content in the input.

5. Context Cost Telemetry

Add context cost telemetry to sidecar output and ledger or summary where appropriate.

Track at least:

- task text bytes
- evidence pointer count
- total evidence pointer bytes
- present evidence count
- missing evidence count
- open obligation count
- failed obligation count
- proof gap count
- report bytes
- ledger bytes
- full context estimated bytes
- minimal context estimated bytes
- omitted estimated bytes

Telemetry must be approximate but deterministic.

Telemetry must not read raw evidence content.

Telemetry must not change verdict.

6. Mock Host Fixture

Add a mock host fixture or test.

It must prove:

- host can submit a task and evidence through the sidecar contract
- host can claim completion
- host claim alone cannot make verdict proven
- missing proof still becomes not_proven
- deterministic evidence can close required obligations when valid

7. Tests Required

Add or update tests proving:

- sidecar input validates
- sidecar output validates
- artifact paths are stable
- context cost telemetry is present
- telemetry does not read raw evidence content
- telemetry does not change terminal verdict
- mock host cannot mutate verdict
- old pi-shadow check-run tests still pass
- existing fixtures still pass

8. Scope Limits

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

Do not add files or content containing the user specified banned terms.

9. Verification

Before claiming completion, run:

- npm run typecheck
- npm test
- git diff --check

All three must pass.

If any command fails, the milestone is not complete.

10. Commit Permission

If and only if all required outcomes are implemented and all required checks pass, commit the work.

Use a concise commit message for v0.19 sidecar contract and context cost telemetry.
