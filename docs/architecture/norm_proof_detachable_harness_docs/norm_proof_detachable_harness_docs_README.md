<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# Trusted Norm-Proof Completion Harness 文档包

这组文档的目标是把你的创新点从“可信任务完成型 agent”进一步收敛成一个**可拆卸、可迁移、可控 token 成本的 harness**。它可以先在你自己的项目中作为主 runtime 的可信层运行，也可以在后续迁移到 Pi、Codex、Claude Code、OpenAI Agents SDK 或其他通用 agent 产品之上。

核心判断：

```text
不要把创新点做成一个新的通用 coding agent。
要把它做成一个可拆卸的 Trusted Norm-Proof Completion Harness。

通用 agent 负责执行和生成；
你的 harness 负责定义完成语义、规范义务、证据权威、not-proven 纪律、reviewed apply、trace/replay、repair 和结果归约。
```

这延续了你已有的主线：terminal truth、task proof、missing proof => not-proven、reviewed apply、durable task state、SP057-SP064 路线。新的重点不是再叠加大段规范 prompt，而是把规范编译成 `proof obligations`，再由可验证证据关闭这些义务。

## 文件说明

| 文件 | 侧重点 |
|---|---|
| `01_core_answer.md` | 直接回答：是否应该做可拆卸 harness、如何搭载 Pi、DeepSeek 缓存是否算省 token。 |
| `02_external_landscape.md` | 近期官方资料、论文和产品趋势证据链。 |
| `03_detachable_harness_architecture.md` | 可拆卸 harness 的核心分层、边界、接口和 host adapter。 |
| `04_pi_and_host_adapters.md` | 具体如何接 Pi、Codex/Claude Code、OpenAI Agents SDK、MCP/A2A。 |
| `05_token_cache_strategy.md` | token 成本、DeepSeek V4 Pro cache、OpenAI Prompt Caching、cache-friendly prompt layout。 |
| `06_context_router_and_progressive_disclosure.md` | 不靠大 prompt 的上下文路由、按需加载、证据引用化、技能化。 |
| `07_norm_proof_runtime_spec.md` | Norm-Proof Completion 的 runtime 语义、状态机、Proof Obligation Ledger。 |
| `08_implementation_roadmap.md` | 从当前项目到可拆卸 harness 的阶段路线和验收标准。 |
| `09_token_budget_and_benchmark.md` | 成本预算、指标、基准测试和与普通 agent 的比较实验。 |
| `10_templates_and_schemas.md` | Harness Manifest、Task IR、Norm Pack、Evidence、Result Verdict 模板。 |
| `11_risks_and_scope_control.md` | 防止工程失控、规范过重、token 爆炸、LLM judge 越权。 |
| `12_source_index.md` | 官方资料、论文和标准索引。 |

## 最推荐阅读顺序

```text
README.md
→ 01_core_answer.md
→ 03_detachable_harness_architecture.md
→ 05_token_cache_strategy.md
→ 08_implementation_roadmap.md
→ 10_templates_and_schemas.md
```

## 一句话版本

```text
你的创新点不应该绑定在某一个 agent 产品上，而应该变成一个 detachable completion harness：
它把领域规范编译成 proof obligations，用 terminal evidence 关闭义务，用 not-proven 防止假成功，并用 cache-aware context router 控制 token 成本。
```

## 最小可行版本

第一版不要做全领域、全自动、多 agent、复杂 UI。只做：

```text
1. Headless Truth Kernel API
2. Proof Obligation Ledger
3. Software Norm Pack v0
4. Data Analysis Norm Pack v0
5. Host Adapter: local CLI + Pi shadow adapter
6. Cache-aware Context Router
7. Shadow / advisory / blocking 三档执行模式
```

完成这 7 件事，你的创新点就从“项目内部能力”变成“可迁移资产”。
