# 05. v0.9：Obligation-driven Repair 与 check-run 行为升级

## 1. v0.9 的一句话目标

v0.9 要把 repair 从“任务失败后泛泛建议”升级为：

> 针对 failed / not_proven obligations 生成可追踪、可执行前审查的 repair plan。

也就是说：

```text
proof gap
  ↓
repair owner
  ↓
next evidence needed
  ↓
repair action proposal
  ↓
post-repair verification requirement
```

## 2. 为什么 v0.9 不应该直接做自动 repair

当前阶段最危险的做法是：

```text
obligation 缺 proof
  ↓
让模型直接修改 workspace
```

这样会破坏 NormProof 的核心优势：

```text
reviewed apply
changed-file accounting
not-proven discipline
terminal truth
```

v0.9 的正确方式是先生成：

```text
repair-plan.json
```

由 host / human / 后续 adapter 决定是否执行。

## 3. repair-plan.json 最小结构

```json
{
  "taskId": "run-001",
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
        "Do not mark verification as passed based only on final answer text."
      ]
    }
  ]
}
```

## 4. Repair Owner 分类

建议第一版只支持：

```text
runtime
verifier
host
human
none
```

含义：

| Owner | 含义 |
|---|---|
| `runtime` | NormProof 自己可以通过重新 capture / check / parse 处理 |
| `verifier` | 需要执行验证命令或重新收集 deterministic evidence |
| `host` | 需要 host agent 修改代码或 artifact |
| `human` | 需要人类确认、授权、豁免或补充上下文 |
| `none` | 不可修复，只能 not-proven 或 failed |

## 5. Proof Gap 到 Repair 的映射

| Proof Gap | Repair Strategy |
|---|---|
| `missing_evidence` | 收集缺失 evidence，不允许直接宣称 pass |
| `insufficient_evidence` | 提升 evidence authority，增加 verifier 或 human review |
| `failed_verification` | host 修复后重新执行 verification |
| `unauthorized_mutation` | revert、重新执行受控修改或标记 failed |
| `untrusted_evidence` | 替换为 terminal / verified evidence |
| `contradictory_evidence` | 进入 conflict review，不能 complete |
| `human_review_required` | 生成 human review request |

## 6. check-run 行为升级

v0.9 后 `check-run` 不只输出 verdict，还要输出下一步：

```text
if terminalVerdict == complete:
  no repair needed

if terminalVerdict == not_proven:
  generate repair-plan.json

if terminalVerdict == failed:
  generate failure repair or irreversible failure summary
```

report.md 增加：

```markdown
## Repair Plan

This run is not proven because:

1. `verification_passed_if_required` lacks terminal exit-code evidence.

Recommended next step:

```bash
npm run verify:manifest -- <runDir> --workspace <workspace>
```

After repair, rerun:

```bash
npm run dev -- <runDir> --allow-mutation
```
```

## 7. Obligation-driven Runtime 的第一步

v0.9 不需要完整 autonomous runtime，但可以开始引入一个概念：

```text
每个 recommended action 必须声明它试图关闭哪个 obligation。
```

示例：

```json
{
  "action": "run_verification",
  "intendedClosure": ["verification_passed_if_required"],
  "requiredPostEvidence": ["verification_exit_code", "verification_output"]
}
```

这为后续 v0.10/v0.11 的 runtime adapter 铺路。

## 8. v0.9 必须新增的 fixture tests

### 8.1 missing verification evidence -> repair plan

期望：

```text
terminalVerdict: not_proven
repair-plan.json exists
repair item owner: verifier
recommended action: run_verification
```

### 8.2 failed verification -> host repair

verification exit code 非 0。

期望：

```text
terminalVerdict: failed
repair owner: host
recommended action: inspect failure output + modify code + rerun verification
```

### 8.3 unauthorized mutation -> failed / revert recommendation

只读任务产生修改。

期望：

```text
terminalVerdict: failed 或 not_proven，按现有语义决定
repair item: revert unauthorized mutation or rerun with mutation permission
```

### 8.4 untrusted evidence cannot close obligation

final answer 声称测试通过，但没有 exit code evidence。

期望：

```text
verification obligation remains not_proven
repair plan requests terminal verification evidence
```

## 9. v0.9 完成标准

```text
1. check-run 能为 not_proven / failed obligations 生成 repair-plan.json
2. repair plan 指向具体 obligation，而不是泛泛建议
3. repair plan 指明 next evidence needed
4. repair plan 区分 verifier / host / human owner
5. report.md 能解释 repair 的目标和禁止捷径
6. final answer / report / LLM claim 不能被当作 repair proof
```

## 10. v0.9 最容易偏离的地方

### 偏离 1：把 repair plan 写成自然语言建议

错误：

```text
请重新运行测试。
```

正确：

```json
{
  "obligationId": "verification_passed_if_required",
  "gapType": "missing_evidence",
  "nextEvidenceNeeded": ["verification_exit_code"],
  "recommendedActions": ["run_verification"]
}
```

### 偏离 2：让 host 自己说修复完成

错误：

```text
host final answer says repaired, therefore complete.
```

正确：

```text
host final answer can describe repair,
but obligation closure still requires terminal evidence.
```

### 偏离 3：把 repair 自动 apply 到 workspace

v0.9 不建议自动 apply。

正确做法：

```text
repair proposal first,
reviewed apply later,
post-repair verification required.
```

## 11. v0.9 之后的能力

v0.9 完成后，你就有了真正的 “open obligation repair protocol”：

```text
not_proven 不再是终点；
not_proven 会生成可追踪的补证据路径。
```

这会让 NormProof 从“判定器”进一步成为“可信完成闭环”。
