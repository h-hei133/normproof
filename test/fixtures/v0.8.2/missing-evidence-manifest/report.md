# NormProof Report

Run ID: missing-evidence-manifest
Verdict: partial
Summary: 6 blocking obligation(s) are open or failed; 6 blocking proof gap(s) remain.

## Task Manifest
Task ID: missing-evidence-manifest
Mode: software-dev
Goal: Fix a bug and run all verification commands.
Workspace: .
Allows mutation: yes
Verification required: yes
Verification commands: /bin/sh -c printf 'typecheck passed\n'; /bin/sh -c printf 'tests passed\n'
Allowed paths: none declared
Forbidden paths: none declared


## Enforcement
Mode: shadow
Source verdict: partial
Would block: yes
Did block: no
Reason: Shadow mode records that the proof verdict would block in blocking mode but does not block.
Open blocking obligations: 6
Repair plan available: no

## Open Obligations Summary
Capacity status: **exceeded**
Total open blocking: 6
Estimated token budget: **high** (Requires full context analysis.)

### Open Blocking Obligations
- **mutation_policy_respected** (missing): Task mutation policy is respected by deterministic evidence (Gaps: missing_evidence; Needed: changed_files, verification_command, verification_exit_code)
- **verification_command_captured** (missing): Verification command was captured (Gaps: missing_evidence; Needed: verification_command)
- **verification_passed** (missing): Required verification passed (Gaps: missing_evidence, missing_verification_command; Needed: verification_exit_code, verification_output)
- **final_answer_mentions_verification_if_required** (missing): Final answer mentions required verification (Gaps: missing_evidence, untrusted_evidence; Needed: verification_command)
- **controlled_mutation_evidence_present_when_mutation_allowed** (missing): Controlled mutation evidence is present when mutation is allowed (Gaps: missing_evidence; Needed: changed_files, verification_command, verification_exit_code)

### Top Proof Gaps
- mutation_policy_respected: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- mutation_policy_respected: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- mutation_policy_respected: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- verification_command_captured: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- verification_passed: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)

### Next Evidence Needed
- changed_files
- verification_command
- verification_exit_code
- verification_output

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: open
Open obligations: 6
Failed obligations: 0
Proof gaps: 21
Evidence bindings: 19
Derivation: 6 blocking obligation(s) are open or failed; 21 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 5
Missing evidence: 14
Authorities: A1=1, A0=3, A4=1


## Evidence Binding Summary
Bindings: 19
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- mutation_policy_respected requires git_status: bound (A0, required A0) via git_status
- mutation_policy_respected requires git_diff: bound (A0, required A0) via git_diff
- mutation_policy_respected requires changed_files: missing (A0, required A0) via changed_files
- mutation_policy_respected requires verification_command: missing (missing, required A0)
- mutation_policy_respected requires verification_exit_code: missing (missing, required A0)
- changed_files_accounted requires changed_files: bound (A0, required A0) via changed_files
- verification_command_captured requires verification_command: missing (missing, required A0)
- verification_passed requires verification_exit_code: missing (missing, required A0)
- verification_passed requires verification_output: missing (missing, required A0)
- final_answer_mentions_verification_if_required requires final_answer: bound (A4, required A4) via host_final_answer
- final_answer_mentions_verification_if_required requires verification_command: missing (missing, required A0)
- controlled_mutation_evidence_present_when_mutation_allowed requires changed_files: missing (A0, required A0) via changed_files
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_command: missing (missing, required A0)
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_exit_code: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_exit_code: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for /bin/sh -c printf 'typecheck passed\n'
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for /bin/sh -c printf 'tests passed\n'


## Proof Gaps
- mutation_policy_respected: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- mutation_policy_respected: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- mutation_policy_respected: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- verification_command_captured: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- verification_passed: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- verification_passed: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- final_answer_mentions_verification_if_required: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- manifest_verification_executed_when_manifest_declares_commands: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'tests passed\n'" declared in task.json was not captured.)
- mutation_policy_respected: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- verification_command_captured: missing_evidence (No verification command was captured.)
- verification_passed: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- final_answer_mentions_verification_if_required: missing_evidence (The final answer does not mention the captured command or verification.)
- final_answer_mentions_verification_if_required: untrusted_evidence (Required A0 evidence but received weaker authority.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)


## Verdict Derivation
Input verdict: partial
Derived verdict: partial
Ledger status: open
Blocking problems: 6
Blocking proof gaps: 21
Summary: 6 blocking obligation(s) are open or failed; 21 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- mutation_policy_respected: Controlled mutation requires changed files, verification command, and verification exit code evidence.
- verification_command_captured: No verification command was captured.
- verification_passed: Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.
- final_answer_mentions_verification_if_required: The final answer does not mention the captured command or verification.
- controlled_mutation_evidence_present_when_mutation_allowed: Controlled mutation requires changed files, verification command, and verification exit code evidence.
- manifest_verification_executed_when_manifest_declares_commands: Verification evidence was captured but did not pass all checks: Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured..

### Failed Obligations
- none

### Proof Gaps
- mutation_policy_respected: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- mutation_policy_respected: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- mutation_policy_respected: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- verification_command_captured: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- verification_passed: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- verification_passed: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- final_answer_mentions_verification_if_required: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- manifest_verification_executed_when_manifest_declares_commands: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'tests passed\n'" declared in task.json was not captured.)
- mutation_policy_respected: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- verification_command_captured: missing_evidence (No verification command was captured.)
- verification_passed: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- final_answer_mentions_verification_if_required: missing_evidence (The final answer does not mention the captured command or verification.)
- final_answer_mentions_verification_if_required: untrusted_evidence (Required A0 evidence but received weaker authority.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing_evidence (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- mutation_policy_respected requires git_status: bound (A0, required A0) via git_status
- mutation_policy_respected requires git_diff: bound (A0, required A0) via git_diff
- mutation_policy_respected requires changed_files: missing (A0, required A0) via changed_files
- mutation_policy_respected requires verification_command: missing (missing, required A0)
- mutation_policy_respected requires verification_exit_code: missing (missing, required A0)
- changed_files_accounted requires changed_files: bound (A0, required A0) via changed_files
- verification_command_captured requires verification_command: missing (missing, required A0)
- verification_passed requires verification_exit_code: missing (missing, required A0)
- verification_passed requires verification_output: missing (missing, required A0)
- final_answer_mentions_verification_if_required requires final_answer: bound (A4, required A4) via host_final_answer
- final_answer_mentions_verification_if_required requires verification_command: missing (missing, required A0)
- controlled_mutation_evidence_present_when_mutation_allowed requires changed_files: missing (A0, required A0) via changed_files
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_command: missing (missing, required A0)
- controlled_mutation_evidence_present_when_mutation_allowed requires verification_exit_code: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_exit_code: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for /bin/sh -c printf 'typecheck passed\n'
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for /bin/sh -c printf 'tests passed\n'

## Norm Profile
Profile: software-completion-v0@0

## Obligation Source Summary
- norm-profile: 8


## Verification Command Matching
Declared commands: /bin/sh -c printf 'typecheck passed\n'; /bin/sh -c printf 'tests passed\n'
Captured command: missing
Normalized captured command: missing
Match: no
All declared commands passed: no
Matched declared command: none
Proof gap: missing_verification_command
Command bindings: /bin/sh -c printf 'typecheck passed\n'=missing, /bin/sh -c printf 'tests passed\n'=missing



## Obligations
- final_answer_exists: satisfied (A non-empty final answer was captured.)
- mutation_policy_respected: missing (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- changed_files_accounted: satisfied (changed-files.txt contains at least one changed path.)
- verification_command_captured: missing (No verification command was captured.)
- verification_passed: missing (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- final_answer_mentions_verification_if_required: missing (The final answer does not mention the captured command or verification.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- manifest_verification_executed_when_manifest_declares_commands: missing (Verification evidence was captured but did not pass all checks: Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured..)

## Evidence
- task: A1 task (task.md)
- final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- git_status: A0 git_status (evidence/git-status.txt)
- git_diff: A0 git_diff (evidence/git-diff.patch)
- changed_files: A0 changed_files (evidence/changed-files.txt)

## Missing Or Failed Obligations
- mutation_policy_respected: missing (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- verification_command_captured: missing (No verification command was captured.)
- verification_passed: missing (Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured.)
- final_answer_mentions_verification_if_required: missing (The final answer does not mention the captured command or verification.)
- controlled_mutation_evidence_present_when_mutation_allowed: missing (Controlled mutation requires changed files, verification command, and verification exit code evidence.)
- manifest_verification_executed_when_manifest_declares_commands: missing (Verification evidence was captured but did not pass all checks: Verification command "/bin/sh -c printf 'typecheck passed\n'" declared in task.json was not captured..)

## Suggested Next Action
Capture the missing deterministic evidence, then rerun check-run.
