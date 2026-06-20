<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 07. Norm-Proof Runtime 语义规范

## 1. 技术名

推荐命名：

```text
Norm-Proof Completion, NPC
```

或中文：

```text
规范证明完成语义
```

定义：

```text
Agent 只有在所有 active blocking proof obligations 都被 terminal task-relevant evidence 关闭后，才有资格宣称 complete。
缺失 proof 时，结果必须是 not-proven / partial / failed，而不能是 complete。
```

## 2. 基本对象

### 2.1 Task

```yaml
task:
  id: string
  domain: software-development | data-analysis | paper-writing | unknown
  task_type: feature | bugfix | report | claim_review | unknown
  goal: string
  scope:
    includes: []
    excludes: []
  risk_level: low | medium | high | critical
```

### 2.2 Norm Pack

```yaml
norm_pack:
  id: software-development
  version: 0.1.0
  obligation_templates: []
  verifier_bindings: []
  repair_policies: []
  context_budget_policy: ref
```

### 2.3 Proof Obligation

```yaml
obligation:
  id: api_contract_updated
  type: contract
  severity: blocking
  trigger: public_api_changed == true
  status: open | satisfied | failed | not_proven | waived
  required_evidence:
    - openapi_diff
    - contract_test_result
  closure_predicate: openapi_updated && contract_test_passed
  repair_policy: update_contract_then_run_contract_tests
```

### 2.4 Evidence

```yaml
evidence:
  id: ev_001
  authority: A0 | A1 | A2 | A3 | A4
  kind: test_result | diff | artifact | human_review | claim_binding | verifier_result
  task_relevance: direct | indirect | weak | unrelated
  source_ref: string
  source_hash: string
  produced_by: verifier | deterministic_tool | human | llm | host
  closes:
    - obligation_id
```

## 3. Evidence authority calculus

权威等级：

```text
A0 direct verifier evidence
  例如 test result、schema validator、notebook rerun、contract test。

A1 deterministic tool evidence
  例如 git diff、file hash、command exit code、artifact metadata。

A2 human-authorized evidence
  例如明确的人审批准、waiver、manual review。

A3 structured LLM-assisted evidence
  例如 claim extraction、risk classification、repair proposal。

A4 unstructured provider claim
  例如模型自然语言说“我完成了”。
```

默认规则：

```text
blocking obligation: A0/A1/A2 可关闭；A3 只能辅助；A4 不可关闭。
warning obligation: A0/A1/A2/A3 可支持，但需标注证据等级。
advisory obligation: 可由 A3 生成建议，但不影响 terminal verdict。
```

## 4. 完成判定

```text
trusted_norm_complete(task) :=
  task_goal_proven(task)
  AND all_active_blocking_obligations_satisfied(task)
  AND no_unresolved_critical_assumption(task)
  AND changed_artifacts_accounted(task)
  AND final_result_owned_by_truth_kernel(task)
```

其中：

```text
all_active_blocking_obligations_satisfied :=
  for every obligation o:
    if o.severity == blocking and trigger(o) == true:
      o.status == satisfied
      and exists terminal task-relevant evidence e that closes o
```

## 5. Not-proven 语义

`not_proven` 不是失败敷衍，而是精确状态：

```yaml
not_proven:
  obligation_id: claims_trace_to_data
  reason: missing_evidence
  missing:
    - source_columns
    - calculation_step
  next_evidence_to_collect:
    - rerun notebook cell
    - inspect claim_map.yaml
  repairable: true
```

## 6. Obligation gap taxonomy

```text
missing_evidence       没有证据
weak_evidence          证据弱，不能关闭 blocking obligation
stale_evidence         证据来自旧状态
irrelevant_evidence    与任务无关
contradictory_evidence 证据冲突
untrusted_source       权威不足
verification_failed    verifier 失败
artifact_unbound       artifact 存在但未绑定 claim/source
human_authority_required 需要人审
```

每种 gap 绑定 repair strategy：

```text
missing_evidence → discovery / run verifier
weak_evidence → stronger verifier / human review
stale_evidence → rerun after latest changes
contradictory_evidence → conflict resolution
untrusted_source → authority escalation
verification_failed → code/artifact repair
artifact_unbound → claim-source binding
human_authority_required → request waiver or approval
```

## 7. Obligation-driven runtime policy

普通 runtime：

```text
observe → think → act → test → report
```

Norm-Proof runtime：

```text
observe → infer open obligations → select closure action → collect terminal evidence → update ledger → repair gaps → verdict
```

动作评分可形式化：

```text
score(action) =
  Σ P(close(o) | state, action) * weight(o)
  + information_gain(action)
  - token_cost(action)
  - time_cost(action)
  - risk(action)
  - irreversible_mutation_penalty(action)
```

优先关闭：

```text
blocking > human_required > warning > advisory
failed obligations > open obligations > speculative improvements
low-cost verifier > high-cost LLM reasoning
```

## 8. Result verdict

```yaml
result:
  terminal_verdict: complete | partial | failed | not_proven
  task_goal_verdict: proven | failed | not_proven
  norm_verdict:
    status: pass | warning | fail | not_proven
    blocking_failures: []
    warnings: []
  artifact_verdict:
    status: proven | not_proven | failed
  verification_verdict:
    status: pass | fail | not_proven
  continuation_verdict:
    status: safe | unsafe | not_applicable | not_proven
```

`complete` 的条件：

```text
terminal_verdict == complete
only if:
  task_goal_verdict == proven
  norm_verdict.status in [pass, warning]
  no blocking_failures
  verification_verdict != failed
  continuation_verdict != unsafe
```

## 9. Norm mode

```text
shadow: 只记录，不影响 verdict。
advisory: 进入 report，但不阻断 complete。
warning: 不阻断 complete，但必须显式报告。
blocking: 缺失则不能 complete。
```

升级策略：

```text
shadow → warning → blocking
```

升级条件：

```text
false positive 低
repair cost 可控
human override 少
能稳定产生 terminal evidence
```

## 10. Cross-domain claim proof

统一结构：

```yaml
claim:
  id: string
  text: string
  domain: string
  claim_type: descriptive | causal | predictive | empirical | comparative | delivery
  required_evidence: []
  evidence_refs: []
  verdict: proven | not_proven | failed
```

例子：

```text
软件：评论功能支持权限控制。
数据：Q4 销售额增长 18%。
论文：该方法优于 baseline。
视频：输出为 16:9、30fps、字幕同步。
建模：模型单位为米，拓扑无破面。
```

每个 user-facing claim 都必须能绑定证据，否则不能 proven。

## 11. 与已有技术的区别

```text
Spec Kit: 产出 spec/plan/tasks。
Norm-Proof: 产出 proof obligations + terminal verdict。

Guardrail: 阻止某些不允许的行为。
Norm-Proof: 判断是否满足完成条件。

Trace: 记录发生了什么。
Norm-Proof: 决定哪些 trace/evidence 有权关闭 obligation。

Test harness: 检查某些测试是否通过。
Norm-Proof: 把测试结果归约为任务和规范完成证明。
```

## Source notes

- PAE: https://arxiv.org/abs/2603.03116
- AgentAssay: https://arxiv.org/abs/2603.02601
- PROV-AGENT: https://arxiv.org/abs/2508.02866
- OpenTelemetry GenAI conventions: https://opentelemetry.io/docs/specs/semconv/gen-ai/
- OpenAI Structured Outputs: https://developers.openai.com/api/docs/guides/structured-outputs
