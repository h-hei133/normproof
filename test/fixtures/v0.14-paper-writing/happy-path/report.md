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
- claim_evidence_traceable: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- ethics_compliance_satisfied: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- figure_source_tracked: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)

### Next Evidence Needed
- none

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: not_proven
Open obligations: 0
Failed obligations: 0
Proof gaps: 3
Evidence bindings: 14
Derivation: 0 blocking obligation(s) are open or failed; 3 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 6
Missing evidence: 3
Authorities: A1=1, A0=4, A4=1


## Evidence Binding Summary
Bindings: 14
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- claim_evidence_traceable requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- claim_evidence_traceable requires claim_map: bound (A0, required A0) via claim_map
- claim_evidence_traceable requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- claim_evidence_traceable requires verification_output: bound (A0, required A0) via verification_output
- ethics_compliance_satisfied requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- ethics_compliance_satisfied requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- ethics_compliance_satisfied requires verification_output: bound (A0, required A0) via verification_output
- figure_source_tracked requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- figure_source_tracked requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- figure_source_tracked requires verification_output: bound (A0, required A0) via verification_output
- verification_passed requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- verification_passed requires verification_output: bound (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_command for python verify.py


## Proof Gaps
- claim_evidence_traceable: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- ethics_compliance_satisfied: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- figure_source_tracked: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)


## Verdict Derivation
Input verdict: proven
Derived verdict: not_proven
Ledger status: not_proven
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
- claim_evidence_traceable: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- ethics_compliance_satisfied: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- figure_source_tracked: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via host_final_answer
- claim_evidence_traceable requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- claim_evidence_traceable requires claim_map: bound (A0, required A0) via claim_map
- claim_evidence_traceable requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- claim_evidence_traceable requires verification_output: bound (A0, required A0) via verification_output
- ethics_compliance_satisfied requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- ethics_compliance_satisfied requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- ethics_compliance_satisfied requires verification_output: bound (A0, required A0) via verification_output
- figure_source_tracked requires host_final_answer: untrusted (A4, required A0) via host_final_answer
- figure_source_tracked requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- figure_source_tracked requires verification_output: bound (A0, required A0) via verification_output
- verification_passed requires verification_exit_code: bound (A0, required A0) via verification_exit_code
- verification_passed requires verification_output: bound (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: bound (A0, required A0) via verification_command for python verify.py

## Norm Profile
Profile: paper-writing/v0@0

## Obligation Source Summary
- norm-profile: 5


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
- claim_evidence_traceable: satisfied (Required evidence [host_final_answer, claim_map, verification_exit_code, verification_output] for claim_evidence_traceable is present.)
- ethics_compliance_satisfied: satisfied (Required evidence [host_final_answer, verification_exit_code, verification_output] for ethics_compliance_satisfied is present.)
- figure_source_tracked: satisfied (Required evidence [host_final_answer, verification_exit_code, verification_output] for figure_source_tracked is present.)
- verification_passed: satisfied (The captured verification exit code is 0.)

## Evidence
- task: A1 task (task.md)
- claim_map: A0 claim_map (evidence/claim-map.json)
- host_final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- verification_command: A0 verification_command (evidence/verification-command.txt)
- verification_exit_code: A0 verification_exit_code (evidence/verification-exit-code.txt)
- verification_output: A0 verification_output (evidence/verification-output.txt)

## Missing Or Failed Obligations
- none

## Suggested Next Action
Record verdict.json and report.md with the host completion evidence.
