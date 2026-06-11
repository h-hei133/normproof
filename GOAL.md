# GOAL v0.6: Proof Obligation Ledger

## Mission

Implement NormProof v0.6: Proof Obligation Ledger.

NormProof is a detachable norm-proof completion harness. It does not execute host tasks itself. It decides whether a host completion claim is backed by required proof obligations and evidence.

This milestone must move NormProof from one-shot verdict construction toward a durable obligation ledger.

Do not implement path constraint enforcement, host integration, advisory mode, blocking mode, token context work, UI, database, or external service support in this milestone.

## Core idea

The current verdict contains obligations, evidence, and summary. v0.6 should introduce a ledger that records the state of proof obligations over time.

The ledger is not just a list of evidence files. It is the normative state of the run.

The ledger should answer:

- which obligations exist
- which obligations are open, satisfied, failed, not_proven, or waived
- which evidence is bound to each obligation
- what authority level was required
- what authority level was provided
- why an obligation is still open or failed
- what kind of proof gap exists
- how the final verdict was derived from the ledger

## Required concepts

Add support for these concepts:

- ProofObligationLedger
- LedgerObligation
- LedgerEvidenceBinding
- ProofGap
- LedgerStatus
- ledger summary

Suggested obligation states:

- open
- satisfied
- failed
- not_proven
- waived

Suggested proof gap kinds:

- missing_evidence
- weak_evidence
- stale_evidence
- irrelevant_evidence
- contradictory_evidence
- untrusted_source
- verification_failed
- artifact_unbound
- human_authority_required

Keep names simple and typed.

## Required output

For each checked run, produce:

- verdict.json
- report.md
- ledger.json

ledger.json must be machine-readable and include:

- version
- run id
- generated timestamp
- obligations
- evidence bindings
- proof gaps
- verdict derivation summary

verdict.json remains the compatibility output and source consumed by old callers.

ledger.json is the proof state record.

report.md should include a readable ledger section.

## Required implementation

### 1. Ledger model

Add a core ledger module.

Suggested file:

src/core/proof-ledger.ts

It should convert existing verdict obligations and evidence into ledger entries without weakening existing semantics.

It may also expose helper functions to derive verdict status from ledger state.

Do not duplicate proof rules in adapters.

### 2. Truth kernel integration

Update the truth kernel so the ledger can be produced from the same proof process.

Existing v0.1 to v0.5 behavior must remain compatible.

If necessary, keep verdict generation stable and build ledger as a derived artifact.

### 3. Adapter integration

Update check-run so every run writes ledger.json next to verdict.json.

If task.json exists, include manifest-related information in ledger metadata where appropriate.

Do not require task.json for legacy runs.

### 4. Report integration

Update report generation to include:

- ledger status summary
- open obligations
- failed obligations
- proof gaps
- evidence bindings

Keep report.md human-readable and derived from machine-readable outputs.

### 5. Tests

Add tests for:

- ledger creation from a proven no-mutation run
- ledger creation from a controlled mutation run
- missing evidence produces a proof gap
- verification failure produces verification_failed
- verdict status remains compatible with existing behavior
- check-run writes ledger.json
- report.md includes ledger summary
- v0.1 to v0.5 regression behavior remains passing

### 6. Tool use

Use the user available development aids where useful:

- serena for code navigation and symbol inspection
- Spec-Driven Develop for keeping implementation aligned with this GOAL
- Superpowers for disciplined implementation and review workflow

These tools are development aids only. Do not add them as runtime dependencies. Do not write project code that depends on them.

## Forbidden changes

Do not move this project into a host repository.

Do not import host internals.

Do not implement host adapter integration.

Do not implement advisory mode.

Do not implement blocking mode.

Do not implement path constraint enforcement.

Do not add UI, database, web server, or external service dependencies.

Do not delete existing regression tests.

Do not weaken obligations to force a proven verdict.

Do not treat final answer evidence as deterministic proof.

Do not make report.md the machine-readable source of truth.

Do not add filenames or project content containing banned wording from the active user instruction.

## Required commands

Run:

- npm run typecheck
- npm test
- git diff --check

Also run one manual check using an existing or newly created run and confirm:

- verdict.json exists
- ledger.json exists
- report.md exists
- ledger includes obligations, evidence bindings, and derivation summary

## Push policy

You may push after successful completion.

Only one push attempt is allowed.

If push fails, do not retry. Report the failure and stop.

## Completion criteria

The task is complete only if:

- typecheck passes
- tests pass
- git diff --check passes
- ledger.json is generated by check-run
- report.md includes ledger information
- existing verdict behavior remains compatible
- no forbidden scope was implemented
- at most one push attempt was made if pushing

## Stop conditions

Stop and report Partial or Blocked if:

- tests cannot pass
- typecheck cannot pass
- requirements conflict with AGENTS.md
- implementation would require forbidden scope
- push fails

Do not silently weaken proof semantics.

## Final response format

Return:

Status: Done, Partial, or Blocked

Modified files:
- list files

Commands run:
- command and result

Implemented:
- concise summary

Compatibility:
- state whether v0.1 to v0.5 behavior is preserved

Manual scenarios:
- list scenarios run

Push:
- not attempted, succeeded, or failed once

Remaining risks:
- list risks

Next recommended GOAL:
- one short recommendation
