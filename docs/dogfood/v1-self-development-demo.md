# v1 Self-development Dogfood Demo

This demo describes one realistic NormProof self-development task: tighten README wording and update a documentation lock test for the self-development workflow.

The demo is documentation only. It is not an automatic agent runner and does not change product behavior.

## Scenario

Task: clarify that admission is not proof in the README and keep the matching doc-lock test aligned.

Allowed mutation paths:

- `README.md`
- `test/docs/v1-release-surface.test.ts`

Required evidence returns:

- `typecheck_command`
- `focused_doc_test_command`

Required verification claims:

- `typecheck_passed`
- `focused_doc_test_passed`

## Step Purposes

`prepare_agent_work` creates runtime admission metadata, an agent work packet, and a deterministic prompt projection. The output purpose is to give an external agent a bounded task packet, not to prove completion.

The agent prompt purpose is to project the packet into readable instructions. Prompt text is not proof evidence.

The structured agent result shape records changed paths, evidence returns, verification claims, blocked reasons, and repair requests. Agent claims are not proof by themselves.

Post-work observation metadata records what was observed after work. It is used to reconcile the structured result, but observation metadata is still not proof evidence.

Admission purpose is to allow reconciled selected evidence pointers to be projected into controlled proof preview input. Admission does not make evidence proof.

Controlled proof preview purpose is to compare baseline and projected proof inputs through the existing proof runtime path when explicit proof runtime helpers or explicit safe local preview input are supplied by a caller. Preview output is metadata and does not replace proof artifacts.

## What Is Proven

Only `verdict.json` and `ledger.json` are proof truth surfaces.

A completion claim is proven only when the existing proof runtime evaluates explicit evidence and derives a proven verdict. Command output, admission metadata, and controlled preview metadata do not finalize completion.

## What Remains Outside v1

- Automatic agent execution.
- Shell command execution by the self-development command.
- Command output validation as proof.
- Real diff validation.
- Continuous Integration invocation.
- Proof artifact writing from the self-development command.
- Ledger patching.
- Obligation closure by command logic.

v1.0-rc2 hardens the product-facing path with explicit safe local proof preview input for `reevaluate_proof`. It does not add proof logic, command modes, package scripts, or dependencies, and it does not make preview output a proof truth surface.

## v1.0-internal Run Gate

`docs/dogfood/runs/2026-07-08-v1-internal-first-run.md` records the first v1.0-internal dogfood run gate for single-maintainer internal use. The run record keeps admission and local preview output as metadata and keeps final proof review separate from the self-development command.
