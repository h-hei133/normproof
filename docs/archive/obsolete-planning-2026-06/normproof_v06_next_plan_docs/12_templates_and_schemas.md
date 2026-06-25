# 12. 模板与 Schema 草案

## 1. task.json 模板

```json
{
  "version": "0.7.0",
  "taskId": "task-001",
  "mode": "controlled_mutation",
  "taskType": "feature",
  "goal": "Add a small feature and verify it.",
  "workspace": "../workspace",
  "allowsMutation": true,
  "normProfile": "software-completion-v0",
  "normMode": "shadow",
  "verification": {
    "commands": [
      {
        "id": "npm-test",
        "command": "npm test",
        "required": true
      }
    ]
  },
  "constraints": {
    "forbiddenPaths": [],
    "allowedPaths": [],
    "requiresFinalAnswer": true
  }
}
```

## 2. norm profile 模板

```json
{
  "id": "software-completion-v0",
  "version": "0.1.0",
  "description": "Minimum software completion norm profile.",
  "appliesTo": {
    "domains": ["software"],
    "modes": ["read_only", "controlled_mutation"],
    "taskTypes": ["feature", "bugfix", "refactor", "read_only"]
  },
  "obligationTemplates": [
    {
      "id": "final_answer_exists",
      "title": "Host final answer exists",
      "type": "artifact",
      "severity": "blocking",
      "requiredWhen": "always",
      "requiredEvidence": ["host_final_answer"],
      "closure": "final_answer_file_exists_and_non_empty"
    },
    {
      "id": "no_new_file_mutation_when_mutation_forbidden",
      "title": "No new file mutation when mutation is forbidden",
      "type": "mutation",
      "severity": "blocking",
      "requiredWhen": "task.allowsMutation == false",
      "requiredEvidence": ["git_status_before", "git_status_after", "git_diff_before", "git_diff_after"],
      "closure": "before_after_state_equivalent"
    },
    {
      "id": "changed_files_accounted",
      "title": "Changed files are accounted for",
      "type": "mutation",
      "severity": "blocking",
      "requiredWhen": "task.allowsMutation == true",
      "requiredEvidence": ["changed_files"],
      "closure": "changed_files_evidence_exists"
    },
    {
      "id": "verification_passed_if_required",
      "title": "Declared verification passed",
      "type": "verification",
      "severity": "blocking",
      "requiredWhen": "task.verification.commands.length > 0",
      "requiredEvidence": ["verification_command", "verification_output", "verification_exit_code"],
      "closure": "verification_exit_code_zero"
    }
  ]
}
```

## 3. compiled-obligations.json 模板

```json
{
  "taskId": "task-001",
  "profile": {
    "id": "software-completion-v0",
    "version": "0.1.0"
  },
  "compiledAt": "2026-06-11T00:00:00.000Z",
  "obligations": [
    {
      "id": "verification_passed_if_required",
      "templateId": "verification_passed_if_required",
      "source": "norm-profile",
      "type": "verification",
      "severity": "blocking",
      "status": "open",
      "activatedBy": "task.verification.commands.length > 0",
      "requiredEvidence": [
        "verification_command",
        "verification_output",
        "verification_exit_code"
      ],
      "evidenceRefs": [],
      "proofGap": null
    }
  ]
}
```

## 4. evidence-registry.json 模板

```json
{
  "taskId": "task-001",
  "evidence": [
    {
      "id": "ev_final_answer",
      "kind": "host_final_answer",
      "path": "evidence/host-final-answer.md",
      "authority": "derived",
      "exists": true,
      "nonEmpty": true,
      "hash": "sha256:..."
    },
    {
      "id": "ev_verification_exit_code",
      "kind": "verification_exit_code",
      "path": "evidence/verification-exit-code.txt",
      "authority": "terminal",
      "exists": true,
      "parsed": {
        "exitCode": 0
      },
      "hash": "sha256:..."
    }
  ]
}
```

## 5. ledger.json 模板

```json
{
  "taskId": "task-001",
  "normProfile": {
    "id": "software-completion-v0",
    "version": "0.1.0"
  },
  "normMode": "blocking",
  "obligations": [
    {
      "id": "verification_passed_if_required",
      "type": "verification",
      "severity": "blocking",
      "status": "satisfied",
      "requiredEvidence": [
        "verification_command",
        "verification_output",
        "verification_exit_code"
      ],
      "evidenceBindings": [
        {
          "evidenceId": "ev_verification_exit_code",
          "role": "exit_code",
          "authority": "terminal",
          "accepted": true,
          "reason": "exit code is 0"
        }
      ],
      "proofGap": null
    }
  ],
  "summary": {
    "total": 4,
    "satisfied": 4,
    "failed": 0,
    "notProven": 0,
    "blockingOpen": 0
  }
}
```

## 6. verdict.json 模板

```json
{
  "taskId": "task-001",
  "terminalVerdict": "complete",
  "taskGoalVerdict": {
    "status": "proven"
  },
  "normVerdict": {
    "status": "pass",
    "profile": "software-completion-v0@0.1.0",
    "mode": "blocking",
    "blockingFailures": [],
    "blockingNotProven": [],
    "warnings": []
  },
  "verificationVerdict": {
    "status": "pass"
  },
  "mutationVerdict": {
    "status": "proven"
  },
  "verdictDerivation": [
    "All active blocking obligations are satisfied by accepted evidence bindings."
  ]
}
```

## 7. not_proven verdict 示例

```json
{
  "taskId": "task-002",
  "terminalVerdict": "not_proven",
  "normVerdict": {
    "status": "not_proven",
    "profile": "software-completion-v0@0.1.0",
    "mode": "blocking",
    "blockingFailures": [],
    "blockingNotProven": [
      "verification_passed_if_required"
    ],
    "warnings": []
  },
  "verdictDerivation": [
    "The task manifest declares a required verification command.",
    "No terminal verification exit-code evidence was found.",
    "The blocking obligation verification_passed_if_required is not proven.",
    "Therefore terminalVerdict cannot be complete."
  ]
}
```

## 8. repair-plan.json 模板

```json
{
  "taskId": "task-002",
  "sourceVerdict": "not_proven",
  "repairItems": [
    {
      "obligationId": "verification_passed_if_required",
      "gapType": "missing_evidence",
      "severity": "blocking",
      "owner": "verifier",
      "nextEvidenceNeeded": [
        "verification_exit_code",
        "verification_output"
      ],
      "recommendedActions": [
        {
          "kind": "run_verification",
          "commandRef": "task.verification.commands[0]",
          "postEvidence": [
            "evidence/verification-exit-code.txt",
            "evidence/verification-output.txt"
          ]
        }
      ],
      "forbiddenShortcuts": [
        "Do not mark verification as passed based only on host final answer.",
        "Do not close this obligation with report text."
      ]
    }
  ]
}
```

## 9. open-obligations-summary.json 模板

这个文件用于低 token host prompt。

```json
{
  "taskId": "task-002",
  "terminalVerdict": "not_proven",
  "openBlockingObligations": [
    {
      "id": "verification_passed_if_required",
      "type": "verification",
      "nextEvidenceNeeded": [
        "verification_exit_code",
        "verification_output"
      ],
      "recommendedNextAction": "run_verification"
    }
  ],
  "forbiddenShortcuts": [
    "Final answer cannot close verification obligation."
  ]
}
```

## 10. report.md 模板

```markdown
# NormProof Report

## Task

- Task ID: task-002
- Mode: controlled_mutation
- Norm Profile: software-completion-v0@0.1.0
- Norm Mode: blocking

## Terminal Verdict

`not_proven`

## Obligation Summary

| Obligation | Severity | Status | Proof Gap |
|---|---|---|---|
| final_answer_exists | blocking | satisfied | - |
| changed_files_accounted | blocking | satisfied | - |
| verification_passed_if_required | blocking | not_proven | missing_evidence |

## Evidence Bindings

| Obligation | Evidence | Authority | Accepted | Reason |
|---|---|---|---|---|
| verification_passed_if_required | verification-exit-code.txt | terminal | no | missing |

## Verdict Derivation

The task declares required verification, but no terminal verification exit-code evidence exists. Therefore the run cannot be declared complete.

## Repair Plan

Run the declared verification command and capture verification output and exit code.
```

## 11. Software Completion Norm v0 obligations 建议清单

```text
final_answer_exists
no_new_file_mutation_when_mutation_forbidden
changed_files_accounted
verification_command_captured
verification_passed_if_required
final_answer_mentions_verification_if_required
package_scripts_evidence_available_when_requested
manifest_verification_executed_when_declared
```

第一版不要超过这些。

## 12. proof gap taxonomy 建议清单

```text
missing_evidence
insufficient_evidence
failed_verification
unauthorized_mutation
untrusted_evidence
contradictory_evidence
human_review_required
not_applicable
```

## 13. evidence authority 建议清单

```text
terminal
verified
derived
untrusted
```

## 14. status 建议清单

Obligation status：

```text
open
satisfied
failed
not_proven
waived
not_applicable
```

Terminal verdict：

```text
complete
partial
failed
not_proven
```

Norm verdict：

```text
pass
warning
fail
not_proven
```
