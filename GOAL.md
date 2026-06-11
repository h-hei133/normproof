# GOAL: v0.7 Norm Engine + Software Completion Norm v0

## Stage goal

Upgrade NormProof from a ledger-backed completion proof harness into a norm-driven completion proof harness.

The current v0.6 system already writes verdict.json, ledger.json, report.md, task.json, run-metadata.json, and evidence files. The missing v0.7 capability is that obligations are still mainly created by core logic. This stage must introduce a versioned norm profile and a compiler that turns the task manifest plus profile into active proof obligations.

## Required outcome

After this change, check-run must follow this conceptual flow:

task.json
to norm profile selection
to norm engine compile
to compiled obligations
to existing evidence checks
to verdict.json
to ledger.json
to report.md

The new profile must be software-completion-v0.

## Scope

Do only v0.7.

Do not add host adapters.
Do not add data-analysis or paper-writing norm packs.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not add automatic repair.
Do not add long-term memory, vector storage, or prompt-heavy norm loading.
Do not break v0.1 to v0.6 behavior.

## Required files

Add or update these files as appropriate for the existing project layout:

norm-packs/software-completion-v0/profile.json
src/core/norm-profile.ts
src/core/norm-engine.ts
src/core/compiled-obligations.ts
schemas/norm-profile.schema.json if schema files already exist or are easy to add
tests or fixtures for v0.7

Do not rename existing stable files unless necessary.

## Software Completion Norm v0

The profile must include obligation templates for the current software completion proof line. Include at least these active templates:

final_answer_exists
mutation_policy_respected
changed_files_accounted
verification_command_captured
verification_passed_if_required
final_answer_mentions_verification_if_required
no_new_file_mutation_when_mutation_forbidden
controlled_mutation_evidence_present_when_mutation_allowed
package_scripts_evidence_available_when_reading_package_scripts
manifest_verification_executed_when_manifest_declares_commands

The first version may keep the rule set small and only activate templates that the current task manifest can support.

## RequiredWhen support

Implement only these built-in requiredWhen conditions:

always
task.allowsMutation == true
task.allowsMutation == false
task.verification.commands.length > 0
task.mode == read_only
task.mode == controlled_mutation
task.goal includes package.json scripts

Do not build a general expression language.

## Compiled obligation shape

Each compiled obligation should include:

id
templateId
source
type
severity
status
requiredWhen
requiredEvidence
evidenceRefs
proofGap if present
profile id and profile version metadata either on each obligation or in the compiled obligation document

The source should be norm-profile for profile-generated obligations.

## check-run behavior

Update check-run so it can:

load task.json when present
select normProfile from task.json or default to software-completion-v0
compile obligations with the norm engine
evaluate those obligations using existing evidence checks where possible
write compiled-obligations.json or embed equivalent compiled metadata into ledger.json
write norm profile metadata into ledger.json
show Norm Profile and obligation source summary in report.md

Preserve existing CLI flag precedence:

explicit CLI flags
then task.json
then default behavior

If no task.json exists, legacy behavior must still work.

## Evidence and verdict rules

Do not let host final answer, report text, artifact existence, or model opinion alone close a blocking obligation.

Missing required evidence must produce not_proven or an existing compatible missing state.

Failed verification must remain failed.

report.md must remain a human-readable projection of ledger and verdict, not an input to verdict.

## Tests and fixtures

Add a v0.7 happy path fixture showing profile compiled obligations.

Add a v0.7 missing evidence fixture showing a profile obligation that cannot be closed.

Keep old fixtures and tests passing.

Run and report:

npm run typecheck
npm test
any existing fixture or e2e command already used by this project

## Tools to use

Use serena for semantic code inspection and targeted edits.
Use Spec-Driven Develop to maintain a short implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging discipline, and final code review flow.

## Git behavior

After implementation, run status and diff checks.
Commit the completed v0.7 work with a clear message.
Push at most once. If push fails, do not try again. Report the failure and stop.

## Definition of Done

v0.7 is done only if:

software-completion-v0 profile exists
norm profile loader exists
norm engine compiler exists
compiled obligations include source, profile id, and profile version
check-run uses compiled obligations when task.json is present
ledger.json records norm profile metadata
report.md shows norm profile and obligation summary
v0.7 happy path fixture exists
v0.7 missing evidence fixture exists
v0.1 to v0.6 compatibility is preserved
typecheck and tests pass
