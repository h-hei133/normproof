# 06. v0.10：Norm Modes、Token 成本与范围控制

## 1. v0.10 的一句话目标

v0.10 要解决两个问题：

```text
1. 规范不能一上来全部 blocking，否则系统会过重；
2. 规范不能靠超长 prompt，否则 token 成本和注意力成本都会爆炸。
```

因此 v0.10 的目标是：

> 引入 shadow / advisory / blocking 模式，并建立低 token 的 norm execution strategy。

## 2. Norm Mode 分级

建议使用四种模式：

```text
shadow    只记录，不影响 terminal verdict
advisory  写入 report 和 ledger，但不阻断 complete
blocking  active blocking obligation 不满足则不能 complete
strict    blocking + 不允许 waiver，通常只用于 CI 或 release gate
```

第一版只需要前三个：

```text
shadow
advisory
blocking
```

## 3. obligation severity 与 mode 的关系

obligation 本身有 severity：

```text
blocking
warning
advisory
human_required
shadow
```

run 有 normMode：

```text
shadow | advisory | blocking
```

推荐规则：

| normMode | blocking obligation | warning obligation | advisory obligation |
|---|---|---|---|
| shadow | 只记录，不阻断 | 只记录 | 只记录 |
| advisory | 写入 report，不阻断 | 写入 report | 写入 report |
| blocking | 不满足则 terminalVerdict != complete | 写入 warning | 写入 advisory |

这样你可以逐步把规范从观察状态提升到强制状态。

## 4. 为什么不能一开始全部 blocking

如果所有规范都 blocking，会出现：

```text
1. 正常任务被大量流程阻塞
2. 小任务被迫补过度 evidence
3. 用户认为 harness 太重
4. agent 花时间满足形式，而不是完成任务
5. 误报会破坏信任
```

正确策略：

```text
先 shadow 采集 norm gap
再 advisory 让用户看到风险
最后只把低误报、高价值、可验证的义务升级 blocking
```

## 5. token 成本控制原则

NormProof 不应该靠大 prompt 实现规范。

低 token 设计原则：

```text
1. Norm Profile 存在文件里，不全文塞进 prompt
2. Norm Engine 编译成小型 obligations
3. Runtime 只看到 open obligations 摘要
4. Evidence 通过路径和 hash 引用，不复制全文
5. Deterministic verifier 优先于 LLM judge
6. Report 由 ledger 生成，不让模型重读全量上下文
7. Repair plan 引用 proof gap，不重新解释全部任务
```

## 6. Prompt 中最多放什么

如果后续 host agent 需要接收 NormProof 信息，prompt 中只放：

```text
1. 当前任务目标摘要
2. 当前 open blocking obligations
3. 每条 obligation 的 next evidence needed
4. 禁止捷径，例如 final answer 不能替代 verification
5. 当前允许修改范围
```

不要放：

```text
完整 norm profile
完整 ledger
完整 evidence output
完整 diff
完整 report
历史所有失败
```

## 7. Evidence by Reference

所有大证据都应该引用而不是展开。

示例：

```json
{
  "evidenceRef": "evidence/verification-output.txt",
  "hash": "sha256:...",
  "summary": "npm test exited 0; 12 tests passed",
  "fullContentLoaded": false
}
```

Host agent 或 repair agent 只有在必要时才打开全文。

## 8. Context Router 的最小版本

v0.10 可以不实现复杂检索，但应引入最小上下文路由概念：

```text
always include:
- task goal
- terminal verdict
- open blocking obligations
- proof gaps
- next evidence needed

include on demand:
- full verification output
- full git diff
- full report
- full norm profile
```

这已经能显著降低 token 消耗。

## 9. Norm Profile 压缩策略

Norm Profile 应拆成两层：

```text
profile source：完整规范定义，存在文件里
compiled obligations：本次任务激活的小集合
```

Host / runtime 不需要读完整 profile，只需要读：

```json
{
  "activeObligations": [
    {
      "id": "verification_passed_if_required",
      "severity": "blocking",
      "nextEvidenceNeeded": ["verification_exit_code"]
    }
  ]
}
```

## 10. token 成本与缓存的关系

缓存命中可以降低部分输入 token 的账单成本和延迟，但不能替代架构层的节省。

原因：

```text
1. 缓存命中不等于上下文变短
2. 缓存命中不保证模型注意到规范
3. 缓存通常依赖稳定前缀，而任务证据和 diff 是动态后缀
4. 输出 token 和工具执行成本仍然存在
5. 过长上下文仍然会增加推理干扰
```

所以 NormProof 的降成本主策略应该是：

```text
少让模型看；
多让 verifier 判；
大证据用引用；
只把 open obligations 交给 agent；
把完整规范留在 harness 内部。
```

## 11. v0.10 必须完成的内容

```text
1. task.json 支持 normMode
2. ledger.json 记录 mode 对 verdict 的影响
3. report.md 显示 shadow/advisory/blocking 差异
4. blocking mode 下 active blocking obligation 不满足不能 complete
5. shadow mode 下不影响 legacy terminal verdict，但记录 wouldBlock
6. open obligations summary 可以单独输出，供 host prompt 使用
```

## 12. v0.10 示例输出

```json
{
  "normMode": "shadow",
  "terminalVerdict": "complete",
  "shadowNorm": {
    "wouldBlockInBlockingMode": true,
    "missingBlockingObligations": [
      "final_answer_mentions_verification"
    ]
  }
}
```

在 blocking mode：

```json
{
  "normMode": "blocking",
  "terminalVerdict": "not_proven",
  "normVerdict": {
    "status": "not_proven",
    "missingBlockingObligations": [
      "final_answer_mentions_verification"
    ]
  }
}
```

## 13. v0.10 完成标准

```text
1. 同一 fixture 在 shadow / advisory / blocking 下能产生不同 verdict effect
2. shadow mode 可用于收集 norm gap，不破坏旧任务
3. blocking mode 严格阻止缺 proof 的 complete
4. open obligation summary 足够短，可作为 host prompt 片段
5. report 清楚解释：哪些问题只是 warning，哪些会阻断 complete
```

## 14. v0.10 的范围红线

不要做：

```text
复杂 token accounting dashboard
模型供应商缓存优化器
长期记忆系统
全自动上下文检索
```

先把 norm mode 和 open obligations summary 做稳。
