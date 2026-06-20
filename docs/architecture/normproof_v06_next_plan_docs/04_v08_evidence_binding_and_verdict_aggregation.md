# 04. v0.8：Evidence Binding 与 Verdict Aggregation

## 1. v0.8 的一句话目标

v0.8 要解决的问题是：

> evidence 不只是文件存在，而是必须明确绑定到某条 obligation，并由 Verdict Aggregator 从 obligation 状态归约 terminal verdict。

v0.7 解决的是：

```text
obligations 从 norm profile 编译出来。
```

v0.8 解决的是：

```text
evidence 如何关闭 obligations；
多个 obligation verdict 如何汇总成最终 verdict。
```

## 2. 为什么 v0.8 必要

v0.6/v0.7 中存在一个潜在问题：

```text
某些 evidence 文件存在，
但它到底证明了什么、能不能关闭某条 obligation、authority 是否足够，
仍然可能分散在 Truth Kernel 逻辑里。
```

v0.8 要把它显式化：

```text
Evidence Registry
  ↓
Evidence Binding
  ↓
Obligation Closure
  ↓
Verdict Aggregation
```

## 3. Evidence Registry

新增或强化：

```text
evidence-registry.json
```

示例：

```json
{
  "taskId": "run-001",
  "evidence": [
    {
      "id": "ev_final_answer",
      "kind": "host_final_answer",
      "path": "evidence/pi-final-answer.md",
      "authority": "derived",
      "exists": true,
      "nonEmpty": true
    },
    {
      "id": "ev_verification_exit_code",
      "kind": "verification_exit_code",
      "path": "evidence/verification-exit-code.txt",
      "authority": "terminal",
      "parsed": { "exitCode": 0 }
    },
    {
      "id": "ev_changed_files",
      "kind": "changed_files",
      "path": "evidence/changed-files.txt",
      "authority": "terminal",
      "parsed": { "files": ["src/index.ts"] }
    }
  ]
}
```

## 4. Evidence authority 分级

建议第一版只使用四级：

```text
terminal   可以关闭 blocking obligation
verified   可作为辅助强证据，但是否关闭取决于 closure rule
derived    来自 host final answer / report / summary，不能单独关闭 blocking obligation
untrusted  只能记录，不能关闭 obligation
```

例子：

| Evidence | Authority | 是否可单独关闭 blocking obligation |
|---|---|---|
| verification exit code 0 | terminal | 可以 |
| git before/after state | terminal | 可以 |
| changed-files.txt from deterministic capture | terminal | 可以 |
| host final answer | derived | 不可以 |
| report.md 文本 | derived | 不可以 |
| LLM reviewer opinion | derived / untrusted | 不可以 |
| artifact existence | verified 或 derived | 通常不可以，除非有 verifier |

原则：

```text
artifact exists != artifact proven
final answer says verified != verification proven
LLM says pass != terminal pass
```

## 5. Evidence Binding 结构

每条 obligation 增加 `evidenceBindings`：

```json
{
  "obligationId": "verification_passed_if_required",
  "bindings": [
    {
      "evidenceId": "ev_verification_exit_code",
      "role": "exit_code",
      "accepted": true,
      "reason": "exit code parsed as 0"
    },
    {
      "evidenceId": "ev_verification_output",
      "role": "output",
      "accepted": true,
      "reason": "output file exists and is non-empty"
    }
  ],
  "closureStatus": "satisfied"
}
```

这样 ledger 可以回答：

```text
这条 obligation 被哪些证据关闭？
这些证据是什么 authority？
为什么被接受？
为什么没有被接受？
```

## 6. Proof Gap 分类

v0.8 应标准化 proof gap。

建议第一版使用：

```text
missing_evidence
insufficient_evidence
failed_verification
unauthorized_mutation
untrusted_evidence
contradictory_evidence
not_applicable
human_review_required
```

示例：

```json
{
  "obligationId": "verification_passed_if_required",
  "status": "not_proven",
  "proofGap": {
    "type": "missing_evidence",
    "message": "task.json declares verification commands, but evidence/verification-exit-code.txt is missing.",
    "nextEvidenceNeeded": [
      "verification_exit_code",
      "verification_output"
    ]
  }
}
```

## 7. Verdict Aggregator

新增或独立出：

```text
src/core/verdict-aggregator.ts
```

它根据 obligation 状态生成最终 verdict。

建议规则：

```text
complete:
  所有 active blocking obligations satisfied
  且没有 failed blocking obligations
  且没有 not_proven blocking obligations

not_proven:
  存在 blocking obligation 缺失 terminal evidence

failed:
  存在 blocking obligation 明确 failed

partial:
  task 有部分 evidence，但存在 warning/advisory gap 或非阻断缺口
```

注意：

```text
complete 是最严格状态；
not_proven 不是失败，而是缺少足够证明；
failed 是已有证据证明不满足；
partial 用于以后更复杂的 artifact / continuation 场景。
```

## 8. verdict.json 建议结构

```json
{
  "taskId": "run-001",
  "terminalVerdict": "not_proven",
  "taskGoalVerdict": {
    "status": "proven"
  },
  "normVerdict": {
    "status": "not_proven",
    "profile": "software-completion-v0@0.1.0",
    "blockingFailures": [],
    "blockingNotProven": ["verification_passed_if_required"],
    "warnings": []
  },
  "verificationVerdict": {
    "status": "not_proven",
    "missingEvidence": ["verification_exit_code"]
  },
  "mutationVerdict": {
    "status": "proven"
  },
  "summary": "Task goal evidence exists, but declared verification command has no terminal exit-code evidence. Completion is not proven."
}
```

对外仍然只允许一个 terminal verdict。

多 verdict 是解释维度，不是多个最终真相。

## 9. report.md 调整

新增：

```markdown
## Verdict Derivation

Terminal verdict: `not_proven`

Reason:
- `verification_passed_if_required` is blocking.
- The task manifest declares a verification command.
- No terminal exit-code evidence was found.
- Therefore the run cannot be declared complete.

## Evidence Bindings

| Obligation | Evidence | Authority | Accepted | Reason |
|---|---|---|---|---|
| changed_files_accounted | changed-files.txt | terminal | yes | deterministic capture exists |
| verification_passed_if_required | verification-exit-code.txt | terminal | no | missing |
```

## 10. v0.8 必须完成的内容

```text
1. evidence registry 或 evidence index
2. evidence authority 字段
3. obligation -> evidence binding
4. proof gap taxonomy
5. verdict aggregator 独立逻辑
6. verdict.json multi-verdict section
7. report.md verdict derivation section
8. fixtures 覆盖 missing_evidence / failed_verification / untrusted_evidence
```

## 11. v0.8 不能做什么

```text
1. 不做复杂领域 verifier
2. 不做 LLM evidence authority
3. 不把 final answer 当 terminal evidence
4. 不让 report 文本反向决定 verdict
5. 不新增大量 norm rules
```

## 12. v0.8 验收标准

v0.8 完成后，你应该能回答：

```text
为什么这次 run 是 complete / not_proven / failed？
哪条 obligation 决定了 terminal verdict？
哪份 evidence 关闭了哪条 obligation？
缺失的是哪类 proof gap？
下一步最小补证据动作是什么？
```

如果这些问题无法从 `ledger.json + verdict.json + report.md` 中回答，v0.8 就还没有完成。
