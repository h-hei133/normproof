# Agent-facing JSON Protocol

## 1. 原则

agent-facing protocol 应 JSON-first。

理由：

1. agent 能稳定解析结构化数据。
2. JSON 比自然语言 repair 更少歧义。
3. 不需要额外 LLM 包装 NormProof 输出。
4. 人类界面可以只显示摘要。

## 2. 协议分层

```text
Task Packet
Checkpoint Packet
Observation Packet
Gate Result
Repair Packet
Completion Claim
Final Proof Summary
```

## 3. Task Packet

NormProof 给 agent 的初始任务包。

```json
{
  "type": "normproof.task_packet",
  "version": "2.0-draft",
  "runId": "run_123",
  "task": {
    "goal": "implement checkpoint gate",
    "domain": "project-development",
    "allowedMutationPaths": ["src/**", "test/**", "docs/**"],
    "forbiddenMutationPaths": ["package.json"]
  },
  "requiredEvidence": [
    "changed_files",
    "diff",
    "typecheck_exit_code"
  ],
  "verificationCommands": [
    ["npm", "run", "typecheck"]
  ],
  "completionRule": "do_not_claim_complete_until_normproof_gate_passes"
}
```

## 4. Gate Result

NormProof 对 checkpoint 运行 gate 的结果。

```json
{
  "type": "normproof.gate_result",
  "version": "2.0-draft",
  "runId": "run_123",
  "checkpointId": "ckpt_4",
  "status": "repair_required",
  "openObligations": [
    {
      "obligationId": "verification_passed",
      "severity": "blocking",
      "missingEvidenceIds": ["typecheck_exit_code"]
    }
  ],
  "nextAction": "send_repair_packet"
}
```

## 5. Repair Packet

agent 直接消费的结构化修复请求。

```json
{
  "type": "normproof.repair_packet",
  "version": "2.0-draft",
  "runId": "run_123",
  "repairPacketId": "repair_5",
  "repairForCheckpoint": "ckpt_4",
  "workspaceRevision": "abc123",
  "status": "repair_required",
  "instructions": [
    {
      "instructionId": "repair_typecheck",
      "kind": "run_verification_command",
      "requiredEvidenceId": "typecheck_exit_code",
      "command": ["npm", "run", "typecheck"],
      "requiredReturn": [
        "command_text",
        "exit_code",
        "bounded_output_pointer"
      ]
    }
  ],
  "constraints": {
    "allowedMutationPaths": ["src/**", "test/**", "docs/**"],
    "forbiddenActions": ["do_not_modify_package_json"]
  },
  "completionRule": "return_repair_result_and_wait_for_normproof_gate"
}
```

## 6. Repair Result

agent 完成 repair 后返回。

```json
{
  "type": "normproof.repair_result",
  "version": "2.0-draft",
  "runId": "run_123",
  "repairPacketId": "repair_5",
  "status": "completed",
  "evidenceReturns": [
    {
      "requiredEvidenceId": "typecheck_exit_code",
      "evidencePointerId": "verification_exit_code_1",
      "claimStatus": "returned"
    }
  ],
  "notes": []
}
```

## 7. Completion Claim

agent 认为完成时必须提供 completion claim。

```json
{
  "type": "normproof.completion_claim",
  "version": "2.0-draft",
  "runId": "run_123",
  "checkpointId": "ckpt_final_candidate",
  "claim": "Task completed.",
  "claimedEvidenceIds": ["changed_files", "diff", "typecheck_exit_code"]
}
```

Completion claim 不是 proof。它只是触发 final gate 的输入之一。

## 8. Final Proof Summary

面向 agent 和人类的最终摘要。

```json
{
  "type": "normproof.final_proof_summary",
  "version": "2.0-draft",
  "runId": "run_123",
  "status": "proven",
  "truthSurfaces": {
    "verdict": "artifacts/verdict.json",
    "ledger": "artifacts/ledger.json"
  },
  "openBlockingObligations": []
}
```

## 9. 人类显示层

人类不需要看完整 JSON。CLI 可以显示：

```text
NormProof: repair_required
Missing: typecheck_exit_code
Next: run npm run typecheck and return exit code evidence
```

但注入 agent 的 payload 仍然是 JSON。

## 10. 禁止事项

agent-facing JSON 不能：

1. 携带无限 raw content。
2. 携带 secret。
3. 把 selected-read hash 声称为 proof。
4. 把 completion claim 声称为 proof。
5. 要求 agent 绕过 NormProof gate。
6. 要求 agent 修改 forbidden paths。
