# Gate 与 Repair Loop 设计

## 1. 目标

v2 要把 NormProof 从最终 review 工具变成过程 gate。

每轮 agent 工作后：

```text
checkpoint
  ↓
observation
  ↓
verification
  ↓
proof gate
  ↓
continue_allowed / repair_required / blocked / failed
```

## 2. Gate 状态

### 2.1 continue_allowed

当前 checkpoint 没有阻塞性 proof gaps，agent 可以继续下一步或 finalize。

### 2.2 repair_required

存在可修复缺口，例如缺少 typecheck evidence、test evidence、diff evidence。

### 2.3 blocked

存在边界违规或需要人工审批，例如 forbidden path mutation、危险 migration、未授权 dependency change。

### 2.4 failed

NormProof 自身运行失败，例如 schema invalid、evidence unreadable、command runner error。

## 3. Repair packet 来源

Repair packet 不由 LLM 判断生成。

来源是：

1. proof gaps
2. open obligations
3. failed evidence reads
4. allowed path policy
5. verification requirements
6. human approval requirements

## 4. Repair packet 类型

| kind | 场景 |
| --- | --- |
| `run_verification_command` | 缺少验证命令结果。 |
| `provide_diff_evidence` | 缺少 diff pointer。 |
| `restore_forbidden_path` | 修改了禁止路径。 |
| `add_test_evidence` | 缺少测试证据。 |
| `request_human_approval` | 需要 A2 approval。 |
| `clarify_completion_claim` | agent claim 与 evidence 不匹配。 |
| `fix_failed_test` | 验证命令失败，需要修复。 |
| `reduce_raw_content` | evidence 输出过大或包含 raw content。 |

## 5. Repair loop

```text
agent work
  ↓
checkpoint ckpt_1
  ↓
gate: repair_required
  ↓
repair packet repair_1
  ↓
agent consumes repair_1
  ↓
repair checkpoint ckpt_2
  ↓
gate again
```

## 6. Injection 模式

### 6.1 手动注入

用户输入：

```text
/np send-repair
```

### 6.2 自动注入

strict mode 中，NormProof 可以自动把 repair packet 发给 agent。

但自动注入必须满足：

1. repair packet 非 stale。
2. 没有 A2 approval requirement。
3. 没有 blocked 状态。
4. agent session 处于可输入状态。

## 7. Repair packet stale 检查

agent 消费 repair 前必须检查 workspace revision。

如果 stale：

```json
{
  "type": "normproof.repair_packet_stale",
  "status": "stale",
  "nextAction": "reobserve_and_regate"
}
```

## 8. Completion finalization

agent 不能靠自然语言说“完成”直接 finalize。

必须：

1. 创建 final checkpoint。
2. 绑定 final completion claim。
3. 运行 final proof evaluation。
4. 写 `verdict.json` 与 `ledger.json`。
5. 根据 final verdict 决定完成状态。

## 9. 与 v1 的区别

v1：

```text
人手动执行 prepare / intake / admit / preview。
```

v2：

```text
supervisor 自动把每轮 agent work 转成 checkpoint 和 gate。
```

## 10. 测试要求

1. gate continue test
2. gate repair_required test
3. gate blocked test
4. failed evidence read test
5. repair packet schema test
6. repair injection test
7. stale repair packet test
8. multi-round repair loop test
9. finalization requires verdict/ledger test
10. host claim is not proof regression test
