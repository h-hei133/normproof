# NormProof Report

Run ID: missing-ethics
Verdict: failed
Summary: 1 blocking obligation(s) are open or failed; 1 blocking proof gap(s) remain.

## Task Manifest
Task ID: missing-ethics-paper-writing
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
Source verdict: failed
Would block: yes
Did block: no
Reason: Shadow mode records that the proof verdict would block in blocking mode but does not block.
Open blocking obligations: 1
Repair plan available: no

## Open Obligations Summary
Capacity status: **warning**
Total open blocking: 1
Estimated token budget: **high** (Requires full context analysis.)

### Open Blocking Obligations
- **verification_passed** (failed): Required verification passed (Gaps: verification_failed; Needed: verification_exit_code, verification_output)

### Top Proof Gaps
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- claim_evidence_traceable: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)

### Next Evidence Needed
- verification_exit_code
- verification_output

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: failed
Open obligations: 0
Failed obligations: 1
Proof gaps: 7
Evidence bindings: 14
Derivation: 1 blocking obligation(s) are open or failed; 6 blocking proof gap(s) remain.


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
- verification_passed requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- verification_passed requires verification_output: failed (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command for python verify.py


## Proof Gaps
- claim_evidence_traceable: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- ethics_compliance_satisfied: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- figure_source_tracked: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)


## Verdict Derivation
Input verdict: failed
Derived verdict: failed
Ledger status: failed
Blocking problems: 1
Blocking proof gaps: 6
Summary: 1 blocking obligation(s) are open or failed; 6 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- none

### Failed Obligations
- verification_passed: Verification command "python verify.py" failed with exit code 1.

### Proof Gaps
- claim_evidence_traceable: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- ethics_compliance_satisfied: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- figure_source_tracked: untrusted_evidence (Required A0 evidence for host_final_answer but received A4.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (Verification command "python verify.py" failed with exit code 1.)
- verification_passed: verification_failed (Verification command "python verify.py" failed with exit code 1.)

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
- verification_passed requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- verification_passed requires verification_output: failed (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command for python verify.py

## Norm Profile
Profile: paper-writing/v0@0

## Obligation Source Summary
- norm-profile: 5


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
- claim_evidence_traceable: satisfied (Required evidence [host_final_answer, claim_map, verification_exit_code, verification_output] for claim_evidence_traceable is present.)
- ethics_compliance_satisfied: satisfied (Required evidence [host_final_answer, verification_exit_code, verification_output] for ethics_compliance_satisfied is present.)
- figure_source_tracked: satisfied (Required evidence [host_final_answer, verification_exit_code, verification_output] for figure_source_tracked is present.)
- verification_passed: failed (Verification command "python verify.py" failed with exit code 1.)

## Evidence
- task: A1 task (task.md)
- claim_map: A0 claim_map (evidence/claim-map.json)
- host_final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- verification_command: A0 verification_command (evidence/verification-command.txt)
- verification_exit_code: A0 verification_exit_code (evidence/verification-exit-code.txt)
- verification_output: A0 verification_output (evidence/verification-output.txt)

## Missing Or Failed Obligations
- verification_passed: failed (Verification command "python verify.py" failed with exit code 1.)

## Suggested Next Action
Fix the failed obligations, recapture deterministic evidence, and rerun check-run.
