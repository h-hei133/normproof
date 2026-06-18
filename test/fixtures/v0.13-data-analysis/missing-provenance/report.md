# NormProof Report

Run ID: missing-provenance
Verdict: partial
Summary: 2 blocking obligation(s) are open or failed; 2 blocking proof gap(s) remain.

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
Source verdict: partial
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
- **chart_provenance_traceable** (missing): Chart claims have clear data cleaning and filtering traceability (Gaps: missing_evidence; Needed: changed_files, verification_command, verification_output, verification_exit_code)
- **causal_logic_respected** (missing): Causal logic in the final answer is backed by rigorous statistical evidence (Gaps: untrusted_evidence, missing_evidence; Needed: host_final_answer, data_analysis_assertions, verification_exit_code, verification_output)

### Top Proof Gaps
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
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
Ledger status: open
Open obligations: 2
Failed obligations: 0
Proof gaps: 12
Evidence bindings: 11
Derivation: 2 blocking obligation(s) are open or failed; 11 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 3
Missing evidence: 16
Authorities: A1=1, A0=1, A4=1


## Evidence Binding Summary
Bindings: 11
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: missing (missing, required A0)
- chart_provenance_traceable requires verification_command: missing (missing, required A0)
- chart_provenance_traceable requires verification_output: missing (missing, required A0)
- chart_provenance_traceable requires verification_exit_code: missing (missing, required A0)
- causal_logic_respected requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- causal_logic_respected requires data_analysis_assertions: missing (missing, required A0)
- causal_logic_respected requires verification_exit_code: missing (missing, required A0)
- causal_logic_respected requires verification_output: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for python verify.py


## Proof Gaps
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- causal_logic_respected: missing_evidence (Required evidence data_analysis_assertions is not present in the evidence registry.)
- causal_logic_respected: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- causal_logic_respected: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "python verify.py" declared in task.json was not captured.)
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing_evidence (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence but received weaker authority.)


## Verdict Derivation
Input verdict: partial
Derived verdict: partial
Ledger status: open
Blocking problems: 2
Blocking proof gaps: 11
Summary: 2 blocking obligation(s) are open or failed; 11 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- chart_provenance_traceable: Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.
- causal_logic_respected: Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.

### Failed Obligations
- none

### Proof Gaps
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_command is not present in the evidence registry.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- chart_provenance_traceable: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- causal_logic_respected: missing_evidence (Required evidence data_analysis_assertions is not present in the evidence registry.)
- causal_logic_respected: missing_evidence (Required evidence verification_exit_code is not present in the evidence registry.)
- causal_logic_respected: missing_evidence (Required evidence verification_output is not present in the evidence registry.)
- manifest_verification_executed_when_manifest_declares_commands: missing_verification_command (Verification command "python verify.py" declared in task.json was not captured.)
- chart_provenance_traceable: missing_evidence (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing_evidence (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)
- causal_logic_respected: untrusted_evidence (Required A0 evidence but received weaker authority.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- data_schema_declared requires package_scripts: bound (A0, required A0) via package_scripts
- chart_provenance_traceable requires changed_files: missing (missing, required A0)
- chart_provenance_traceable requires verification_command: missing (missing, required A0)
- chart_provenance_traceable requires verification_output: missing (missing, required A0)
- chart_provenance_traceable requires verification_exit_code: missing (missing, required A0)
- causal_logic_respected requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- causal_logic_respected requires data_analysis_assertions: missing (missing, required A0)
- causal_logic_respected requires verification_exit_code: missing (missing, required A0)
- causal_logic_respected requires verification_output: missing (missing, required A0)
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: missing (missing, required A0) for python verify.py

## Norm Profile
Profile: data-analysis/v0@0

## Obligation Source Summary
- norm-profile: 4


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
- data_schema_declared: satisfied (All required evidence [package_scripts] for data_schema_declared are present and valid.)
- chart_provenance_traceable: missing (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)

## Evidence
- task: A1 task (task.md)
- final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- git_status: A0 git_status (evidence/git-status.txt)
- git_diff: A0 git_diff (evidence/git-diff.patch)
- package_scripts: A0 deterministic_package_json_scripts (evidence/package-scripts.json)

## Missing Or Failed Obligations
- chart_provenance_traceable: missing (Required evidence [changed_files, verification_command, verification_output, verification_exit_code] is missing for obligation chart_provenance_traceable.)
- causal_logic_respected: missing (Required evidence [data_analysis_assertions, verification_exit_code, verification_output] is missing for obligation causal_logic_respected.)

## Suggested Next Action
Capture the missing deterministic evidence, then rerun check-run.
