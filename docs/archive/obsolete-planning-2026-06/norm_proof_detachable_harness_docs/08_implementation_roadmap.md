<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 08. 实施路线：从当前项目到可拆卸 Norm-Proof Harness

## 0. 总策略

不要中断你当前的 autonomous development 主线。你现在已有的 terminal truth / reviewed apply / durable task state 是护城河。转向应该是“抽象出来”，不是推翻重写。

路线：

```text
Current trusted runtime
  → extract Truth Kernel
  → add Proof Obligation Ledger
  → package Norm Engine
  → build headless CLI
  → add host adapters
  → add cache-aware Context Router
  → expand norm packs
```

## Phase 1：抽出 Headless Truth Kernel

目标：让完成判定独立于你的主 agent loop。

必须完成：

```text
- result-owned verdict API
- evidence authority API
- not-proven API
- redaction verifier API
- changed-artifact accounting API
```

验收：

```bash
normproof finalize --task .normproof/runs/t1
```

能在没有 host agent 的情况下，根据 evidence store 输出 terminal verdict。

风险：

```text
如果 Truth Kernel 仍然依赖 QueryEngine / runQueryLoop 内部状态，后续无法接 Pi。
```

## Phase 2：Proof Obligation Ledger

目标：把 task proof 抽象为 obligation proof。

必须完成：

```text
- obligation schema
- obligation status transition
- evidence binding
- missing proof -> not_proven
- result aggregation from ledger
```

最小状态机：

```text
open → satisfied
open → failed
open → not_proven
open → waived
failed → open after repair
not_proven → open after discovery
```

验收：

```text
现有 task proof 可以被表达为 task_goal_proven obligation。
现有 diagnostics 不退化。
缺 blocking obligation proof 时不能 complete。
```

## Phase 3：Software Norm Pack v0

目标：先把软件开发领域跑通。

最小 obligations：

```text
task_goal_proven
changed_files_accounted
post_apply_verification_passed
result_redaction_passed
continuation_state_safe_if_incomplete
```

条件 obligations：

```text
regression_test_added_if_bugfix
api_contract_updated_if_public_api_changed
migration_plan_present_if_db_changed
architecture_boundary_checked_if_cross_module_change
artifact_claims_verified_if_user_facing_artifact
```

验收：

```text
同一个 unseen software task 输出：
- task verdict
- software norm verdict
- missing obligations
- repair suggestions
```

## Phase 4：Obligation-driven runtime policy

目标：让 runtime 的 action selection 读取 open obligations。

每个 action 必须声明：

```yaml
chosen_action:
  kind: edit | inspect | run_test | verify | ask_human | repair | abstain
  intended_to_close:
    - obligation_id
  required_post_evidence:
    - evidence_kind
```

验收：

```text
runtime 不再只是“继续任务”；
runtime 明确知道下一步关闭哪条 proof obligation；
repair 围绕 obligation gap 而不是泛泛重试。
```

## Phase 5：Headless CLI

目标：让 harness 可以独立运行。

命令：

```bash
normproof init "add comments feature"
normproof compile .normproof/runs/task-001
normproof observe --event event.json
normproof check .normproof/runs/task-001
normproof repair-plan .normproof/runs/task-001
normproof finalize .normproof/runs/task-001
```

验收：

```text
不启动你的主 agent，也能审查 diff/artifact/test output。
```

## Phase 6：Pi sidecar adapter

目标：证明可拆卸。

第一版只做 shadow：

```text
读取 Pi session export / JSON event stream / diff / artifacts。
生成 shadow norm report。
不阻断 Pi。
```

验收：

```text
同一个任务由 Pi 执行后，NormProof 能输出：
- host claimed complete
- harness verdict
- missing proof
- open obligations
```

## Phase 7：Cache-aware Context Router

目标：控制 token 成本。

必须完成：

```text
- stable prefix hash
- open obligations only
- evidence summary cards
- max token budget
- context omission report
- cache usage logging
```

验收：

```text
每次 LLM call 记录：
- stable_prefix_hash
- context_bundle_version
- input_tokens
- cached_tokens / prompt_cache_hit_tokens
- cost estimate
```

## Phase 8：Data Analysis Norm Pack v0

目标：证明不是 coding-only。

第一版 review-only 即可。

Obligations：

```text
input_data_declared
missing_value_policy_declared
analysis_steps_reproducible
claims_trace_to_data
causal_claim_requires_method
```

验收：

```text
输入 report.md + notebook.ipynb + data.csv，系统能输出 claim-level norm verdict。
缺 claim proof 时不能 proven。
```

## Phase 9：Paper / Research Writing Norm Pack v0

目标：证明 claim-evidence 机制可用于科研写作。

Obligations：

```text
major_claims_extracted
claim_evidence_map_present
citations_bound_to_specific_claims
unsupported_claims_marked_not_proven
limitations_present
```

验收：

```text
系统能区分：
有引用但不支撑 claim；
claim 没证据；
novelty claim 过度；
缺 limitations。
```

## Phase 10：Feedback-to-Norm

目标：让人类反馈变成可版本化规范。

流程：

```text
feedback → classify → norm proposal → simulate on past traces → human approve → version bump
```

验收：

```text
一个 review feedback 可以影响下一次 task 的 obligations。
新规范先进入 shadow/warning，不直接 blocking。
```

## Phase 11：Cross-domain benchmark

目标：论文和产品验证。

任务集：

```text
software-development: 20
数据分析: 20
paper/research-writing: 20
```

baselines：

```text
plain agent
spec-first agent
test-only agent
trace-only agent
Norm-Proof Harness
```

指标：

```text
false complete rate
missing proof recall
norm completion rate
repair closure rate
manual correction count
token cost per proven task
```

## 关键路线压缩

```text
SP057: 继续真实未知任务压测 + shadow norm logging
SP058: Proof Obligation Ledger
SP059: Software Norm Pack v0
SP060: Obligation-driven Runtime
SP061: Data Analysis Norm Pack v0
SP062: Paper Writing Norm Pack v0
SP063: Feedback-to-Norm
SP064: Cross-domain Evaluation Harness
SP065: Pi sidecar / extension adapter hardening
SP066: Token-cost benchmark and cache-aware optimizer
```

## Source notes

- GitHub Spec Kit: https://github.github.com/spec-kit/
- Pi official site: https://pi.dev/
- OpenAI Agents SDK: https://developers.openai.com/api/docs/guides/agents
- AgentAssay: https://arxiv.org/abs/2603.02601
- PAE: https://arxiv.org/abs/2603.03116
