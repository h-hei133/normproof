# NormProof Report

Run ID: causal-logic-violation
Verdict: failed
Summary: 2 blocking obligation(s) are open or failed; 2 blocking proof gap(s) remain.

## Task Manifest
Task ID: causal-violation-data-analysis
Mode: software-dev
Goal: Analyze user metrics and generate correlation reports. Verify output.
Workspace: workspace-analysis
Allows mutation: yes
Verification required: yes
Verification commands: python verify.py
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
- **chart_provenance_traceable** (failed): Chart claims have clear data cleaning and filtering traceability (Gaps: contradictory_evidence, verification_failed; Needed: changed_files, verification_command, verification_output, verification_exit_code)
- **causal_logic_respected** (failed): Causal logic in the final answer is backed by rigorous statistical evidence (Gaps: missing_evidence, contradictory_evidence, verification_failed; Needed: host_final_answer, data_analysis_assertions, verification_exit_code, verification_output)

### Top Proof Gaps
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: contradictory_evidence (Verification failed with exit code 1
.)

### Next Evidence Needed
- changed_files
- verification_command
- verification_output
- verification_exit_code
- host_final_answer

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: failed
Open obligations: 0
Failed obligations: 2
Proof gaps: 11
Evidence bindings: 11
Derivation: 2 blocking obligation(s) are open or failed; 10 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 12
Missing evidence: 6
Authorities: A1=3, A4=1, A0=8


## Evidence Binding Summary
Bindings: 11
- final_answer_exists requires final_answer: bound (A4, required A4) via final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: failed (A0, required A0) via changed_files
- chart_provenance_traceable requires verification_command: failed (A0, required A0) via verification_command
- chart_provenance_traceable requires verification_output: failed (A0, required A0) via verification_output
- chart_provenance_traceable requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- causal_logic_respected requires host_final_answer: missing (missing, required A0)
- causal_logic_respected requires data_analysis_assertions: failed (A0, required A0) via data_analysis_assertions
- causal_logic_respected requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- causal_logic_respected requires verification_output: failed (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command for python verify.py


## Proof Gaps
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- causal_logic_respected: contradictory_evidence (Verification failed with exit code 1
.)
- causal_logic_respected: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: contradictory_evidence (Verification failed with exit code 1
.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (The declared verification command "python verify.py" exited with code 1.)
- chart_provenance_traceable: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: verification_failed (Verification failed with exit code 1
.)


## Verdict Derivation
Input verdict: failed
Derived verdict: failed
Ledger status: failed
Blocking problems: 2
Blocking proof gaps: 10
Summary: 2 blocking obligation(s) are open or failed; 10 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- none

### Failed Obligations
- chart_provenance_traceable: Verification failed with exit code 1
.
- causal_logic_respected: Verification failed with exit code 1
.

### Proof Gaps
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- chart_provenance_traceable: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- causal_logic_respected: contradictory_evidence (Verification failed with exit code 1
.)
- causal_logic_respected: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: contradictory_evidence (Verification failed with exit code 1
.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (The declared verification command "python verify.py" exited with code 1.)
- chart_provenance_traceable: verification_failed (Verification failed with exit code 1
.)
- causal_logic_respected: verification_failed (Verification failed with exit code 1
.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: failed (A0, required A0) via changed_files
- chart_provenance_traceable requires verification_command: failed (A0, required A0) via verification_command
- chart_provenance_traceable requires verification_output: failed (A0, required A0) via verification_output
- chart_provenance_traceable requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- causal_logic_respected requires host_final_answer: missing (missing, required A0)
- causal_logic_respected requires data_analysis_assertions: failed (A0, required A0) via data_analysis_assertions
- causal_logic_respected requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- causal_logic_respected requires verification_output: failed (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command for python verify.py

## Norm Profile
Profile: data-analysis/v0@0

## Obligation Source Summary
- norm-profile: 4


## Verification Command Matching
Declared commands: python verify.py
Captured command: python verify.py
Normalized captured command: python verify.py
Match: yes
All declared commands passed: no
Matched declared command: python verify.py
Proof gap: verification_failed
Command bindings: python verify.py=failed



## Obligations
- final_answer_exists: satisfied (A non-empty final answer was captured.)
- data_schema_declared: satisfied (All required evidence [package_scripts] for data_schema_declared are present and valid.)
- chart_provenance_traceable: failed (Verification failed with exit code 1
.)
- causal_logic_respected: failed (Verification failed with exit code 1
.)

## Evidence
- task: A1 task (task.md)
- final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- git_status: A0 git_status (evidence/git-status.txt)
- git_diff: A0 git_diff (evidence/git-diff.patch)
- package_scripts: A0 deterministic_package_json_scripts (evidence/package-scripts.json)
- changed_files: A0 changed_files (evidence/changed-files.txt)
- verification_command: A0 verification_command (evidence/verification-command.txt)
- verification_output: A0 verification_output (evidence/verification-output.txt)
- verification_exit_code: A0 verification_exit_code (evidence/verification-exit-code.txt)

## Missing Or Failed Obligations
- chart_provenance_traceable: failed (Verification failed with exit code 1
.)
- causal_logic_respected: failed (Verification failed with exit code 1
.)

## Suggested Next Action
Fix the failed obligations, recapture deterministic evidence, and rerun check-run.
