# GOAL: v0.7.1 Manifest Verification Command Matching

## Stage goal

Harden v0.7 by requiring manifest-declared verification commands to match captured verification evidence before related proof obligations can be closed.

The current v0.7 system has a norm profile and compiled obligations. This stage must make verification evidence stricter: a passing verification result is not enough unless the captured command matches a command declared by task.json when the manifest declares verification commands.

## Scope

Do only v0.7.1.

Do not add host adapters.
Do not add new domain norm packs.
Do not add automatic repair.
Do not add a GUI.
Do not add LLM judging as a blocking proof source.
Do not change the existing public workflow unless needed for matching.
Do not push.
.serena files may be committed if they are changed.

## Required behavior

When task.json declares verification commands, check-run must prove all required command obligations using captured verification evidence.

A manifest-declared verification command is proven only if:

the command text is captured
the captured command matches one declared command
the verification output is captured when required by existing behavior
the verification exit code is captured
the exit code is zero

If the captured command is missing, mark the obligation as not proven or the current compatible missing state.

If the captured command differs from the declared command, mark the obligation as not proven or the current compatible missing state.

If the exit code is nonzero, keep the existing failed behavior.

If task.json has no declared verification command, preserve existing v0.1 to v0.7 behavior.

## Matching rules

Implement exact normalized command matching.

Normalization may trim outer whitespace and collapse repeated internal whitespace.

Do not implement fuzzy matching.
Do not implement a shell parser.
Do not allow a different command to satisfy a declared command.
Do not allow final answer text to satisfy command matching.

## Required proof gaps

Add or reuse clear proof gap identifiers for:

declared_command_not_executed
captured_command_mismatch
missing_verification_command
missing_verification_output
missing_verification_exit_code
verification_failed

Use existing names when they already exist and are equivalent.

## Ledger and report

ledger.json must show:

declared verification command
captured verification command
whether command matching passed
proof gap when matching fails

report.md must include a short verification command matching section when task.json declares verification commands.

The report must remain a projection of verdict and ledger, not an input to proof.

## Tests and fixtures

Add tests or fixtures for:

declared command matches captured command and exit code zero
declared command differs from captured command
declared command exists but captured command is missing
declared command matches but exit code is nonzero
no declared command keeps prior compatible behavior

Keep all existing v0.1 to v0.7 tests passing.

## Tools to use

Use serena for semantic code inspection and focused edits.
Use Spec-Driven Develop for the implementation plan and acceptance checklist.
Use Superpowers for TDD, debugging, and final review discipline.

## Validation

Run:

npm run typecheck
npm test
git diff --check

Also run one manual manifest workflow where the declared command matches and one where it does not.

## Git behavior

Commit locally when complete with a clear message.

Do not push.

## Definition of Done

v0.7.1 is done only if:

declared verification commands cannot be closed by different captured commands
matching result appears in ledger.json
matching result appears in report.md when relevant
missing and mismatched commands produce proof gaps
failed exit code remains failed
no-manifest behavior remains compatible
typecheck passes
tests pass
git diff --check passes
