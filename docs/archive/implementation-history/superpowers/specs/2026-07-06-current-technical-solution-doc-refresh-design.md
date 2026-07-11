# Current Technical Solution Documentation Refresh Design

## Goal

Refresh current technical solution documentation after v0.87 without adding a new version, product behavior, proof runtime behavior, adapter behavior, contract semantics, benchmark expectations, sidecar shape, verdict semantics, or ledger semantics.

## Scope

Modify documentation and doc-lock tests only:

- `README.md`
- `STRUCTURE.md`
- `docs/architecture/current-implementation-system-map.md`
- `docs/architecture/project-development-feedback-capability-map.md`
- `docs/architecture/normproof_direction_docs_v049/00_docs_index.md`
- related doc-lock tests under `test/contracts`

Do not update product source, proof runtime source, adapter source, contract source, fixtures as authored expectations, or benchmark logic.

## Required Documentation State

The docs must clearly distinguish these levels: `proof-runtime`, `adapter`, `adapter-level`, `contract-level`, `metadata-only`, `test-harness`, `source-pack`, `proposal-only`, `policy`, `documentation-lock`, and `not-implemented`.

The docs must state that proof truth surfaces are only:

- `verdict.json`
- `ledger.json`

The docs must state that these are not proof evidence: `report.md`, `run-trace.jsonl`, `context-bundle.json`, `norm-review-result.json`, `feedback-to-norm-proposal.json`, `sidecar-result.json`, project-development feedback metadata, selected-read metadata, candidate metadata, feedback metadata, dry-run metadata, and hash metadata.

The docs must keep `RunInputs` frozen to `runId`, `taskText`, `taskAllowsMutation`, and `evidences`.

## v0.77-v0.87 Status

The docs must summarize v0.77 through v0.87 as the current project-development feedback technical solution. v0.83 through v0.87 form a limited real observed-state chain:

- requested path metadata observation
- selected evidence reading
- binding candidate classification
- host-facing feedback loop
- binding dry run

This chain is still not proof-owned evidence binding.

## Not Implemented Locks

The docs and doc-lock tests must keep these gaps explicit:

- proof-owned evidence binding
- ledger writing from project-development feedback
- obligation closure from project-development feedback
- production active runtime loop
- real command execution
- real command output validation
- real diff validation
- real Continuous Integration invocation
- real Continuous Integration log reading
- real Continuous Integration output validation
- feedback metadata as proof evidence
- selected-read hash metadata as proof evidence
- candidate metadata as proof evidence
- dry-run metadata as proof evidence
- metadata verifier completion finalization
- full database-development source pack
- full academic-research source pack
- full reverse-research source pack

## Next Direction Lock

The next direction remains `proof-owned binding approval gate`. It is compact planning metadata only. It is not proof evidence binding, not ledger writing, not obligation closure, not command execution, not real diff validation, not Continuous Integration invocation, and not a production active runtime loop.

## Test Strategy

Update doc-lock tests to assert:

- documentation mentions v0.77 through v0.87
- documentation distinguishes required levels
- proof truth surfaces stay limited to `verdict.json` and `ledger.json`
- `RunInputs` remains frozen
- benchmark totals stay software `6/2/3/1` and cross-domain `23/4/18/1`
- v0.83 through v0.87 are implemented at their documented levels
- proof-owned evidence binding, ledger writing, obligation closure, and production active runtime loop remain not implemented
- next direction remains the proof-owned binding approval gate
- reserved wording remains excluded

## Review Checklist

- Target files only, plus this Superpowers spec and plan.
- No product, runtime, adapter, contract, fixture, or benchmark behavior edits.
- No new dependency.
- No new version reference.
- Full requested verification passes before commit.
