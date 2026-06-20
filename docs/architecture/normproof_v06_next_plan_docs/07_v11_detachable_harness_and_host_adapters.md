# 07. v0.11：可拆卸 Harness 与 Host Adapter 策略

## 1. v0.11 的一句话目标

v0.11 才开始认真考虑 Pi / Codex / Claude Code 等宿主适配。

目标不是让 NormProof 变成另一个 agent，而是：

> 让 NormProof 成为任何 host agent 都可以调用的 detachable completion proof harness。

## 2. 为什么不应该 v0.7 就接 Pi

现在最重要的核心还没完全稳定：

```text
Norm Engine
Evidence Binding
Verdict Aggregation
Repair Plan
Norm Modes
```

如果过早接 Pi，会被以下问题拖走：

```text
session tree
tool feedback streaming
host state serialization
adapter compatibility
provider-specific trace format
workspace isolation
```

这些都重要，但不是 v0.7 的核心创新。

## 3. Detachable Harness 的输入输出契约

NormProof 应该提供稳定 CLI / JSON I/O。

### init

```bash
normproof run:init --workspace <workspace> --task "..." --norm software-completion-v0
```

输出：

```text
<runDir>/task.json
<runDir>/run-metadata.json
```

### capture before / after

```bash
normproof capture:before <runDir> --workspace <workspace>
normproof capture:after <runDir> --workspace <workspace>
```

### verify

```bash
normproof verify:manifest <runDir> --workspace <workspace>
```

### check

```bash
normproof check-run <runDir> --workspace <workspace> --norm-mode blocking
```

输出：

```text
verdict.json
ledger.json
report.md
repair-plan.json
```

## 4. Host Adapter 只负责转换，不负责判定

Pi / Codex / Claude Code adapter 的职责：

```text
1. 把 host task 映射到 task.json
2. 在 host 执行前调用 capture:before
3. 在 host 执行后调用 capture:after
4. 收集 host final answer
5. 调用 verify / check-run
6. 把 report / repair-plan 返回 host
```

Adapter 不允许：

```text
1. 直接修改 terminal verdict
2. 直接关闭 obligations
3. 把 host 状态当作 terminal evidence
4. 跳过 Truth Kernel
5. 把 report 文本当作 proof
```

## 5. Pi Sidecar 形态

推荐最早做 sidecar，而不是深度 fork Pi。

```text
Pi agent runtime
  ↓
performs task
  ↓
NormProof sidecar captures evidence
  ↓
NormProof check-run
  ↓
Pi receives verdict / repair-plan
```

好处：

```text
1. 不破坏 Pi 内部 harness
2. 保留 NormProof 可拆卸性
3. 方便以后换宿主
4. 可以独立测试 NormProof
```

## 6. Adapter API 建议

定义一个最小 Host Completion Contract：

```json
{
  "host": {
    "name": "pi",
    "version": "unknown"
  },
  "task": {
    "id": "task-001",
    "goal": "Add comments feature",
    "workspace": "/repo",
    "allowsMutation": true
  },
  "hostFinalAnswer": {
    "path": "evidence/host-final-answer.md"
  },
  "hostTrace": {
    "path": "evidence/host-trace.jsonl",
    "optional": true
  }
}
```

NormProof 只把它当输入，不信任其中的 success claim。

## 7. Host Feedback Contract

NormProof 返回给 host：

```json
{
  "terminalVerdict": "not_proven",
  "summary": "Verification evidence is missing.",
  "openBlockingObligations": [
    {
      "id": "verification_passed_if_required",
      "nextEvidenceNeeded": ["verification_exit_code"]
    }
  ],
  "repairPlanPath": "repair-plan.json",
  "reportPath": "report.md"
}
```

Host 可以基于这个继续执行，但不能改 verdict。

## 8. v0.11 必须完成的内容

```text
1. 稳定 CLI contract
2. 稳定 JSON I/O contract
3. host final answer 标准 evidence 路径
4. open obligations summary 输出
5. repair-plan.json 可供 host 读取
6. adapter fixture：模拟 host 执行后调用 NormProof
7. sidecar 模式文档
```

## 9. v0.11 不做什么

```text
1. 不深度改 Pi 内核
2. 不追 Pi 的完整 session tree
3. 不做多 host 同时支持
4. 不让 host provider status 决定 completion
5. 不做复杂 RPC 服务
```

第一版只做一个 mock-host adapter 即可。

完成后再选一个真实宿主。

## 10. 长期 adapter 分层

后续可以按层扩展：

```text
Level 0: manual CLI
Level 1: mock host adapter
Level 2: local coding agent adapter
Level 3: Pi sidecar adapter
Level 4: IDE / CI integration
Level 5: multi-agent / distributed run
```

不要跳级。

## 11. 可拆卸 harness 的判定标准

如果满足以下条件，才算 detachable：

```text
1. 不依赖特定 host 内部状态
2. 输入输出通过文件 / JSON / CLI 完成
3. host 可以替换，NormProof core 不改
4. verdict 只由 NormProof core 归约
5. evidence 文件路径和 authority 独立于 host
6. adapter 失败不会污染 ledger / verdict
```

## 12. 与当前项目的关系

v0.11 不是抛弃当前 NormProof，而是把它封装成可挂载部件：

```text
当前 NormProof core
  ↓
稳定 CLI / JSON contract
  ↓
mock adapter
  ↓
Pi sidecar / external agent adapter
```

这能避免：

```text
原项目 agent 能力不够 → 创新点随项目失败
```

因为 NormProof 最终可以挂载到更强宿主上。
