# NormProof Report

Run ID: happy-path
Verdict: proven
Summary: All blocking obligations are satisfied by compiled norm obligations.

## Task Manifest
Task ID: happy-path-data-analysis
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
Source verdict: proven
Would block: no
Did block: no
Reason: Proof verdict is proven; enforcement does not block.
Open blocking obligations: 0
Repair plan available: no

## Open Obligations Summary
Capacity status: **healthy**
Total open blocking: 0
Estimated token budget: **low** (Suitable for low-context analysis.)

### Open Blocking Obligations
- none

### Top Proof Gaps
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)

### Next Evidence Needed
- none

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: open
Open obligations: 0
Failed obligations: 0
Proof gaps: 1
Evidence bindings: 11
Derivation: 0 blocking obligation(s) are open or failed; 1 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 8
Missing evidence: 11
Authorities: A1=1, A0=6, A4=1


## Evidence Binding Summary
Bindings: 11
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: bound (A0, required A0) via changed_files
- chart_provenance_traceable requires verification_command: bound (A0, required A0) via verification_command
- chart_provenance_traceable requires verification_output: bound (A0, required A0) via verification_output
- chart_provenance_traceable requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- causal_logic_respected requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- causal_logic_respected requires data_analysis_assertions: bound (A0, required A0) via data_analysis_assertions
- causal_logic_respected requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- causal_logic_respected requires verification_output: bound (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_command for python verify.py


## Proof Gaps
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)


## Verdict Derivation
Input verdict: proven
Derived verdict: partial
Ledger status: open
Blocking problems: 0
Blocking proof gaps: 1
Summary: 0 blocking obligation(s) are open or failed; 1 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- none

### Failed Obligations
- none

### Proof Gaps
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: bound (A0, required A0) via changed_files
- chart_provenance_traceable requires verification_command: bound (A0, required A0) via verification_command
- chart_provenance_traceable requires verification_output: bound (A0, required A0) via verification_output
- chart_provenance_traceable requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- causal_logic_respected requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- causal_logic_respected requires data_analysis_assertions: bound (A0, required A0) via data_analysis_assertions
- causal_logic_respected requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- causal_logic_respected requires verification_output: bound (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_command for python verify.py

## Norm Profile
Profile: data-analysis/v0@0

## Obligation Source Summary
- norm-profile: 4


## Verification Command Matching
Declared commands: python verify.py
Captured command: python verify.py
Normalized captured command: python verify.py
Match: yes
All declared commands passed: yes
Matched declared command: python verify.py
Proof gap: none
Command bindings: python verify.py=bound



## Obligations
- final_answer_exists: satisfied (A non-empty final answer was captured.)
- data_schema_declared: satisfied (All required evidence [package_scripts] for data_schema_declared are present and valid.)
- chart_provenance_traceable: satisfied (All required evidence [changed_files, verification_command, verification_output, verification_exit_code] for chart_provenance_traceable are present and valid.)
- causal_logic_respected: satisfied (All required evidence [host_final_answer, data_analysis_assertions, verification_exit_code, verification_output] for causal_logic_respected are present and valid.)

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
- none

## Suggested Next Action
Record verdict.json and report.md with the host completion evidence.
