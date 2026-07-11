# 03｜核心架构：Normative Agent Runtime

> 版本：2026-06-06  
> 用途：把创新点从概念落成系统架构。这里的核心不是“让 Agent 更聪明”，而是让 Agent 的行动被领域规范、契约、验证器和人类审查共同约束。

---

## 1. 一句话定义

**Normative Agent Runtime** 是一个跨领域 Agent 执行层，它把用户任务转化为结构化任务规范，选择适用的领域 Norm Pack，生成必要产物，调用受控工具执行，并通过 gate、verifier、trace 和 feedback loop 保证任务可维护、可复现、可审计、可演化。

```text
User Intent
  ↓
Task Classifier
  ↓
Norm Pack Selector
  ↓
Spec / Artifact Compiler
  ↓
Context Router
  ↓
Planner + Impact Analyzer
  ↓
Policy / Contract / Safety Gates
  ↓
Controlled Executor
  ↓
Domain Verifier
  ↓
Trace / Replay / Review
  ↓
Feedback-to-Norm Learning Loop
```

---

## 2. 设计原则

### 原则一：Workflow 优先，Agent 自治按需使用

Anthropic 在 Building Effective Agents 中区分 workflow 与 agent：workflow 通过预定义路径编排 LLM 和工具，agent 则动态决定流程。你的系统应当默认使用 workflow，在确实需要探索时才允许 agent 自治。

这能降低隐形 bug：确定性强的环节由规则和工作流驱动，开放性强的环节才交给模型。

参考：
- Anthropic Building Effective Agents：https://www.anthropic.com/research/building-effective-agents

### 原则二：规范必须是 artifact，不只是 prompt

每个任务都要生成 artifact：

```text
spec.md
plan.md
tasks.md
assumptions.md
risk.md
contracts/
verifiers/
trace.jsonl
```

Prompt 可以引导，但不能作为唯一规范载体。

### 原则三：规范必须尽量可执行

自然语言规范要逐步转成：

- JSON Schema；
- OpenAPI；
- Rego/OPA policy；
- Semgrep rules；
- test cases；
- data expectations；
- proof obligations；
- workflow manifests；
- trace schemas。

参考：
- OpenAI Structured Outputs：https://developers.openai.com/api/docs/guides/structured-outputs
- JSON Schema：https://json-schema.org/specification
- OPA：https://www.openpolicyagent.org/docs

### 原则四：领域规范是插件，不是硬编码

跨领域系统不能把所有领域写死在一个 prompt。它需要 Norm Pack 插件机制：

```text
norm-packs/<domain>/profile.yaml
norm-packs/<domain>/schemas/*.json
norm-packs/<domain>/gates/*.rego
norm-packs/<domain>/verifiers/*.yaml
norm-packs/<domain>/checklists/*.md
norm-packs/<domain>/examples/*
```

### 原则五：每个结论都要能追溯到证据或验证器

Agent 输出不仅要“看起来合理”，还要有 evidence map：

```yaml
claim: "A 组转化率显著高于 B 组"
evidence:
  data_file: cleaned_events.parquet
  notebook_cell: analysis.ipynb#cell-18
  statistical_test: chi_square
  p_value: 0.021
  assumptions:
    - independent_observations
    - minimum_expected_count_met
```

---

## 3. 核心组件

## 3.1 Task Classifier

将用户输入映射为任务类型。

```yaml
task_type:
  domain: data-analysis
  subtype: exploratory-report
  risk_level: medium
  autonomy_level: assisted
  required_human_review: true
```

任务类型不只是标签，而决定：

- 需要哪些规范；
- 需要哪些产物；
- 哪些工具可用；
- 哪些 gate 必须通过；
- 哪些步骤需要人类审批。

---

## 3.2 Norm Pack Selector

根据任务类型选择规范包。

```yaml
selected_norm_packs:
  - core@0.1.0
  - data-analysis@0.2.0
  - research-reporting@0.1.0
```

选择依据：

- 用户任务；
- 文件类型；
- 项目目录；
- 组织规则；
- 风险等级；
- 法律/伦理约束；
- 目标产物。

---

## 3.3 Spec / Artifact Compiler

把任务编译成一个任务工作区。

```text
.agent/runs/2026-06-06-data-analysis-001/
  task.yaml
  spec.md
  assumptions.md
  plan.md
  gates.yaml
  artifacts/
  traces/
  reviews/
```

这个编译器的价值在于：同一个用户需求会稳定地产生相同类型的任务结构，从而减少模型差异造成的行为漂移。

---

## 3.4 Context Router

解决你担心的上下文压力。

不要把所有规范塞进 prompt，而是建立分层上下文：

```text
Global Constitution
Project Rules
Domain Norm Pack
Task Workspace
Current Artifact
Retrieved Evidence
```

Context Router 根据任务阶段加载最小必要上下文：

```yaml
stage: implementation
always_load:
  - task.yaml
  - active_norm_summary.md
  - gates.yaml
retrieve_on_demand:
  - prior_adrs
  - source_index
  - related_examples
  - failed_past_cases
forbid_by_default:
  - unrelated_full_docs
  - stale_run_traces
```

这比“长 prompt 一把梭”稳定。

---

## 3.5 Planner + Impact Analyzer

任何非微小任务都要先计划，再执行。

```yaml
impact_analysis:
  affected_artifacts:
    - src/modules/points/service.ts
    - openapi.yaml
    - migration/20260606_points.sql
  public_contract_changed: true
  data_changed: true
  backward_compatibility_risk: medium
  required_tests:
    - unit
    - integration
    - contract
  required_reviews:
    - architecture
    - security
```

对于非软件任务，也要有影响分析：

```yaml
impact_analysis:
  domain: paper-writing
  affected_sections:
    - methods
    - results
    - limitations
  evidence_required:
    - dataset_reference
    - statistical_output
    - citation_source
  reporting_guideline:
    - PRISMA_2020
```

---

## 3.6 Gate Engine

Gate Engine 是你的核心差异化。它把规范变成准入条件。

Gate 类型：

```text
Requirement Gate
Artifact Gate
Policy Gate
Contract Gate
Safety Gate
Reproducibility Gate
Domain Verification Gate
Trace Completeness Gate
```

Gate 判断可以来自：

- 规则引擎；
- schema validation；
- 静态分析；
- 测试；
- LLM judge；
- 人类审批；
- 外部工具。

重要原则：**能机器判断的不要交给 LLM，必须专家判断的不要假装自动化。**

---

## 3.7 Controlled Executor

Agent 不直接“随便改文件/调用工具”，而通过受控工具接口执行。

每个工具都有：

```yaml
tool:
  name: update_openapi_contract
  input_schema: schemas/openapi_patch.schema.json
  output_schema: schemas/tool_result.schema.json
  side_effect: writes_file
  risk_level: medium
  requires_approval: false
  allowed_domains:
    - software-engineering
  audit: true
```

MCP 的工具 schema 思路可以作为底层协议参考。

参考：
- MCP Tools Spec：https://modelcontextprotocol.io/specification/2025-11-25/server/tools

---

## 3.8 Domain Verifier

不同领域有不同验证器。

| 领域 | 验证器 |
|---|---|
| 软件 | typecheck、unit test、integration test、contract test、Semgrep、OPA、architecture test |
| 数据分析 | schema validation、Great Expectations、notebook replay、statistical assumption check |
| 科研 | reporting checklist、hypothesis/evidence map、experiment reproducibility package |
| 生物 | biorisk gate、IBC/human review marker、dual-use screening |
| 物理 | SI unit check、uncertainty reporting、V&V/VVUQ checklist |
| 数学 | Lean/Coq/Isabelle proof check、statement formalization review |
| 设计 | accessibility check、asset license check、brand consistency |
| 视频 | storyboard/shot list completeness、ACES/color pipeline、license/provenance |
| 3D | OpenUSD/Blender validation、scale/unit/material/asset dependency check |

---

## 3.9 Trace / Replay / Review

每次运行都要保存：

```yaml
run_trace:
  task_id: data_report_001
  model: gpt-x
  norm_packs:
    - data-analysis@0.2.0
  loaded_context:
    - task.yaml
    - profile_summary.md
  tools_called:
    - inspect_schema
    - run_notebook
    - validate_claim_map
  gates:
    schema_validation: pass
    missing_value_policy: pass
    chart_claim_traceability: fail_then_fixed
  human_reviews:
    - reviewer: human
      decision: approved
      note: "接受样本量限制说明"
```

OpenTelemetry GenAI semantic conventions、LangSmith、OpenAI Agents SDK tracing 都可以作为实现参考。

参考：
- OpenTelemetry GenAI：https://opentelemetry.io/docs/specs/semconv/gen-ai/
- LangSmith：https://docs.langchain.com/langsmith/home
- OpenAI Agents SDK tracing overview：https://github.com/openai/openai-agents-python/blob/main/docs/index.md

---

## 3.10 Feedback-to-Norm Learning Loop

人类反馈要被分类：

```yaml
feedback:
  text: "以后图表结论必须标注对应列名和过滤条件"
  classified_as:
    - domain_rule
    - verifier_gap
  proposed_patch:
    norm_pack: data-analysis
    file: gates/chart_claim_traceability.yaml
```

然后进入规范变更流程：

```text
feedback → candidate norm patch → regression examples → human approve → merge → future tasks inherit
```

---

## 4. 数据模型概念

### 4.1 NormProfile

```yaml
id: data-analysis
version: 0.2.0
applies_to:
  - csv_analysis
  - dashboard_report
  - exploratory_analysis
required_artifacts:
  - data_dictionary
  - cleaning_log
  - assumptions
  - claim_map
required_gates:
  - schema_validation
  - missing_value_policy
  - reproducibility
  - claim_traceability
risk_rules:
  high:
    - contains_personal_data
    - financial_decision_support
```

### 4.2 TaskSpec

```yaml
task_id: task_001
user_goal: "分析销售数据并输出趋势报告"
domain: data-analysis
scope:
  includes:
    - monthly_sales_trend
    - product_category_comparison
  excludes:
    - causal_claims
    - financial_advice
success_criteria:
  - "所有图表结论可追溯到数据列"
  - "清洗步骤可复现"
```

### 4.3 GateResult

```yaml
gate_id: claim_traceability
status: fail
reason: "图 3 的结论缺少对应过滤条件"
evidence:
  artifact: report.md
  location: "section 4.2"
required_fix:
  - "在 claim_map.yaml 中补充 figure_id=fig_3 的 source_columns 与 filters"
```

---

## 5. 与现有框架的关系

你的系统不是替代所有 Agent 框架，而是站在它们之上或旁边：

| 框架/产品 | 在你的系统中的角色 |
|---|---|
| Codex / Claude Code / Cursor | 执行器，可被 runtime 调用 |
| Spec Kit | 可作为软件领域 spec workflow 的参考或兼容层 |
| OpenAI Agents SDK | 可作为 agent orchestration + guardrails + tracing 实现底座 |
| LangGraph | 可作为状态机、checkpoint、human-in-loop 实现底座 |
| MCP | 工具接入协议 |
| A2A | 多 Agent 协作协议 |
| OPA/Semgrep/Great Expectations/Lean | 领域验证器或 gate backend |

---

## 6. 最小内核

第一版内核不需要万能，只需要四件事：

```text
1. Task IR
2. Norm Pack format
3. Gate Engine
4. Trace Store
```

有了这四件事，后续领域只是在加 Norm Pack 和 verifier。

---

## 7. 架构目标

最终的产品体验应该是：

```bash
norm-agent init
norm-agent classify "帮我写一个论文系统综述"
norm-agent plan --domain research-review
norm-agent run --executor codex
norm-agent check
norm-agent trace open
norm-agent learn --from-review reviews/pr-12.md
```

对用户来说，它像 Agent；对团队来说，它是规范系统；对企业来说，它是治理层；对研究者来说，它是可复现工作流。
