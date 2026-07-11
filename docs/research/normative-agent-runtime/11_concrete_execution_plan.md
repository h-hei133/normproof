# 11｜具体执行路线：避免庞大工程拖垮项目

> 版本：2026-06-06  
> 用途：把“规范驱动 Agent”拆成可以逐步完成的工程路线。  
> 核心原则：先做最小闭环，不做万能 Agent；先做规范审查器，不做全自动执行器；先做可验证内核，不急于铺开所有领域。

---

## 0. 总判断

这个项目不能从“我要覆盖软件、科研、生物、物理、数学、绘图、视频、建模、论文写作”开始做。这样会立即陷入无限需求。

正确起点应该是：

> 做一个 **Norm Kernel**，证明同一个规范运行时可以挂载不同领域的 Norm Pack。

第一版不要证明“我能完成所有任务”，而要证明：

1. 我能把模糊任务变成结构化任务；
2. 我能为任务选择领域规范包；
3. 我能生成或检查必要规范产物；
4. 我能用 Gate 发现普通 Agent 容易遗漏的隐形问题；
5. 我能把审查反馈沉淀为可复用规范。

这五件事构成项目最小闭环。

---

## 1. 最小闭环

```text
用户任务
  ↓
Task IR 任务结构化
  ↓
Norm Pack Selection 选择规范包
  ↓
Spec Workspace 生成任务工作区
  ↓
Gate Engine 检查规范产物
  ↓
Review Report 输出隐形问题
  ↓
Feedback-to-Norm 沉淀规则
```

第一版只做这个闭环。不要急着做多 Agent、GUI、浏览器自动化、复杂执行器、完整 IDE 插件。

---

## 2. 项目定位调整

### 2.1 不要定位成“比 Codex 更会写代码”

这会让你直接和通用 coding agent 竞争，胜算很低。

应该定位成：

> Codex、Claude Code、Cursor、普通 LLM Agent 的 **规范治理层**。

也就是说，别人负责生成，你负责：

- 结构化任务；
- 检查遗漏；
- 约束交付；
- 记录 trace；
- 沉淀团队规则；
- 跨领域挂载规范。

### 2.2 不要定位成“Spec Kit 替代品”

Spec Kit 更像 spec-first workflow。你的差异应该是：

```text
Spec Kit: 需求 → spec → plan → tasks → implement
你的项目: 任务 → Norm Pack → artifacts → gates → trace → review → learn
```

你不是只做计划，而是做规范运行时。

### 2.3 不要一开始做“全领域通吃”

第一版只选择三个领域：

1. 软件开发：验证工具成熟，容易做对比实验；
2. 数据分析：claim traceability、schema、复现性容易规范化；
3. 论文/科研写作：规范多，能体现非软件领域价值。

其他领域先只做 profile 草案，不做完整实现。

---

## 3. 推荐项目结构

```text
normative-agent-runtime/
  packages/
    core/                 # Task IR、Norm Pack loader、公共类型
    cli/                  # 命令行入口
    gate-engine/          # Gate 执行器
    trace-store/          # trace.jsonl / SQLite
    norm-pack-sdk/        # 规范包开发工具
    adapters/             # Codex/Claude/本地命令等适配器，后置
  norm-packs/
    core/
    software-engineering/
    data-analysis/
    paper-writing/
    drafts/
      formal-math/
      physics-simulation/
      biology-safe-research/
      visual-design/
      video-production/
      3d-modeling/
  examples/
    software-comment-feature/
    data-sales-report/
    paper-literature-review/
  evals/
    cases/
    baselines/
    results/
  docs/
```

第一版真正需要实现的是：

```text
packages/core
packages/cli
packages/gate-engine
packages/trace-store
norm-packs/core
norm-packs/software-engineering
norm-packs/data-analysis
norm-packs/paper-writing
examples/*
evals/*
```

---

## 4. 第一阶段：定义边界和评估集

### 目标

不要先写系统。先定义：你到底要证明什么。

### 要做的事

1. 收集 15-30 个任务案例；
2. 每个案例都要有“普通 Agent 容易遗漏的问题”；
3. 把这些问题分类成 gate 类型；
4. 为每个案例写 expected review。

### 案例组成

```text
software-engineering: 6-10 个
  - 新增 API 但未更新 OpenAPI
  - 改数据库但无 migration plan
  - bugfix 没有回归测试
  - controller 里堆业务逻辑
  - MVP 设计没有扩展点

data-analysis: 5-8 个
  - 图表结论不可追溯
  - 缺失值处理未说明
  - 描述性结论写成因果结论
  - 数据清洗过程不可复现
  - 报告没有数据字典

paper/research-writing: 5-8 个
  - claim 没有 citation 支撑
  - citation 只相关但不支持该 claim
  - 缺少 limitations
  - 缺少方法边界
  - 摘要过度宣称 novelty
```

### 交付物

```text
evals/cases/software/*.yaml
evals/cases/data-analysis/*.yaml
evals/cases/paper-writing/*.yaml
evals/expected_reviews/*.yaml
```

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| 案例太大 | 每个案例都变成完整项目 | 每个案例只验证 1-3 个隐形问题 |
| 案例太主观 | 很难判断 Agent 是否做错 | 优先选择可被 artifact/gate 验证的问题 |
| 覆盖面焦虑 | 想一次覆盖所有领域 | 只做 3 个主领域，其他领域放 drafts |
| 评估标准模糊 | 说不清成功 | 每个案例必须有 expected gate failures |

### 完成标准

能回答：

> 普通 Agent 在这些任务里会漏掉什么？我的系统能不能稳定指出这些遗漏？

---

## 5. 第二阶段：实现 Task IR 和 Norm Pack 格式

### 目标

把用户任务变成统一结构，让不同领域任务都进入同一个入口。

### 最小 Task IR

```yaml
task_id: string
user_goal: string
domain: software-engineering | data-analysis | paper-writing | unknown
subtype: string
risk_level: low | medium | high | critical
scope:
  includes: []
  excludes: []
success_criteria: []
inputs: []
selected_norm_packs: []
```

### 最小 Norm Pack

```yaml
id: data-analysis
version: 0.1.0
required_artifacts:
  - task.yaml
  - assumptions.md
  - data_dictionary.yaml
  - cleaning_log.md
  - claim_map.yaml
required_gates:
  - task_schema_valid
  - required_artifacts
  - claim_traceability
  - reproducibility_declared
risk_signals:
  high:
    - medical_data
    - personal_data
    - financial_decision_support
```

### 交付物

```text
schemas/task.schema.json
schemas/norm_pack.schema.json
norm-packs/core/profile.yaml
norm-packs/software-engineering/profile.yaml
norm-packs/data-analysis/profile.yaml
norm-packs/paper-writing/profile.yaml
```

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| schema 设计过大 | 字段越来越多 | 只保留跨领域公共字段；领域字段放 Norm Pack |
| LLM 分类不稳定 | 同一任务多次分类不同 | 分类结果必须通过 schema；允许人工 override |
| 领域边界不清 | 科研写作 vs 论文写作混在一起 | 第一版允许多 Norm Pack 叠加，不强求唯一领域 |
| 规范包变成文档堆 | 只有说明，没有 gate | 每个 Norm Pack 至少有 3 个可执行 gate |

### 完成标准

运行：

```bash
norm-agent classify "帮我分析 sales.csv 并输出业务报告"
```

得到合法的 `task.yaml`，并能解释选择了哪些 Norm Pack。

---

## 6. 第三阶段：Spec Workspace Compiler

### 目标

为每个任务生成固定工作区。不要让任务只存在于聊天上下文里。

### 目录结构

```text
.agent/runs/<task-id>/
  task.yaml
  spec.md
  assumptions.md
  plan.md
  gates.yaml
  artifacts/
  trace.jsonl
  reviews/
```

### 命令

```bash
norm-agent create-task --from task.yaml
norm-agent init-task "给任务管理系统增加评论功能"
```

### 生成规则

- `task.yaml` 必须结构化；
- `assumptions.md` 必须列出默认假设；
- `spec.md` 必须包含 scope、non-goals、success criteria；
- `gates.yaml` 来自所选 Norm Pack；
- 所有生成动作写入 trace。

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| 工作区文件太多 | 用户觉得麻烦 | 第一版只强制 4 个文件：task/spec/assumptions/gates |
| 用户不想写 spec | 觉得比直接问 Agent 慢 | 允许 Agent 生成初稿，但必须可编辑、可检查 |
| 文件内容空洞 | 看似生成了文件，实际没价值 | Gate 检查最小字段和空内容 |
| 上下文压力仍然存在 | 所有文档都塞给模型 | 每次只加载当前 gate 需要的 artifact |

### 完成标准

任何任务都能生成一个可检查、可追踪、可恢复的工作区。

---

## 7. 第四阶段：Gate Engine v0

### 目标

先做确定性 gate，少做 LLM judge。

### Gate 类型优先级

第一批只做：

```text
artifact_exists       # 文件是否存在
schema_valid          # YAML/JSON 是否符合 schema
field_non_empty       # 关键字段是否为空
checklist_complete    # checklist 是否完成
command_passed        # 指定命令是否通过
human_review_required # 是否需要人工审查
```

第二批再做：

```text
claim_traceability
contract_updated
regression_test_added
migration_plan_exists
citation_support_check
```

LLM judge 第一版只能作为 warning，不作为 hard fail。

### 命令

```bash
norm-agent check .agent/runs/task_001
```

输出：

```text
PASS task_schema_valid
PASS assumptions_exists
FAIL claim_map_exists
WARN high_risk_requires_human_review
```

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| Gate 太弱 | 只能检查文件存在 | 先接受，因为这是 v0；随后加入领域 verifier |
| Gate 太强 | 误伤合理设计 | 支持 override，但必须写 reason 并进入 trace |
| LLM judge 不稳定 | 每次判断不同 | LLM judge 不做硬门禁，只给建议 |
| 领域规则争议 | 不同团队规范不同 | Norm Pack 支持 project override |

### 完成标准

Gate 能阻断明显不完整的交付，并生成结构化结果。

---

## 8. 第五阶段：Norm Reviewer

### 目标

先做审查器，而不是自动执行器。

### 输入

```text
用户任务
现有文件 / 报告 / diff
Norm Pack
```

### 输出

```yaml
review:
  summary: string
  gate_results: []
  hidden_bug_risks: []
  missing_artifacts: []
  recommended_next_actions: []
```

### 命令

```bash
norm-agent review --domain software-engineering --diff patch.diff
norm-agent review --domain data-analysis --input report.md --data sales.csv
norm-agent review --domain paper-writing --input draft.md
```

### 为什么这是关键产品形态

因为它可以直接接在 Codex、Claude Code、Cursor 之后使用。用户用任何工具生成结果，你来审查规范问题。

这能避开“我要比通用 Agent 更强”的竞争，转而成为“通用 Agent 的审查与治理层”。

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| 用户觉得只是 lint | 输出太浅 | Review 必须解释长期维护风险，而不只是格式错误 |
| 没有输入 diff | 只能看最终文件 | 支持两种模式：artifact review 和 diff review |
| false positive | 报了一堆不重要问题 | severity 分级：error/warn/info |
| 缺少说服力 | 用户不相信你的判断 | 每条问题必须带 evidence 和 fix hint |

### 完成标准

对 15-30 个评估案例，能稳定指出 expected gate failures。

---

## 9. 第六阶段：Trace Store v0

### 目标

让每次任务可追踪、可回放、可复盘。

### 最小 trace 事件

```jsonl
{"event":"task_created","task_id":"..."}
{"event":"norm_pack_selected","packs":["core","data-analysis"]}
{"event":"artifact_written","path":"spec.md"}
{"event":"gate_result","gate":"claim_map_exists","status":"fail"}
{"event":"review_generated","review_id":"..."}
{"event":"override_used","gate":"...","reason":"..."}
```

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| trace 做得太复杂 | 变成可观测性大工程 | 第一版只用 JSONL，不做 UI |
| 记录敏感内容 | 可能泄露数据 | trace 默认记录 hash、路径和摘要，不记录原始敏感数据 |
| 用户不看 trace | 价值不明显 | trace 先服务调试和学习，不急着做前端展示 |

### 完成标准

每次 review/check 都能追溯到 task、norm pack、gate 和 artifact。

---

## 10. 第七阶段：Feedback-to-Norm

### 目标

把一次性人工反馈变成长期规范资产。

### 输入

```text
review comment
human correction
failed case
```

### 输出类型

```yaml
feedback_type:
  - one_time_fix
  - project_rule
  - domain_rule
  - new_gate
  - new_example
  - new_eval_case
  - new_human_review_condition
```

### 命令

```bash
norm-agent learn --from reviews/review_001.md
```

### 生成建议

```text
建议添加到 .agent/constitution.md
建议添加到 norm-packs/software-engineering/gates/api_contract.yaml
建议新增 eval case
建议新增 checklist item
```

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| 自动学习污染规范 | 一次性意见变成永久规则 | 所有 learn 结果默认是 proposal，需要人工确认 |
| 规范越来越多 | gate 越来越烦 | 每条规则必须有 scope、severity、expiry/版本 |
| 反馈难分类 | LLM 判断不稳定 | 允许人工选择反馈类型 |

### 完成标准

用户的一条 review 能变成可审查的规范补丁，而不是留在聊天记录里。

---

## 11. 第八阶段：受控执行器

### 目标

等 review/check 稳定后，再让 Agent 执行。

### 不要直接做“全自动 Agent”

先做三种执行模式：

```text
plan-only      只生成 plan，不改文件
review-only    只审查输入，不改文件
assist-run     调用外部 agent 或命令，但所有写操作进入 trace
```

### 执行器接口

```yaml
executor:
  id: codex-cli
  capabilities:
    - read_project
    - propose_patch
    - run_tests
  risk_level: medium
  requires_workspace: true
  requires_gate_before_run: true
  requires_gate_after_run: true
```

### 可能出现的问题

| 问题 | 表现 | 处理方式 |
|---|---|---|
| 适配 Codex/Claude 太麻烦 | 外部工具接口变化 | 先用 patch/diff 文件作为通用边界 |
| Agent 乱改文件 | diff 很大、不可审查 | 限制每次 task 的 touched files 和 max diff size |
| 执行失败难恢复 | 工具中断 | 所有阶段写 trace，失败后从 workspace 继续 |
| 责任边界混乱 | 不知道错在模型还是 gate | trace 记录 executor、inputs、gate results |

### 完成标准

系统能在执行前后做 gate，而不是只在最后看结果。

---

## 12. 第九阶段：三领域 Demo

### Demo 1：软件开发

任务：给任务管理系统增加评论功能。

必须产生：

```text
spec.md
assumptions.md
impact_analysis.yaml
openapi.patch.yaml
migration_plan.md
test_plan.md
review.yaml
```

关键 gate：

```text
API changed → OpenAPI updated
DB changed → migration plan exists
New behavior → tests planned/added
Bugfix → regression test required
```

### Demo 2：数据分析

任务：分析销售数据并输出趋势报告。

必须产生：

```text
data_dictionary.yaml
cleaning_log.md
claim_map.yaml
report.md
reproducibility.md
review.yaml
```

关键 gate：

```text
schema declared
missing value policy exists
chart claims traceable
no unsupported causal claim
```

### Demo 3：论文/科研写作

任务：审查一段论文草稿或生成 literature review plan。

必须产生：

```text
research_question.md
claim_evidence_map.yaml
citation_table.yaml
limitations.md
reporting_checklist.md
review.yaml
```

关键 gate：

```text
core claims have evidence
limitations present
citation supports claim
novelty claim not overstated
```

### 完成标准

三个 demo 使用同一个 core runtime，只替换 Norm Pack。

---

## 13. 什么时候再扩展到其他领域

不要按兴趣扩展，要按矩阵扩展。

| 领域 | 适合加入时机 | 原因 |
|---|---|---|
| 数学证明 | Gate Engine 稳定后 | 可接 Lean 等形式化验证，pass/fail 清晰 |
| 物理/仿真 | Data Pack 稳定后 | 单位、参数、实验配置、不确定度可以规范化 |
| 视觉设计 | Artifact/asset manifest 稳定后 | 需要素材、版权、风格、交付规格管理 |
| 视频制作 | 视觉设计之后 | 分镜、素材、字幕、版权、输出格式可规范化 |
| 3D 建模 | asset manifest 稳定后 | 单位、拓扑、材质、版权、文件格式可 gate 化 |
| 生物/医学 | 安全治理成熟后 | 高风险，需要人审、合规、安全边界 |

### 原则

每加入一个领域，必须满足：

1. 有明确 artifact；
2. 有至少 3 个可执行 gate；
3. 有 3-5 个评估案例；
4. 有风险边界；
5. 不依赖长 prompt 才能工作。

---

## 14. 防止项目遥遥无期的硬规则

### Rule 1：每个阶段都必须有可运行命令

不要只写架构文档。

每个阶段结束都应该能运行一个命令：

```bash
norm-agent classify ...
norm-agent create-task ...
norm-agent check ...
norm-agent review ...
norm-agent learn ...
```

### Rule 2：LLM 不做第一版硬门禁

LLM 可以解释、补全、归纳，但不要让它决定 pass/fail。

第一版 hard gate 尽量来自：

```text
schema
文件存在
字段非空
命令执行结果
测试结果
人工确认
```

### Rule 3：先做文件系统，不做数据库平台

第一版使用：

```text
Markdown + YAML + JSONL
```

不要先做 SaaS、账号体系、协作权限、复杂 UI。

### Rule 4：先做审查器，不做全自动执行器

Review layer 价值更快出现，也更容易和现有 Agent 产品共存。

### Rule 5：Norm Pack 必须小

每个 Norm Pack 第一版只允许：

```text
5 个 required artifacts
5 个 gates
5 个 example cases
1 个 review checklist
```

超过就拆版本。

### Rule 6：每个领域必须有退出条件

如果某领域的 gate 只能靠主观判断，就先降级为 checklist，不进入 hard gate。

### Rule 7：把通用 Agent 当插件，不当敌人

你的系统可以调用 Codex/Claude/Cursor 的结果，也可以只审查它们的 diff。

---

## 15. 技术实现建议

### 语言选择

优先建议 Python 做第一版，因为数据分析、科研、验证脚本生态更顺。

最小依赖：

```text
pydantic / jsonschema
pyyaml
typer
rich
sqlite 或 jsonl
```

后续如果要做 VS Code 插件或前端，再增加 TypeScript 包。

### 模块边界

```text
core:       不依赖具体领域
packs:      只声明领域规范
gates:      执行检查
reviewer:   汇总 gate + LLM explanation
trace:      记录事件
adapters:   对接外部 agent，后置
```

### 第一版数据模型

```text
Task
NormPack
Artifact
Gate
GateResult
Review
TraceEvent
FeedbackProposal
```

---

## 16. 成功指标

不要用“自动完成任务数量”作为早期指标。

更合适的指标是：

```text
expected gate failure recall
false positive rate
artifact completeness
human review issue reduction
cross-model output stability
feedback-to-rule conversion rate
```

通俗地说：

1. 能不能发现该发现的问题；
2. 会不会报太多废话；
3. 产物是不是更完整；
4. 人类 review 是否更省力；
5. 不同模型接入后结果是否更稳定；
6. 人类反馈是否能变成下次可执行规则。

---

## 17. 最推荐的实际执行顺序

```text
1. 定义 15-30 个评估案例
2. 写 Task IR schema
3. 写 Norm Pack schema
4. 写 core/software/data/paper 三个 Norm Pack v0
5. 实现 create-task
6. 实现 check
7. 实现 review
8. 实现 trace.jsonl
9. 跑三领域 demo
10. 与普通 Agent 输出对比
11. 实现 learn proposal
12. 再考虑 executor/adapters
```

其中第 1-8 步就是最小产品。第 9-11 步是证明差异化。第 12 步以后才是自动执行。

---

## 18. 一句话战略

先不要做“能完成所有领域任务的 Agent”。

先做：

> 一个能把不同领域任务放进同一套规范工作区，并用领域 Norm Pack 检查隐形问题的 Runtime。

这件事做成后，你才有资格逐步扩展到科研、生物、物理、数学、绘图、视频、建模和论文写作。
