# 07｜Schema、模板与仓库结构草案

> 版本：2026-06-06  
> 用途：给出可以直接落地的文件结构、YAML/JSON Schema/Policy 示例。

---

## 1. 项目内 `.agent/` 目录

每个用户项目都可以有一个 `.agent/` 目录。

```text
.agent/
  constitution.md
  project.yaml
  norms/
    overrides.yaml
  runs/
    <task-id>/
      task.yaml
      spec.md
      assumptions.md
      plan.md
      gates.yaml
      artifacts/
      trace.jsonl
      reviews/
  memory/
    feedback_log.md
    learned_rules.yaml
```

### `.agent/constitution.md`

```markdown
# Project Constitution

## General
- All non-trivial tasks must declare scope and non-goals.
- All assumptions must be visible.
- High-risk changes require human review.

## Software
- Public API changes require OpenAPI updates.
- Bug fixes require regression tests.
- Database changes require migration notes.

## Data
- Data analyses require schema declaration.
- Chart claims must be traceable to source columns.
```

---

## 2. Norm Pack 目录结构

```text
norm-packs/data-analysis/
  profile.yaml
  sources.md
  schemas/
    task.schema.json
    data_dictionary.schema.json
    claim_map.schema.json
  gates/
    required_artifacts.yaml
    missing_value_policy.yaml
    chart_claim_traceability.yaml
  verifiers/
    check_claim_map.py
    replay_notebook.py
  checklists/
    analysis_review.md
  examples/
    good/
    bad/
```

---

## 3. `profile.yaml` 示例

```yaml
id: data-analysis
version: 0.2.0
display_name: Data Analysis Norm Pack
applies_to:
  - exploratory_analysis
  - dashboard_report
  - business_report
required_artifacts:
  - task.yaml
  - data_dictionary.yaml
  - cleaning_log.md
  - assumptions.md
  - claim_map.yaml
  - report.md
required_gates:
  - data_schema_declared
  - missing_value_policy
  - chart_claim_traceability
  - reproducibility
risk_signals:
  high:
    - personal_data
    - medical_data
    - financial_decision_support
    - legal_decision_support
human_review:
  required_when:
    - risk_level >= high
    - contains_personal_data == true
```

---

## 4. `task.yaml` 示例

```yaml
task_id: data_sales_report_001
created_at: 2026-06-06T00:00:00+09:00
user_goal: "分析 sales.csv 并输出业务趋势报告"
domain: data-analysis
subtype: exploratory_report
risk_level: medium
scope:
  includes:
    - monthly_trend
    - category_comparison
    - regional_breakdown
  excludes:
    - causal_inference
    - financial_advice
inputs:
  files:
    - path: data/sales.csv
      type: tabular
success_criteria:
  - "所有图表结论可追溯到数据列和过滤条件"
  - "缺失值处理策略清晰"
  - "分析流程可复现"
selected_norm_packs:
  - core@0.1.0
  - data-analysis@0.2.0
```

---

## 5. `claim_map.yaml` 示例

```yaml
claims:
  - id: claim_001
    text: "2025 年 Q4 销售额高于 Q3"
    artifact: report.md
    location: "section: 趋势分析"
    evidence:
      figure_id: fig_001
      source_data: data/cleaned_sales.parquet
      source_columns:
        - order_date
        - revenue
      filters:
        - "region != null"
      computation:
        notebook: analysis.ipynb
        cell: 12
    claim_type: descriptive
    causal_claim: false
```

Gate 可以检查：每个 claim 是否有 evidence；每个 figure 是否被 claim_map 引用；每个因果 claim 是否有 causal_method。

---

## 6. `asset_manifest.yaml` 示例

适用于图像、视频、3D、论文图表。

```yaml
assets:
  - id: bg_music_001
    path: assets/audio/background.wav
    type: audio
    source: licensed_library
    license: commercial_allowed
    attribution_required: false

  - id: model_chair_001
    path: assets/models/chair.usdz
    type: 3d_model
    source: internal
    unit: meter
    license: owned
```

---

## 7. JSON Schema 示例：Task

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Agent Task Spec",
  "type": "object",
  "required": ["task_id", "user_goal", "domain", "scope", "success_criteria"],
  "properties": {
    "task_id": { "type": "string" },
    "user_goal": { "type": "string", "minLength": 1 },
    "domain": {
      "type": "string",
      "enum": [
        "software-engineering",
        "data-analysis",
        "scientific-research",
        "biology-safe-research",
        "physics-simulation",
        "formal-math",
        "visual-design",
        "video-production",
        "3d-modeling",
        "paper-writing"
      ]
    },
    "risk_level": {
      "type": "string",
      "enum": ["low", "medium", "high", "critical"]
    },
    "scope": {
      "type": "object",
      "required": ["includes", "excludes"],
      "properties": {
        "includes": { "type": "array", "items": { "type": "string" } },
        "excludes": { "type": "array", "items": { "type": "string" } }
      }
    },
    "success_criteria": {
      "type": "array",
      "items": { "type": "string" },
      "minItems": 1
    }
  }
}
```

---

## 8. Gate 配置示例

```yaml
gates:
  - id: required_artifacts
    type: artifact_exists
    severity: error
    artifacts:
      - task.yaml
      - assumptions.md
      - plan.md

  - id: task_schema_valid
    type: schema_valid
    severity: error
    artifact: task.yaml
    schema: schemas/task.schema.json

  - id: high_risk_requires_human_review
    type: human_review_required
    severity: error
    when: "task.risk_level in ['high', 'critical']"
```

---

## 9. OPA Policy 示例：软件 API 契约

```rego
package agentnorm.software

deny[msg] {
  input.diff.public_api_changed == true
  not input.artifacts.openapi_updated
  msg := "公共 API 发生变化，但 OpenAPI 契约未更新"
}

deny[msg] {
  input.diff.database_changed == true
  not input.artifacts.migration_plan_exists
  msg := "数据库结构变化必须包含 migration plan"
}

deny[msg] {
  input.task.subtype == "bugfix"
  not input.tests.regression_test_added
  msg := "Bugfix 必须添加回归测试"
}
```

---

## 10. Gate Result Schema 示例

```yaml
gate_result:
  gate_id: api_contract_required
  status: fail
  severity: error
  message: "新增接口 /api/comments，但未更新 openapi.yaml"
  evidence:
    diff_files:
      - src/routes/comments.ts
  fix_hint:
    - "补充 openapi.yaml path /api/comments"
    - "添加 contract test"
  override:
    allowed: true
    requires_reason: true
    requires_human: true
```

---

## 11. Trace JSONL 示例

```jsonl
{"ts":"2026-06-06T10:00:00+09:00","event":"task_created","task_id":"data_sales_report_001"}
{"ts":"2026-06-06T10:00:05+09:00","event":"norm_pack_selected","packs":["core@0.1.0","data-analysis@0.2.0"]}
{"ts":"2026-06-06T10:00:12+09:00","event":"tool_call","tool":"inspect_table_schema","input_hash":"sha256:abc"}
{"ts":"2026-06-06T10:00:30+09:00","event":"gate_result","gate":"data_schema_declared","status":"pass"}
{"ts":"2026-06-06T10:00:45+09:00","event":"gate_result","gate":"chart_claim_traceability","status":"fail"}
```

---

## 12. Norm Pack 发布格式

```yaml
norm_pack:
  id: data-analysis
  version: 0.2.0
  license: Apache-2.0
  maintainers:
    - name: example
  compatibility:
    runtime_min: 0.1.0
  dependencies:
    - core>=0.1.0
  verifiers:
    python_required: ">=3.11"
    optional_tools:
      - great_expectations
      - frictionless
```

---

## 13. Runtime API 草案

```python
from normagent import Runtime, Task

runtime = Runtime.load_project(".")
task = Task.from_user_intent("分析 sales.csv 并输出趋势报告")
compiled = runtime.compile(task)

result = runtime.check(compiled)
if result.has_errors():
    print(result.to_markdown())
```

---

## 14. 与 Skills / AGENTS.md 的兼容

你可以把 Norm Pack 编译成不同执行器可读的文件：

```text
AGENTS.md
CLAUDE.md
SKILL.md
MCP server manifest
OpenAI Agents SDK tool definitions
```

但内部真实规范仍保存在 schema/gate/verifier 中，避免被降级为纯 prompt。

---

## 15. 第一版必须避免的复杂度

不要一开始实现：

- 自研完整 Agent 框架；
- 全领域 norm marketplace；
- 自动修复所有 gate；
- 自动执行高风险科研/生物任务；
- 完美 UI。

先实现：

```text
任务结构化 + Norm Pack + Gate Engine + Trace + 2 个领域 demo
```
