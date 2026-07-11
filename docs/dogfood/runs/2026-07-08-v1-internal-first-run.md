# v1.0-internal First Dogfood Run

This is the first v1.0-internal dogfood run gate.

## Task

Close the internal v1 release surface with a release marker, an internal runbook, a first-run record, a README quickstart note, a doc-lock test, and a symlink escape safety test for local proof preview.

## Allowed Mutation Paths

- `README.md`
- `STRUCTURE.md`
- `docs/releases/v1.md`
- `docs/releases/v1-internal.md`
- `docs/compatibility/project-development/internal-self-development-v1.md`
- `docs/dogfood/v1-self-development-demo.md`
- `docs/dogfood/runs/2026-07-08-v1-internal-first-run.md`
- `docs/architecture/current-implementation-system-map.md`
- `docs/architecture/project-development-feedback-capability-map.md`
- `docs/compatibility/project-development/project-development-feedback-module-map.md`
- `docs/archive/implementation-history/superpowers/plans/2026-07-08-v1-internal-release-closure.md`
- `test/docs/v1-internal-release.test.ts`
- `test/adapters/project-development-feedback-self-development-local-proof-preview.test.ts`

## Evidence Returns

- `typecheck_command`
- `local_preview_adapter_test_command`
- `v1_internal_doc_test_command`
- `workflow_dogfood_test_command`
- `architecture_doc_lock_test_command`
- `full_test_command`
- `benchmark_run_command`
- `cross_domain_benchmark_command`
- `local_preview_smoke_command`

## Verification Claims

- `typecheck_passed`
- `local_preview_adapter_test_passed`
- `v1_internal_doc_test_passed`
- `workflow_dogfood_test_passed`
- `architecture_doc_lock_test_passed`
- `full_test_passed`
- `benchmark_run_passed`
- `cross_domain_benchmark_passed`
- `local_preview_smoke_returned_integrated`

## Prepare Output Location

`.normproof/self-dev/2026-07-08-v1-internal-first-run/01-prepared.json`

## Agent Prompt Summary

The projected prompt asked for a release-closure change only: add internal release documentation, add the first-run record, protect the local preview symlink escape boundary, add a short README internal quickstart, keep v1.0-rc2 behavior descriptions intact, and avoid runtime, proof, command, script, dependency, artifact-writing, ledger-patching, and obligation-closure changes.

## Agent Result Summary

The structured result reported documentation additions, one doc-lock test addition, and one local preview safety test addition. It reported no runtime, proof, command, contract-shape, package script, dependency, benchmark logic, or proof artifact changes.

## Post-work Observation Summary

Post-work observation was explicit and manual. The observed changed paths matched the allowed mutation paths. The local preview helper remained read-only and reused the existing proof evaluation and ledger builder. `package.json` remained unchanged.

## Admission Result

Admission result: selected evidence pointers were suitable for controlled preview input only. Admission did not make evidence proof and did not bind evidence into `RunInputs`.

## Local Proof Preview Result

Local proof preview result: the rc2 local preview smoke path returned command status `reevaluated` and controlled preview status `integrated` when run with `examples/self-development-v1/06-reevaluate-proof-local-preview.input.json`.

## Final Decision

Final decision: v1.0-internal is acceptable for single-maintainer internal self-development use after the required verification commands pass and the working tree is clean.

## Remaining Manual Checks

- Review the committed diff before future feature work.
- Keep final sidecar proof review separate from command and preview metadata.
- Continue treating `verdict.json` and `ledger.json` as the proof truth surfaces.
