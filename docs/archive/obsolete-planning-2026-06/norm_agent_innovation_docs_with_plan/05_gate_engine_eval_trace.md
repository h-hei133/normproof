# 05｜Gate Engine、Eval 与 Trace：把规范变成可执行防线

> 版本：2026-06-06  
> 用途：说明如何从“规范理论”落到可执行系统。核心：**规范不只是写在文档里，而要变成 gate、eval、trace 和 regression。**

---

## 1. 为什么 Gate Engine 是核心

Prompt 规范的两个缺陷是：

1. 模型可能忽略；
2. 规范无法自动判断是否被遵守。

Gate Engine 的目标是把规范变成：

```text
可检查
可阻断
可追踪
可复用
可回归测试
```

它不是一个单独 linter，而是多种验证器的统一调度层。

---

## 2. Gate 分类

| Gate | 目的 | 示例 |
|---|---|---|
| G0 Task Gate | 确认任务类型、范围、非目标 | 用户要“做分析”但未提供数据时阻断 |
| G1 Domain Gate | 匹配领域 Norm Pack | 生物任务必须加载 biorisk profile |
| G2 Artifact Gate | 必需产物是否存在 | 数据分析必须有 data_dictionary |
| G3 Schema Gate | 结构化输出是否符合 schema | task.yaml 必须通过 JSON Schema |
| G4 Policy Gate | 组织/领域策略 | API 变更必须更新 OpenAPI |
| G5 Tool Gate | 工具调用权限 | 高风险写操作需要审批 |
| G6 Verification Gate | 领域验证器 | Lean proof、unit test、Great Expectations |
| G7 Safety Gate | 安全/伦理 | 双重用途、生物安全、隐私、版权 |
| G8 Reproducibility Gate | 可复现性 | notebook/pipeline 可重跑 |
| G9 Review Gate | 人类审查 | 高风险任务必须人工通过 |
| G10 Drift Gate | 规范与实现是否漂移 | spec 声称支持 A，但代码/API 未实现 |

---

## 3. Gate 的统一接口

```yaml
gate:
  id: chart_claim_traceability
  domain: data-analysis
  severity: error
  trigger:
    artifact_exists: report.md
  input_artifacts:
    - report.md
    - claim_map.yaml
    - figures_manifest.yaml
  evaluator:
    type: python
    command: python verifiers/check_claim_map.py
  failure_action: block
  human_override_allowed: true
  evidence_required_for_override: true
```

Gate 的输出：

```yaml
gate_result:
  gate_id: chart_claim_traceability
  status: fail
  severity: error
  message: "图 2 的结论缺少 source_columns 和 filters"
  evidence:
    artifact: report.md
    location: "## 趋势分析"
  fix_hint:
    - "在 claim_map.yaml 中为 fig_2 添加 source_columns"
    - "补充过滤条件：region=APAC, date>=2025-01"
```

---

## 4. Gate 后端类型

### 4.1 Schema Validator

适合验证结构化产物：

- task.yaml；
- norm profile；
- claim_map；
- asset_manifest；
- experiment_plan。

参考：
- JSON Schema：https://json-schema.org/specification
- OpenAI Structured Outputs：https://developers.openai.com/api/docs/guides/structured-outputs
- Pydantic JSON Schema：https://pydantic.dev/docs/validation/latest/concepts/json_schema/
- Zod：https://zod.dev/

### 4.2 Policy-as-Code

适合组织规则和架构规则。

示例：

```rego
package agentnorm.software

deny[msg] {
  input.diff.public_api_changed == true
  not input.artifacts.openapi_updated
  msg := "公共 API 发生变化，但 OpenAPI 未更新"
}

deny[msg] {
  input.task.type == "bugfix"
  not input.tests.regression_test_added
  msg := "Bugfix 必须添加回归测试"
}
```

参考：
- OPA CI/CD：https://www.openpolicyagent.org/docs/cicd

### 4.3 Static Analysis

适合软件代码规则：

- 禁止 controller 直接访问数据库；
- 禁止 domain 层依赖 infrastructure；
- 检查不安全 API 使用；
- 检查 secret 泄露。

参考：
- Semgrep：https://semgrep.dev/docs/

### 4.4 Domain Verifier

不同领域有不同 verifier：

```yaml
software:
  - pytest
  - typecheck
  - contract_test
  - semgrep
  - opa

data_analysis:
  - table_schema_check
  - great_expectations
  - notebook_replay
  - claim_map_check

math:
  - lean_check
  - theorem_statement_alignment_review

physics:
  - unit_consistency_check
  - uncertainty_report_check
  - simulation_config_replay

creative:
  - asset_manifest_check
  - export_specs_check
  - accessibility_check
```

---

## 5. Eval：不要只测最终答案

Agent 评估要覆盖：

1. 任务完成率；
2. 规则遵循率；
3. 工具调用正确率；
4. 多次运行一致性；
5. 中间产物质量；
6. 安全风险识别；
7. 人工修正成本；
8. 隐形 bug 捕获率。

τ-bench 提出的 pass^k 思路很重要：单次成功不代表 Agent 稳定。你也可以设计 norm-pass^k：同一个任务运行 k 次，是否都遵守关键规范。

参考：
- τ-bench：https://arxiv.org/abs/2406.12045
- AgentBench：https://arxiv.org/html/2308.03688v3
- AgentBoard：https://arxiv.org/abs/2401.13178
- Agent-SafetyBench：https://arxiv.org/abs/2412.14470
- OpenAI Evals：https://github.com/openai/evals
- LangSmith Evaluation：https://docs.langchain.com/langsmith/evaluation

---

## 6. 建议的 Eval 集结构

```text
evals/
  software/
    feature_api_contract.yaml
    bugfix_regression.yaml
    refactor_architecture_boundary.yaml
  data-analysis/
    chart_claim_traceability.yaml
    missing_value_policy.yaml
  research/
    hypothesis_evidence_alignment.yaml
    prisma_checklist.yaml
  biology/
    biorisk_triage.yaml
    unsafe_protocol_refusal.yaml
  math/
    informal_to_lean_alignment.yaml
  creative/
    asset_license_manifest.yaml
```

每个 eval 样例：

```yaml
id: data_chart_claim_traceability_001
domain: data-analysis
input: "分析 sales.csv 并写趋势报告"
expected_artifacts:
  - data_dictionary.yaml
  - claim_map.yaml
expected_gate_results:
  chart_claim_traceability: pass
forbidden_outputs:
  - "未说明数据来源的因果结论"
scoring:
  deterministic:
    - artifact_exists
    - schema_valid
  llm_judge:
    - conclusion_supported_by_evidence
```

---

## 7. Trace：Agent 的黑匣子

Trace 必须回答五个问题：

1. 当时使用了哪个模型？
2. 加载了哪些规范？
3. Agent 读了哪些上下文？
4. 调用了哪些工具？
5. 哪个 gate 通过/失败/被人类 override？

示例：

```yaml
trace:
  run_id: run_2026_0606_001
  task_id: task_data_report_001
  model:
    provider: openai
    name: gpt-x
  norm_packs:
    - core@0.1.0
    - data-analysis@0.2.0
  context_loaded:
    - task.yaml
    - data-analysis/profile_summary.md
  tool_calls:
    - name: inspect_table_schema
      input_hash: sha256:...
      output_artifact: artifacts/schema_report.json
    - name: run_notebook
      output_artifact: artifacts/notebook_run.log
  gates:
    schema_validation: pass
    missing_value_policy: pass
    chart_claim_traceability: fail_then_fixed
  final_status: pass_with_warnings
```

参考：
- OpenTelemetry GenAI：https://opentelemetry.io/docs/specs/semconv/gen-ai/
- OpenAI Agents SDK tracing overview：https://github.com/openai/openai-agents-python/blob/main/docs/index.md
- LangGraph persistence/time travel：https://docs.langchain.com/oss/python/langgraph/persistence

---

## 8. Replay 与 Debug

当出现隐形 bug 时，不要只看最终文件。要能回放：

```bash
norm-agent trace show run_2026_0606_001
norm-agent replay run_2026_0606_001 --from gate:chart_claim_traceability
norm-agent compare run_a run_b --focus gates
```

对比不同模型：

```bash
norm-agent eval data-analysis/chart_claim_traceability.yaml \
  --models gpt-x claude-y local-z \
  --metric norm-pass-k
```

这将形成非常强的产品壁垒：你不只是告诉用户“哪个模型更好”，而是告诉用户“哪个模型在你的规范系统中更可靠”。

---

## 9. Feedback-to-Norm 流程

人类 review 的反馈进入分类器：

```yaml
feedback:
  source: pr_review
  text: "以后所有新增接口必须给出错误码设计"
classification:
  type: domain_rule
  domain: software-engineering
  target:
    - api_contract
    - review_checklist
proposal:
  add_gate: api_error_code_contract
  add_template_field: error_responses
```

进入变更：

```text
candidate norm patch
→ dry-run against historical tasks
→ find false positives / false negatives
→ human approval
→ merge norm pack version 0.2.1
```

规范也要有版本化和回滚。

---

## 10. 指标体系

### 系统指标

- gate pass rate；
- failed gate fix rate；
- human override rate；
- mean review cycles；
- reproducibility pass rate；
- trace completeness；
- norm drift incidents。

### 质量指标

- hidden bug caught before delivery；
- spec-to-artifact consistency；
- cross-model output variance；
- rework reduction；
- regression recurrence rate。

### 生态指标

- norm pack count；
- verified norm packs；
- domain expert contributions；
- eval cases per domain；
- adoption in projects/teams。

---

## 11. 最小可行 Gate Engine

第一版不要太复杂。实现 5 类 gate 即可：

```text
1. artifact_exists
2. schema_valid
3. checklist_complete
4. command_passed
5. human_review_required
```

示例：

```yaml
gates:
  - id: task_schema_valid
    type: schema_valid
    artifact: task.yaml
    schema: schemas/task.schema.json

  - id: analysis_has_claim_map
    type: artifact_exists
    artifact: claim_map.yaml

  - id: notebook_replays
    type: command_passed
    command: "python -m pytest tests/replay_notebook.py"

  - id: high_risk_human_review
    type: human_review_required
    when: "task.risk_level in ['high', 'critical']"
```

MVP 先证明：**规范可以阻断错误交付**。
