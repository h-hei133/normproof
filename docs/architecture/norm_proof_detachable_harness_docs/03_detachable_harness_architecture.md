<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 03. 可拆卸 harness 架构：把创新点从项目内部能力抽象成 portable completion layer

## 1. 核心原则

你的 harness 应该遵循四条原则：

```text
1. Host-neutral：不依赖某个 agent loop。
2. Evidence-owned verdict：host 的状态不能直接宣称 complete。
3. Obligation-first：runtime 围绕关闭 proof obligations，而不是围绕漂亮计划。
4. Token-aware：默认只加载当前任务需要的最小规范和证据摘要。
```

## 2. 总体分层

```text
┌─────────────────────────────────────────────────────┐
│ Host Agent                                           │
│ Pi / Codex / Claude Code / OpenAI Agents SDK / 自研   │
└───────────────────────┬─────────────────────────────┘
                        │ Harness Events
                        ▼
┌─────────────────────────────────────────────────────┐
│ Host Adapter Layer                                   │
│ normalize events, tools, writes, artifacts, sessions │
└───────────────────────┬─────────────────────────────┘
                        ▼
┌─────────────────────────────────────────────────────┐
│ Norm-Proof Harness Core                              │
│ Truth Kernel / Norm Engine / Evidence / Result       │
└───────────────────────┬─────────────────────────────┘
                        ▼
┌─────────────────────────────────────────────────────┐
│ Verifier & Policy Layer                              │
│ tests, schemas, OPA, static checks, claim binding     │
└───────────────────────┬─────────────────────────────┘
                        ▼
┌─────────────────────────────────────────────────────┐
│ Trace / Evidence / Artifact Store                    │
│ JSONL, sqlite, filesystem, provenance graph later     │
└─────────────────────────────────────────────────────┘
```

## 3. Harness Core 模块

### 3.1 Truth Kernel

职责：

```text
- 维护 terminal truth。
- 判定 evidence 是否有权关闭 obligation。
- 防止 provider/tool/artifact/surface/replay/catalog 越权宣称 success。
- 缺 proof 时输出 not-proven。
- 归约最终 terminal verdict。
```

Truth Kernel 不知道 host 是 Pi 还是你的自研 runtime，也不应该知道任务是软件开发还是数据分析。它只处理：

```text
obligation
required evidence
evidence authority
closure predicate
result verdict
```

### 3.2 Norm Engine

职责：

```text
- 根据 Task IR 选择 Norm Pack。
- 把 Norm Pack + task context 编译成 Proof Obligations。
- 维护 Obligation Ledger。
- 把 open / failed / not_proven obligations 交给 runtime repair。
- 把 norm verdict 输入 Truth Kernel。
```

### 3.3 Evidence Store

Evidence 不能只是日志字符串。它应该有权威等级：

```text
A0 direct verifier evidence
A1 deterministic tool evidence
A2 human-authorized evidence
A3 structured LLM-assisted evidence
A4 unstructured provider claim
```

规则：

```text
blocking obligation 默认只能被 A0/A1/A2 关闭。
A3 可以辅助生成候选 evidence、claim extraction、repair proposal。
A4 不能关闭 obligation。
```

### 3.4 Context Router

职责：

```text
- 不把全部 Norm Pack 塞进 prompt。
- 只把 current task、open obligations、必要 schema、必要 evidence summary 传给模型。
- 维护 stable prefix，提高 prompt cache 命中率。
- 把大证据放在 store 中，用 evidence_ref 引用。
```

### 3.5 Verifier Registry

Verifier 是 harness 的硬能力，不能全部交给 LLM judge。

```text
software: tests, typecheck, lint, diff classifier, OpenAPI check, migration check
数据分析: schema check, notebook rerun, claim-data binding, missing value policy
论文写作: claim inventory, citation binding, limitation check, unsupported claim detection
通用: artifact exists, schema valid, field non-empty, redaction, trace completeness
```

## 4. Host Adapter 协议

每个 host adapter 只需要实现事件转换：

```ts
type HarnessEvent =
  | { type: 'task.created'; task: TaskIR }
  | { type: 'model.observation'; contentRef: string }
  | { type: 'tool.call.requested'; tool: string; inputRef: string }
  | { type: 'tool.call.completed'; tool: string; outputRef: string; exitCode?: number }
  | { type: 'write.proposed'; patchRef: string; files: string[] }
  | { type: 'write.applied'; patchRef: string; files: string[] }
  | { type: 'artifact.created'; artifactRef: string; artifactType: string }
  | { type: 'verifier.completed'; verifier: string; resultRef: string }
  | { type: 'host.claimed.complete'; answerRef: string }
  | { type: 'session.compacted'; summaryRef: string }
  | { type: 'session.resumed'; stateRef: string }
```

Host adapter 不负责最终 verdict。它只报告事件。

## 5. 三种部署形态

### 5.1 Sidecar Mode

最小可行，适合早期：

```text
host agent 正常运行
harness 读取 diff / logs / artifacts / test results
生成 shadow norm report
不阻断 host
```

优点：不破坏现有项目，不需要接管 agent loop。

### 5.2 Advisory Mode

中期：

```text
pre-write / post-write / final-answer 前做检查
发现 blocking obligation 缺失时提示修复
host 可以继续，但 result 会显示 not-proven / warning
```

优点：开始影响行为，但不强行拦截全部任务。

### 5.3 Blocking Mode

成熟期：

```text
缺 blocking evidence 时不能 complete
高风险操作需要 reviewed apply / human approval
final result 由 Truth Kernel 归约
```

优点：形成真正可信完成语义。

## 6. 插拔点设计

```text
pre_task       classify task, choose norm packs
pre_plan       compile obligations
pre_action     check action authority and intended obligation closure
post_tool      bind deterministic evidence
pre_write      dry-run + review authority
post_write     changed-artifact accounting
post_verify    close obligations or produce gaps
pre_result     prevent false complete
post_result    trace/export/benchmark
```

## 7. 最小 API

```ts
interface NormProofHarness {
  initTask(input: InitTaskInput): TaskHandle;
  compileObligations(taskId: string): ObligationLedger;
  ingestEvent(taskId: string, event: HarnessEvent): void;
  requestActionGuidance(taskId: string): ActionGuidance;
  bindEvidence(taskId: string, evidence: Evidence): EvidenceRef;
  verify(taskId: string, scope?: VerifyScope): VerificationReport;
  proposeRepair(taskId: string): RepairPlan;
  finalize(taskId: string): ResultVerdict;
}
```

## 8. 为什么它是可拆卸的

因为核心只依赖统一事件和 artifact/evidence refs：

```text
Pi 的 write/edit/bash 事件 → HarnessEvent
Codex 的 patch/test/report → HarnessEvent
Claude Code 的 tool output → HarnessEvent
OpenAI Agents SDK 的 tracing/state/tool events → HarnessEvent
自研 runtime 的 QueryEngine events → HarnessEvent
```

只要 adapter 做得好，核心不变。

## 9. 迁移策略

```text
当前项目内部模块
  ↓ 提取接口
Truth Kernel / Evidence Store / Result Verdict
  ↓ 新增 Norm Engine
Proof Obligation Ledger
  ↓ 包一层 CLI
normproof check / normproof finalize
  ↓ 接 host adapter
Pi sidecar / Pi extension / OpenAI Agents SDK adapter
  ↓ 扩 norm packs
software → data → paper → math → physics → visual → video → 3D → bio
```

## 10. 你现在最该拆出来的文件夹

```text
packages/
  normproof-core/
    truth-kernel/
    obligation-ledger/
    evidence-store/
    result-verdict/
  normproof-engine/
    norm-pack-loader/
    obligation-compiler/
    verifier-registry/
    context-router/
  normproof-adapters/
    local-cli/
    pi-sidecar/
    pi-extension/
    openai-agents/
    claude-code/
  norm-packs/
    core/
    software-development/
    data-analysis/
    paper-writing/
  cli/
    normproof
```

## Source notes

- Pi official site: https://pi.dev/
- Pi docs: https://pi.dev/docs/latest
- Pi AgentHarness docs: https://github.com/earendil-works/pi/blob/main/packages/agent/docs/agent-harness.md
- OpenAI Agents SDK: https://developers.openai.com/api/docs/guides/agents
- OpenAI Agents SDK Python docs: https://openai.github.io/openai-agents-python/
- OpenAI Structured Outputs: https://developers.openai.com/api/docs/guides/structured-outputs
