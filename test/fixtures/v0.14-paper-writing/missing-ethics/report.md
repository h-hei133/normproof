# NormProof Report

Run ID: missing-ethics
Verdict: failed
Summary: 3 blocking obligation(s) are open or failed; 3 blocking proof gap(s) remain.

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
Open blocking obligations: 3
Repair plan available: no

## Open Obligations Summary
Capacity status: **warning**
Total open blocking: 3
Estimated token budget: **high** (Requires full context analysis.)

### Open Blocking Obligations
- **claim_evidence_traceable** (failed): Every core academic claim is backed by a valid citation or data source (Gaps: missing_evidence, contradictory_evidence, verification_failed; Needed: host_final_answer, claim_map, verification_exit_code, verification_output)
- **ethics_compliance_satisfied** (failed): Ethics, compliance, and conflict of interest declarations are satisfied (Gaps: missing_evidence, verification_failed, contradictory_evidence; Needed: host_final_answer, verification_exit_code, verification_output)
- **figure_source_tracked** (failed): All figures have clear data source linkages and provenance (Gaps: missing_evidence, verification_failed, contradictory_evidence; Needed: host_final_answer, verification_exit_code, verification_output)

### Top Proof Gaps
- claim_evidence_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- claim_evidence_traceable: verification_failed (Verification failed with exit code 1
.)
- claim_evidence_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: verification_failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: contradictory_evidence (Verification failed with exit code 1
.)

### Next Evidence Needed
- host_final_answer
- claim_map
- verification_exit_code
- verification_output

### Repair Item Summaries
- none

## Proof Ledger
Ledger status: failed
Open obligations: 0
Failed obligations: 3
Proof gaps: 14
Evidence bindings: 12
Derivation: 3 blocking obligation(s) are open or failed; 13 blocking proof gap(s) remain.


## Evidence Registry Summary
Present evidence: 10
Missing evidence: 8
Authorities: A1=3, A4=1, A0=6


## Evidence Binding Summary
Bindings: 12
- final_answer_exists requires final_answer: bound (A4, required A4) via final_answer
- claim_evidence_traceable requires host_final_answer: missing (missing, required A0)
- claim_evidence_traceable requires claim_map: failed (A0, required A0) via claim_map
- claim_evidence_traceable requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- claim_evidence_traceable requires verification_output: failed (A0, required A0) via verification_output
- ethics_compliance_satisfied requires host_final_answer: missing (missing, required A0)
- ethics_compliance_satisfied requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- ethics_compliance_satisfied requires verification_output: failed (A0, required A0) via verification_output
- figure_source_tracked requires host_final_answer: missing (missing, required A0)
- figure_source_tracked requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- figure_source_tracked requires verification_output: failed (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command for python verify.py


## Proof Gaps
- claim_evidence_traceable: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- claim_evidence_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- claim_evidence_traceable: verification_failed (Verification failed with exit code 1
.)
- claim_evidence_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- ethics_compliance_satisfied: verification_failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: contradictory_evidence (Verification failed with exit code 1
.)
- figure_source_tracked: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- figure_source_tracked: verification_failed (Verification failed with exit code 1
.)
- figure_source_tracked: contradictory_evidence (Verification failed with exit code 1
.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (The declared verification command "python verify.py" exited with code 1.)
- claim_evidence_traceable: verification_failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: verification_failed (Verification failed with exit code 1
.)
- figure_source_tracked: verification_failed (Verification failed with exit code 1
.)


## Verdict Derivation
Input verdict: failed
Derived verdict: failed
Ledger status: failed
Blocking problems: 3
Blocking proof gaps: 13
Summary: 3 blocking obligation(s) are open or failed; 13 blocking proof gap(s) remain.


## Artifact Contract
- ledger.json: pass (https://normproof.local/schemas/ledger-v0.8.schema.json@0.8)


### Open Obligations
- none

### Failed Obligations
- claim_evidence_traceable: Verification failed with exit code 1
.
- ethics_compliance_satisfied: Verification failed with exit code 1
.
- figure_source_tracked: Verification failed with exit code 1
.

### Proof Gaps
- claim_evidence_traceable: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- claim_evidence_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- claim_evidence_traceable: verification_failed (Verification failed with exit code 1
.)
- claim_evidence_traceable: contradictory_evidence (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- ethics_compliance_satisfied: verification_failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: contradictory_evidence (Verification failed with exit code 1
.)
- figure_source_tracked: missing_evidence (Required evidence host_final_answer is not present in the evidence registry.)
- figure_source_tracked: verification_failed (Verification failed with exit code 1
.)
- figure_source_tracked: contradictory_evidence (Verification failed with exit code 1
.)
- manifest_verification_executed_when_manifest_declares_commands: verification_failed (The declared verification command "python verify.py" exited with code 1.)
- claim_evidence_traceable: verification_failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: verification_failed (Verification failed with exit code 1
.)
- figure_source_tracked: verification_failed (Verification failed with exit code 1
.)

### Evidence Bindings
- final_answer_exists requires final_answer: bound (A4, required A4) via final_answer
- claim_evidence_traceable requires host_final_answer: missing (missing, required A0)
- claim_evidence_traceable requires claim_map: failed (A0, required A0) via claim_map
- claim_evidence_traceable requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- claim_evidence_traceable requires verification_output: failed (A0, required A0) via verification_output
- ethics_compliance_satisfied requires host_final_answer: missing (missing, required A0)
- ethics_compliance_satisfied requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- ethics_compliance_satisfied requires verification_output: failed (A0, required A0) via verification_output
- figure_source_tracked requires host_final_answer: missing (missing, required A0)
- figure_source_tracked requires verification_exit_code: failed (A0, required A0) via verification_exit_code
- figure_source_tracked requires verification_output: failed (A0, required A0) via verification_output
- manifest_verification_executed_when_manifest_declares_commands requires verification_command: failed (A0, required A0) via verification_command for python verify.py

## Norm Profile
Profile: paper-writing/v0@0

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
- claim_evidence_traceable: failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: failed (Verification failed with exit code 1
.)
- figure_source_tracked: failed (Verification failed with exit code 1
.)

## Evidence
- task: A1 task (task.md)
- final_answer: A4 host_final_answer (evidence/pi-final-answer.md)
- git_status: A0 git_status (evidence/git-status.txt)
- git_diff: A0 git_diff (evidence/git-diff.patch)
- verification_command: A0 verification_command (evidence/verification-command.txt)
- verification_output: A0 verification_output (evidence/verification-output.txt)
- verification_exit_code: A0 verification_exit_code (evidence/verification-exit-code.txt)

## Missing Or Failed Obligations
- claim_evidence_traceable: failed (Verification failed with exit code 1
.)
- ethics_compliance_satisfied: failed (Verification failed with exit code 1
.)
- figure_source_tracked: failed (Verification failed with exit code 1
.)

## Suggested Next Action
Fix the failed obligations, recapture deterministic evidence, and rerun check-run.
