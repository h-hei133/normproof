# NormProof Report

Run ID: happy-path
Verdict: proven
Summary: All blocking obligations are satisfied by compiled norm obligations.

## Task Manifest
Task ID: happy-path-paper-writing
Mode: software-dev
Goal: Write draft. Run verification command.
Workspace: workspace-paper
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
Estimated token budget: **medium** (Suitable for medium-context analysis.)

### Open Blocking Obligations
- none

### Top Proof Gaps
- claim_evidence_traceable: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- ethics_compliance_satisfied: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- figure_source_tracked: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)

### Next Evidence Needed
- none

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: open
Open obligations: 0
Failed obligations: 0
Proof gaps: 3
Evidence bindings: 12
Derivation: 0 blocking obligation(s) are open or failed; 3 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 10
Missing evidence: 8
Authorities: A1=3, A4=1, A0=6


## Evidence Binding Summary
Bindings: 12
- final_answer_exists requires final_answer: bound (A4, required A4) via final_answer
- claim_evidence_traceable requires host_final_answer: missing (missing, required A0)
- claim_evidence_traceable requires claim_map: bound (A0, required A0) via claim_map
- claim_evidence_traceable requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- claim_evidence_traceable requires verification_output: bound (A0, required A0) via verification_output
- ethics_compliance_satisfied requires host_final_answer: missing (missing, required A0)
- ethics_compliance_satisfied requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- ethics_compliance_satisfied requires verification_output: bound (A0, required A0) via verification_output
- figure_source_tracked requires host_final_answer: missing (missing, required A0)
- figure_source_tracked requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- figure_source_tracked requires verification_output: bound (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_command for python verify.py


## Proof Gaps
- claim_evidence_traceable: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- ethics_compliance_satisfied: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- figure_source_tracked: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)


## Verdict Derivation
Input verdict: proven
Derived verdict: partial
Ledger status: open
Blocking problems: 0
Blocking proof gaps: 3
Summary: 0 blocking obligation(s) are open or failed; 3 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- none

### Failed Obligations
- none

### Proof Gaps
- claim_evidence_traceable: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- ethics_compliance_satisfied: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- figure_source_tracked: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via final_answer
- claim_evidence_traceable requires host_final_answer: missing (missing, required A0)
- claim_evidence_traceable requires claim_map: bound (A0, required A0) via claim_map
- claim_evidence_traceable requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- claim_evidence_traceable requires verification_output: bound (A0, required A0) via verification_output
- ethics_compliance_satisfied requires host_final_answer: missing (missing, required A0)
- ethics_compliance_satisfied requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- ethics_compliance_satisfied requires verification_output: bound (A0, required A0) via verification_output
- figure_source_tracked requires host_final_answer: missing (missing, required A0)
- figure_source_tracked requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- figure_source_tracked requires verification_output: bound (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_command for python verify.py

## Norm Profile
Profile: paper-writing/v0@0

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
- claim_evidence_traceable: satisfied (All required evidence [host_final_answer, claim_map, verification_exit_code, verification_output] for claim_evidence_traceable are present and valid.)
- ethics_compliance_satisfied: satisfied (All required evidence [host_final_answer, verification_exit_code, verification_output] for ethics_compliance_satisfied are present and valid.)
- figure_source_tracked: satisfied (All required evidence [host_final_answer, verification_exit_code, verification_output] for figure_source_tracked are present and valid.)

## Evidence
- task: A1 task (task.md)
- final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- git_status: A0 git_status (evidence/git-status.txt)
- git_diff: A0 git_diff (evidence/git-diff.patch)
- verification_command: A0 verification_command (evidence/verification-command.txt)
- verification_output: A0 verification_output (evidence/verification-output.txt)
- verification_exit_code: A0 verification_exit_code (evidence/verification-exit-code.txt)

## Missing Or Failed Obligations
- none

## Suggested Next Action
Record verdict.json and report.md with the host completion evidence.
