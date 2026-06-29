# 06｜MVP 与落地路线：从一个可用内核开始

> 版本：2026-06-06  
> 用途：把项目拆成可实现阶段，避免一开始就做“跨所有领域的万能 Agent”。

---

## 1. 产品北极星

你的产品最终不是“AI 助手”，而是：

> **一套面向专业工作的规范操作系统。它把不同领域的人类工作规范转化为 Agent 可执行、可验证、可审计、可演化的工作流。**

但 MVP 必须小。建议从三个最容易验证价值的领域开始：

1. **软件开发**：测试、API、架构规则、CI 工具成熟。
2. **数据分析**：schema、清洗、图表结论追踪、复现容易做成 gate。
3. **科研/论文写作**：规范多，用户痛点强，能体现跨领域差异。

生物、物理、数学、视频、建模等作为第二阶段 Norm Pack。

---

## 2. MVP 0：Norm Reviewer

### 目标

先不做自动执行，只做审查器：给定用户需求、已有产物或 diff，输出规范问题。

输入：

```text
task description
repo/file/data/report
optional diff
```

输出：

```yaml
review:
  task_completeness: warning
  missing_artifacts:
    - assumptions.md
  gate_failures:
    - id: api_contract_missing
      severity: error
      message: "新增接口但未更新 OpenAPI"
  recommendations:
    - "补充错误码设计"
    - "为 bugfix 添加回归测试"
```

### 为什么先做 Reviewer

- 不需要完全接管用户工具链；
- 容易接入 Codex/Claude Code 的输出；
- 可以快速证明“能发现通用 Agent 没发现的隐形问题”；
- 便于积累失败案例和 gate。

### 最小功能

```text
norm-agent review --domain software --diff ./patch.diff
norm-agent review --domain data-analysis --input report.md --data sales.csv
norm-agent review --domain paper-writing --input draft.md
```

---

## 3. MVP 1：Task IR + Norm Pack Format

### 目标

把用户任务结构化，并选择 Norm Pack。

```bash
norm-agent classify "帮我分析 sales.csv 并输出业务报告"
```

输出：

```yaml
task:
  domain: data-analysis
  subtype: exploratory-report
  risk_level: medium
  required_norm_packs:
    - core
    - data-analysis
  required_artifacts:
    - data_dictionary
    - cleaning_log
    - claim_map
```

### 需要实现

```text
schemas/task.schema.json
schemas/norm_profile.schema.json
norm-packs/core/profile.yaml
norm-packs/software/profile.yaml
norm-packs/data-analysis/profile.yaml
norm-packs/paper-writing/profile.yaml
```

### 成功标准

- 同一任务多次分类稳定；
- 不同模型输出的 task.yaml 都能通过 schema；
- 系统能解释为什么选择某个 Norm Pack。

---

## 4. MVP 2：Spec Workspace Compiler

### 目标

为每个任务生成规范工作区。

```text
.agent/runs/<task-id>/
  task.yaml
  spec.md
  assumptions.md
  plan.md
  gates.yaml
  artifacts/
  trace.jsonl
```

### CLI

```bash
norm-agent init-task "帮我做任务管理系统 MVP"
norm-agent plan .agent/runs/task_001
```

### 成功标准

- 每个任务都有固定结构；
- 产物缺失会被 gate 检出；
- 用户能在工作区中手动修改 spec，然后继续执行。

---

## 5. MVP 3：Gate Engine

### 目标

实现最小 Gate Engine：

```text
artifact_exists
schema_valid
checklist_complete
command_passed
human_review_required
```

### 示例

```bash
norm-agent check .agent/runs/task_001
```

输出：

```text
PASS task_schema_valid
PASS assumptions_exists
FAIL claim_map_exists
WARN human_review_required
```

### 成功标准

- gate 能阻断交付；
- gate 结果可写入 trace；
- gate 支持 domain pack 扩展。

---

## 6. MVP 4：受控执行器

### 目标

让 Agent 通过规范化工具执行，而不是直接自由操作。

工具示例：

```text
read_artifact
write_artifact
apply_patch
run_command
run_verifier
request_human_approval
```

每个工具要有：

```yaml
input_schema
output_schema
risk_level
side_effect
approval_required
audit_enabled
```

### 可接入方式

- MCP server；
- 本地 CLI wrapper；
- OpenAI Agents SDK tool；
- LangGraph node；
- VS Code/Codex/Claude Code 的外部命令。

### 成功标准

- 高风险操作需要审批；
- 所有写操作进入 trace；
- 工具失败有结构化错误结果。

---

## 7. MVP 5：数据分析与软件开发双领域演示

### Demo A：软件开发

用户：

> “给任务管理系统加评论功能。”

系统要求：

```text
spec.md
impact_analysis.yaml
openapi.patch.yaml
migration_plan.md
test_plan.md
```

Gate：

- API changed → OpenAPI updated；
- DB changed → migration plan exists；
- new behavior → tests added；
- public contract → contract test exists。

### Demo B：数据分析

用户：

> “分析销售数据，输出业务趋势报告。”

系统要求：

```text
data_dictionary.yaml
cleaning_log.md
claim_map.yaml
analysis.ipynb
report.md
```

Gate：

- schema declared；
- missing value policy exists；
- chart claim traceability；
- notebook replay passes；
- no unsupported causal claim。

这两个 demo 足以证明：**同一个 runtime 可以承载不同领域规范。**

---

## 8. 第二阶段：科研/论文 Norm Pack

### 目标

加入科研与论文写作场景。

支持任务：

```text
literature review
research proposal
paper outline
manuscript review
claim-citation check
reporting checklist check
```

Artifacts：

```text
research_question.md
literature_matrix.csv
claim_evidence_map.yaml
citation_table.bib
limitations.md
reporting_checklist.md
```

Gate：

- 是否选择正确报告规范；
- 每个核心 claim 是否有证据；
- citation 是否支持 claim；
- limitations 是否完整；
- CRediT/ethics/conflicts 是否声明。

参考：
- EQUATOR：https://www.equator-network.org/
- PRISMA：https://www.prisma-statement.org/
- ICMJE：https://icmje.org/recommendations/
- CRediT：https://credit.niso.org/

---

## 9. 第三阶段：高专业领域 Norm Pack

按风险和可验证性排序：

| 优先级 | 领域 | 原因 |
|---|---|---|
| P1 | 数学 formal proof | 可验证性强，Lean 可 pass/fail |
| P1 | 物理/仿真 | 单位、不确定度、配置复现容易规范化 |
| P2 | 3D 建模 | OpenUSD/Blender 资产结构清晰 |
| P2 | 视频制作 | 分镜、素材、输出规格容易 artifact 化 |
| P3 | 生物/医学 | 高风险，必须先做安全和审查框架 |

---

## 10. 推荐技术栈

```yaml
runtime:
  language: Python or TypeScript
  state_machine: LangGraph 或自研 DAG
  agent_sdk: OpenAI Agents SDK / Claude / model-agnostic wrapper

schema:
  python: Pydantic
  typescript: Zod
  interchange: JSON Schema

policy:
  opa: Rego
  static_analysis: Semgrep

software_verifiers:
  api: OpenAPI
  tests: pytest/vitest/jest
  architecture: custom rules / ArchUnit-like rules

data_verifiers:
  table_schema: Frictionless
  data_quality: Great Expectations
  provenance: W3C PROV / RO-Crate

trace:
  local: JSONL + SQLite
  standard: OpenTelemetry GenAI
  product: LangSmith or custom UI

packaging:
  norm_pack: folder + manifest + version
  distribution: Git repo / registry
```

---

## 11. 项目目录建议

```text
normative-agent-runtime/
  packages/
    runtime/
    cli/
    gate-engine/
    trace-store/
    norm-pack-sdk/
  norm-packs/
    core/
    software-engineering/
    data-analysis/
    paper-writing/
  examples/
    software-task-comment-feature/
    data-analysis-sales-report/
  evals/
    software/
    data-analysis/
    paper-writing/
  docs/
```

---

## 12. CLI 设计草案

```bash
# 初始化项目
norm-agent init

# 识别任务并生成 task.yaml
norm-agent classify "帮我分析 sales.csv 并输出报告"

# 创建任务工作区
norm-agent create-task --from task.yaml

# 生成计划
norm-agent plan .agent/runs/task_001

# 执行检查
norm-agent check .agent/runs/task_001

# 调用某个执行器
norm-agent run .agent/runs/task_001 --executor codex

# 查看 trace
norm-agent trace .agent/runs/task_001

# 从反馈生成规范补丁
norm-agent learn --from reviews/review_001.md
```

---

## 13. 12 个可交付里程碑

1. `task.schema.json`
2. `norm_profile.schema.json`
3. `core` Norm Pack
4. `software-engineering` Norm Pack
5. `data-analysis` Norm Pack
6. `paper-writing` Norm Pack
7. Task Classifier
8. Spec Workspace Compiler
9. Gate Engine v0
10. Trace Store v0
11. Two demo projects
12. Eval suite v0

---

## 14. 价值验证实验

### 实验一：同一任务，比较普通 Agent 与 Norm Runtime

任务：新增一个 API 功能。

比较：

- 是否更新 OpenAPI；
- 是否有 migration plan；
- 是否有回归测试；
- 是否记录非目标；
- 人类 review 发现的问题数量。

### 实验二：同一数据分析任务，比较普通 Agent 与 Norm Runtime

比较：

- 是否声明 schema；
- 是否记录清洗；
- 图表结论是否可追溯；
- notebook 是否可复现；
- 是否把相关写成因果。

### 实验三：跨模型稳定性

同一任务用不同模型执行，比较：

- gate pass rate；
- artifact completeness；
- norm drift；
- human correction cost。

---

## 15. MVP 成败判断

MVP 不以“能自动完成多少任务”为标准，而以：

```text
能否发现普通 Agent 容易漏掉的隐形问题
能否让交付物结构更稳定
能否降低人类 review 成本
能否把反馈沉淀为下一次可执行规则
```

这就是你与通用 Agent 产品的差异化。
