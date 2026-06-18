# NormProof Report

Run ID: failed-multi-command
Verdict: failed
Summary: 2 blocking obligation(s) are open or failed; 2 blocking proof gap(s) remain.

## Task Manifest
Task ID: failed-multi-command
Mode: software-dev
Goal: Fix a bug and run all verification commands.
Workspace: .
Allows mutation: yes
Verification required: yes
Verification commands: /bin/sh -c printf 'typecheck passed\n'; /bin/sh -c printf 'tests failed\n'; exit 1
Allowed paths: none declared
Forbidden paths: none declared


## Enforcement
Mode: shadow
Source verdict: failed
Would block: yes
Did block: no
Reason: Shadow mode records that the proof verdict would block in blocking mode but does not block.
Open blocking obligations: 2
Repair plan available: no

## Open Obligations Summary
Capacity status: **warning**
Total open blocking: 2
Estimated token budget: **high** (Requires full context analysis.)

### Open Blocking Obligations
- **verification_passed** (failed): Required verification passed (Gaps: verification_failed; Needed: verification_exit_code, verification_output)
- **manifest_verification_executed_when_manifest_declares_commands** (failed): Manifest-declared verification was executed (Gaps: contradictory_evidence, verification_failed; Needed: verification_command, verification_exit_code)

### Top Proof Gaps
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: contradictory_evidence (Verification command failed with proof gap: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1..)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)

### Next Evidence Needed
- verification_exit_code
- verification_output
- verification_command

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: failed
Open obligations: 0
Failed obligations: 2
Proof gaps: 7
Evidence bindings: 19
Derivation: 2 blocking obligation(s) are open or failed; 7 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 11
Missing evidence: 10
Authorities: A1=1, A0=9, A4=1


## Evidence Binding Summary
Bindings: 19
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- mutation_policy_respected requires git_status: bound (A0, required A0) via git_status
- mutation_policy_respected requires git_diff: bound (A0, required A0) via git_diff
- mutation_policy_respected requires changed_files: bound (A0, required A0) via changed_files
- mutation_policy_respected requires verification_command: bound (A0, required A0) via verification_command
- mutation_policy_respected requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- changed_files_accounted requires changed_files: bound (A0, required A0) via changed_files
- verification_command_captured requires verification_command: bound (A0, required A0) via verification_command
- verification_passed requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- verification_passed requires verification_output: failed (A0, required A0) via verification_output
- final_answer_mentions_verification_if_required requires final_answer: bound (A4, required A4) via host_final_answer
- final_answer_mentions_verification_if_required requires verification_command: bound (A0, required A0) via verification_command
- controlled_mutation_evidence_present_when_mutation_allowed requires changed_files: bound (A0, required A0) via changed_files
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_command: bound (A0, required A0) via verification_command
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command
- manifest_verification_executed_when_manifest_declares_commands requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_run_0 for /bin/sh -c printf 'typecheck passed\n'
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_run_1 for /bin/sh -c printf 'tests failed\n'; exit 1


## Proof Gaps
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: contradictory_evidence (Verification command failed with proof gap: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1..)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)


## Verdict Derivation
Input verdict: failed
Derived verdict: failed
Ledger status: failed
Blocking problems: 2
Blocking proof gaps: 7
Summary: 2 blocking obligation(s) are open or failed; 7 blocking proof gap(s) remain.


## Artifact Contract
- evidence/verification-runs.json: pass (https://normproof.local/schemas/verification-runs.schema.json@0.8)
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- none

### Failed Obligations
- verification_passed: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.
- manifest_verification_executed_when_manifest_declares_commands: Verification command failed with proof gap: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1..

### Proof Gaps
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: contradictory_evidence (Verification command failed with proof gap: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1..)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- mutation_policy_respected requires git_status: bound (A0, required A0) via git_status
- mutation_policy_respected requires git_diff: bound (A0, required A0) via git_diff
- mutation_policy_respected requires changed_files: bound (A0, required A0) via changed_files
- mutation_policy_respected requires verification_command: bound (A0, required A0) via verification_command
- mutation_policy_respected requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- changed_files_accounted requires changed_files: bound (A0, required A0) via changed_files
- verification_command_captured requires verification_command: bound (A0, required A0) via verification_command
- verification_passed requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- verification_passed requires verification_output: failed (A0, required A0) via verification_output
- final_answer_mentions_verification_if_required requires final_answer: bound (A4, required A4) via host_final_answer
- final_answer_mentions_verification_if_required requires verification_command: bound (A0, required A0) via verification_command
- controlled_mutation_evidence_present_when_mutation_allowed requires changed_files: bound (A0, required A0) via changed_files
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_command: bound (A0, required A0) via verification_command
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command
- manifest_verification_executed_when_manifest_declares_commands requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_run_0 for /bin/sh -c printf 'typecheck passed\n'
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_run_1 for /bin/sh -c printf 'tests failed\n'; exit 1

## Norm Profile
Profile: software-completion-v0@0

## Obligation Source Summary
- norm-profile: 8


## Verification Command Matching
Declared commands: /bin/sh -c printf 'typecheck passed\n'; /bin/sh -c printf 'tests failed\n'; exit 1
Captured command: /bin/sh -c printf 'typecheck passed\n'; /bin/sh -c printf 'tests failed\n'; exit 1
Normalized captured command: /bin/sh -c printf 'typecheck passed\n'; /bin/sh -c printf 'tests failed\n'; exit 1
Match: yes
All declared commands passed: no
Matched declared command: none
Proof gap: verification_failed
Command bindings: /bin/sh -c printf 'typecheck passed\n'=bound, /bin/sh -c printf 'tests failed\n'; exit 1=failed



## Obligations
- final_answer_exists: satisfied (A non-empty final answer was captured.)
- mutation_policy_respected: satisfied (Changed files, verification command, and verification exit code were captured.)
- changed_files_accounted: satisfied (changed-files.txt contains at least one changed path.)
- verification_command_captured: satisfied (A non-empty verification command was captured.)
- verification_passed: failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- final_answer_mentions_verification_if_required: satisfied (The final answer mentions the captured command or a verification-related term.)
- controlled_mutation_evidence_present_when_mutation_allowed: satisfied (Changed files, verification command, and verification exit code were captured.)
- manifest_verification_executed_when_manifest_declares_commands: failed (Verification command failed with proof gap: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1..)

## Evidence
- task: A1 task (task.md)
- final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- git_status: A0 git_status (evidence/git-status.txt)
- git_diff: A0 git_diff (evidence/git-diff.patch)
- changed_files: A0 changed_files (evidence/changed-files.txt)
- verification_command: A0 verification_command (evidence/verification-command.txt)
- verification_output: A0 verification_output (evidence/verification-output.txt)
- verification_exit_code: A0 verification_exit_code (evidence/verification-exit-code.txt)
- verification_runs: A0 verification_runs (evidence/verification-runs.json)

## Missing Or Failed Obligations
- verification_passed: failed (Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: failed (Verification command failed with proof gap: Verification command "/bin/sh -c printf 'tests failed\n'; exit 1" failed with exit code 1..)

## Suggested Next Action
Fix the failed obligations, recapture deterministic evidence, and rerun check-run.
