# GOAL: v0.8 Evidence Binding and Verdict Aggregation

## Stage goal

Upgrade NormProof from profile-compiled obligations into evidence-bound proof evaluation.

The current v0.7.1 system compiles obligations from software-completion-v0 and strictly matches manifest verification commands. This stage must add a general evidence registry, evidence binding records, proof gap taxonomy, and verdict aggregation layer.

## Scope

Do only v0.8.

Do not add host adapters.
Do not add new domain norm packs.
Do not add automatic repair.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not push.
.serena files may be committed if changed.

## Required architecture

Add or update core modules as appropriate:

src/core/evidence-registry.ts
src/core/evidence-binding.ts
src/core/proof-gaps.ts
src/core/verdict-aggregator.ts

Use nearby existing file names if the current layout suggests a better fit.

The adapter may collect evidence, but proof semantics must stay in core.

## Evidence registry

Create a typed evidence registry that records available evidence items with:

id
kind
path
authority
present
parsed value or summary when safe
createdBy
notes if needed

The registry must include current evidence kinds:

task manifest
host final answer
git status before
git status after
git diff before
git diff after
changed files
verification command
verification output
verification exit code
package scripts
run metadata

Preserve current evidence file layout.

## Evidence binding

Each compiled obligation must have binding records showing:

obligation id
required evidence kind
bound evidence id if available
binding status
authority
proof gap if missing, mismatched, failed, or untrusted
short reason

Binding statuses should include at least:

bound
missing
mismatched
failed
untrusted
not_required

Do not let final answer, report text, artifact existence, or model opinion alone close a blocking obligation.

## Proof gaps

Create a stable proof gap taxonomy. Include at least:

missing_evidence
missing_verification_command
missing_verification_output
missing_verification_exit_code
captured_command_mismatch
declared_command_not_executed
verification_failed
untrusted_evidence
mutation_not_accounted
unexpected_mutation
insufficient_final_answer_claim

Reuse existing names when equivalent.

## Verdict aggregation

Move final verdict derivation into a dedicated aggregator.

The aggregator must derive verdict from obligation states and proof gaps, preserving current compatible statuses:

proven
partial
not_proven
failed

Rules:

any failed blocking obligation yields failed
no failed blocking obligation but missing blocking proof yields partial or current compatible not_proven behavior
all blocking obligations satisfied yields proven
legacy no-manifest behavior remains compatible

ledger.json must include a verdict derivation summary.

## Multi-command verification subgoal

If task.json declares multiple verification commands, every declared command must have its own binding result.

All declared commands must be executed and pass to close the manifest verification obligation.

Support the current single-command evidence files for compatibility.

Add a structured multi-command evidence format if needed, such as evidence/verification-runs.json.

Do not break existing single-command runs.

## Ledger and report

ledger.json must include:

evidence registry
evidence bindings
proof gaps
verdict derivation summary
norm profile metadata
compiled obligations

report.md must include concise sections for:

Evidence Registry Summary
Evidence Binding Summary
Proof Gaps
Verdict Derivation

The report must remain an output projection, not an input to proof.

## Tests and fixtures

Add tests or fixtures for:

evidence registry creation
successful binding
missing evidence binding
untrusted evidence cannot close blocking obligation
verdict aggregation proven
verdict aggregation failed
verdict aggregation partial or compatible not proven
multi-command all pass
multi-command one missing
multi-command one failed
single-command compatibility

Keep all existing v0.1 through v0.7.1 tests passing.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run one manual manifest workflow with multiple declared commands that all pass and one where one declared command is missing or fails.

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.8 is done only if:

evidence registry exists
evidence bindings exist
proof gap taxonomy exists
verdict aggregator exists
ledger records evidence registry, bindings, gaps, and derivation summary
report shows evidence binding and derivation summaries
multi-command verification is supported without breaking single-command compatibility
no-manifest behavior remains compatible
typecheck passes
tests pass
git diff --check passes
