# NormProof Report

Run ID: missing-provenance
Verdict: not_proven
Summary: 3 blocking obligation(s) are open or failed; 3 blocking proof gap(s) remain.

## Task Manifest
Task ID: missing-provenance-data-analysis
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
Source verdict: not_proven
Would block: yes
Did block: no
Reason: Shadow mode records that the proof verdict would block in blocking mode but does not block.
Open blocking obligations: 3
Repair plan available: no

## Open Obligations Summary
Capacity status: **warning**
Total open blocking: 3
Estimated token budget: **high** (Requires full context analysis.)

### Open Blocking Obligations
- **chart_provenance_traceable** (missing): Provenance review inputs are present (Gaps: missing_file, missing_evidence; Needed: changed_files, verification_command, verification_output, verification_exit_code)
- **causal_logic_respected** (missing): Causal logic review inputs are present (Gaps: untrusted_evidence, missing_file, missing_evidence; Needed: host_final_answer, data_analysis_assertions, verification_exit_code, verification_output)
- **verification_passed** (missing): Required verification passed (Gaps: missing_file, missing_verification_command; Needed: verification_exit_code, verification_output)

### Top Proof Gaps
- chart_provenance_traceable: missing_file (Required evidence file changed_files is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_command is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_output is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_exit_code is missing.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)

### Next Evidence Needed
- changed_files
- verification_command
- verification_output
- verification_exit_code
- host_final_answer

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: not_proven
Open obligations: 3
Failed obligations: 0
Proof gaps: 15
Evidence bindings: 13
Derivation: 3 blocking obligation(s) are open or failed; 14 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 3
Missing evidence: 8
Authorities: A1=1, A0=1, A4=1


## Evidence Binding Summary
Bindings: 13
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: missing (missing, required A0) via changed_files
- chart_provenance_traceable requires verification_command: missing (missing, required A0) via verification_command
- chart_provenance_traceable requires verification_output: missing (missing, required A0) via verification_output
- chart_provenance_traceable requires verification_exit_code: missing (missing, required A0) via verification_exit_code
- causal_logic_respected requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- causal_logic_respected requires data_analysis_assertions: missing (missing, required A0) via data_analysis_assertions
- causal_logic_respected requires verification_exit_code: missing (missing, required A0) via verification_exit_code
- causal_logic_respected requires verification_output: missing (missing, required A0) via verification_output
- verification_passed requires verification_exit_code: missing (missing, required A0) via verification_exit_code
- verification_passed requires verification_output: missing (missing, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for python verify.py


## Proof Gaps
- chart_provenance_traceable: missing_file (Required evidence file changed_files is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_command is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_output is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_exit_code is missing.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- causal_logic_respected: missing_file (Required evidence file data_analysis_assertions is missing.)
- causal_logic_respected: missing_file (Required evidence file verification_exit_code is missing.)
- causal_logic_respected: missing_file (Required evidence file verification_output is missing.)
- verification_passed: missing_file (Required evidence file verification_exit_code is missing.)
- verification_passed: missing_file (Required evidence file verification_output is missing.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (No verification evidence was captured to bind to declared command "python verify.py".)
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing_evidence (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence but received weaker authority.)
- verification_passed: missing_verification_command (No verification evidence was captured to bind to declared command "python verify.py".)


## Verdict Derivation
Input verdict: not_proven
Derived verdict: not_proven
Ledger status: not_proven
Blocking problems: 3
Blocking proof gaps: 14
Summary: 3 blocking obligation(s) are open or failed; 14 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- chart_provenance_traceable: Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.
- causal_logic_respected: Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.
- verification_passed: No verification evidence was captured to bind to declared command "python verify.py".

### Failed Obligations
- none

### Proof Gaps
- chart_provenance_traceable: missing_file (Required evidence file changed_files is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_command is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_output is missing.)
- chart_provenance_traceable: missing_file (Required evidence file verification_exit_code is missing.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- causal_logic_respected: missing_file (Required evidence file data_analysis_assertions is missing.)
- causal_logic_respected: missing_file (Required evidence file verification_exit_code is missing.)
- causal_logic_respected: missing_file (Required evidence file verification_output is missing.)
- verification_passed: missing_file (Required evidence file verification_exit_code is missing.)
- verification_passed: missing_file (Required evidence file verification_output is missing.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (No verification evidence was captured to bind to declared command "python verify.py".)
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing_evidence (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence but received weaker authority.)
- verification_passed: missing_verification_command (No verification evidence was captured to bind to declared command "python verify.py".)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: missing (missing, required A0) via changed_files
- chart_provenance_traceable requires verification_command: missing (missing, required A0) via verification_command
- chart_provenance_traceable requires verification_output: missing (missing, required A0) via verification_output
- chart_provenance_traceable requires verification_exit_code: missing (missing, required A0) via verification_exit_code
- causal_logic_respected requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- causal_logic_respected requires data_analysis_assertions: missing (missing, required A0) via data_analysis_assertions
- causal_logic_respected requires verification_exit_code: missing (missing, required A0) via verification_exit_code
- causal_logic_respected requires verification_output: missing (missing, required A0) via verification_output
- verification_passed requires verification_exit_code: missing (missing, required A0) via verification_exit_code
- verification_passed requires verification_output: missing (missing, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for python verify.py

## Norm Profile
Profile: data-analysis/v0@0

## Obligation Source Summary
- norm-profile: 5


## Verification Command Matching
Declared commands: python verify.py
Captured command: missing
Normalized captured command: missing
Match: no
All declared commands passed: no
Matched declared command: none
Proof gap: missing_verification_command
Command bindings: python verify.py=missing



## Obligations
- final_answer_exists: satisfied (A non-empty final answer was captured.)
- data_schema_declared: satisfied (Required evidence [package_scripts] for data_schema_declared is present.)
- chart_provenance_traceable: missing (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)
- verification_passed: missing (No verification evidence was captured to bind to declared command "python verify.py".)

## Evidence
- task: A1 task (task.md)
- package_scripts: A0 package_scripts (evidence/package-scripts.json)
- host_final_answer: A4 host_final_answer (evidence/pi-final-answer.md)

## Missing Or Failed Obligations
- chart_provenance_traceable: missing (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)
- verification_passed: missing (No verification evidence was captured to bind to declared command "python verify.py".)

## Suggested Next Action
Capture the missing deterministic evidence, then rerun check-run.
