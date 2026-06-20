<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 06. Context Router 与渐进式披露：避免“规范越做越吃 token”

## 1. 设计目标

你的系统不能靠超长 prompt 获得规范性。它应该靠：

```text
Norm Pack → obligation templates → open obligations → targeted evidence → verifier result
```

模型每一轮只需要知道：

```text
当前要关闭哪些 obligations；
关闭它们需要什么证据；
当前有哪些证据；
下一步动作要关闭哪条 obligation。
```

## 2. Context Router 的输入与输出

输入：

```yaml
router_input:
  task_ir: ref
  norm_pack_refs: []
  obligation_ledger: ref
  evidence_store: ref
  trace_store: ref
  current_phase: plan | execute | verify | repair | finalize
  token_budget: ref
  host_capabilities: ref
```

输出：

```yaml
context_bundle:
  stable_prefix_ref: string
  task_summary: string
  open_obligations:
    - id
    - severity
    - status
    - required_evidence_summary
  evidence_summaries:
    - evidence_ref
    - authority
    - closes
  action_request: string
  omitted_context:
    - reason
    - retrieval_hint
```

## 3. Load policy

```yaml
load_policy:
  always:
    - completion_semantics.short.md
    - evidence_authority.short.md
    - result_schema.json
  task_phase:
    plan:
      - task_ir
      - domain_profile_summary
      - obligation_templates_summary
    execute:
      - open_blocking_obligations
      - current_files_summary
      - last_tool_feedback_summary
    verify:
      - verifier_requirements
      - evidence_candidates
    repair:
      - failed_obligations
      - gap_taxonomy
      - prior_repair_attempts_summary
    finalize:
      - blocking_obligation_status
      - warnings
      - human_waivers
  never_by_default:
    - full_trace
    - full_norm_pack
    - full_test_log
    - full_notebook
    - full_repo_context
```

## 4. Norm Pack 摘要层级

每个 Norm Pack 应该有三种摘要：

```text
summary-128.md    约 128 tokens：什么时候用这个 pack。
summary-512.md    约 512 tokens：核心 obligations 和风险。
full.md           完整规范，只在编辑 pack 或人审时读取。
```

运行时默认只读 `summary-128` 或 `summary-512`。具体 obligation 的细节通过 ID 单独检索：

```text
norm-packs/software-development/obligations/api_contract_updated.md
```

## 5. Evidence summary card

每个 evidence 生成一张小卡片：

```yaml
evidence_card:
  id: ev_pytest_001
  authority: A0
  kind: test_result
  summary: "pytest: 42 passed, 0 failed"
  source_hash: sha256:...
  closes:
    - post_apply_verification_passed
  does_not_close:
    - api_contract_updated
  retrieve_full_with: "normproof evidence show ev_pytest_001"
```

模型看到小卡片，而不是完整日志。

## 6. Claim-level routing

跨领域任务要围绕 claim。

数据分析报告中的 claim：

```yaml
claim:
  id: claim_sales_q4_growth
  text: "Q4 sales grew 18%."
  required_evidence:
    - source_data
    - calculation
    - filter_condition
    - output_artifact
```

Router 只加载该 claim 相关的 evidence，而不是加载整份 notebook。

论文写作同理：

```yaml
claim:
  id: claim_method_outperforms_baseline
  required_evidence:
    - baseline_definition
    - result_table
    - metric
    - statistical_support_or_limitation
```

## 7. Tool definitions 的渐进式披露

参考 Anthropic code execution with MCP 的思路，不要把全部工具定义塞进 prompt。可以把工具暴露为：

```text
/tools/
  filesystem/read.md
  filesystem/edit.md
  git/diff.md
  test/pytest.md
  data/pandas_profile.md
  paper/citation_lookup.md
```

模型先拿工具索引：

```text
tool_index:
  - filesystem.read: read files by path
  - test.pytest: run pytest and return structured result
  - data.claim_trace: check report claims against claim_map
```

只有选中工具后，才加载完整 schema。

## 8. Prompt compaction 不是删除 obligations

如果 host 发生 compact，必须遵守：

```text
compact summary 不能替代 Obligation Ledger。
compact summary 不能删除 open blocking obligations。
compact summary 不能把 not_proven 改成 proven。
compact summary 必须保存 evidence refs 和 unresolved gaps。
```

推荐 compact state：

```yaml
compact_state:
  task_id: string
  open_blocking_obligations: []
  satisfied_obligations: []
  not_proven_obligations: []
  evidence_refs: []
  changed_artifacts: []
  verified_artifacts: []
  unverified_artifacts: []
  next_verification_plan: []
```

## 9. Context budget enforcement

Router 需要拒绝过大上下文：

```yaml
context_bundle_budget:
  max_total_tokens: 12000
  max_norm_tokens: 1500
  max_evidence_tokens: 3000
  max_trace_tokens: 2000
  max_file_tokens: 3000
  reserve_output_tokens: 2000
```

如果超过预算，优先级：

```text
1. blocking open obligations
2. failed obligations
3. direct evidence summaries
4. immediate file/tool context
5. warnings
6. advisory items
```

## 10. 与 Agent Skills 的关系

Agent Skills 的价值是把 procedural knowledge 包成目录，agent 可以动态发现和加载。你的 Norm Pack 不应该替代 Skills，而应该互补：

```text
Skill: how to perform a domain procedure.
Norm Pack: what must be proven for completion.
Context Router: when and how much to load.
```

例如：

```text
data-analysis skill:
  - how to create a reproducible notebook
  - how to generate a chart
  - how to write cleaning log

data-analysis norm pack:
  - missing_value_policy_declared
  - claims_trace_to_data
  - analysis_steps_reproducible
```

## 11. 最小实现

第一版只实现：

```text
1. obligation-aware context bundle builder
2. evidence summary card generator
3. norm pack summary files
4. max token budget enforcement
5. stable prefix hash logging
```

不用一开始做 embedding / vector DB。

## Source notes

- Anthropic Agent Skills article: https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
- Claude Skills and MCP: https://claude.com/blog/extending-claude-capabilities-with-skills-mcp-servers
- Anthropic code execution with MCP: https://www.anthropic.com/engineering/code-execution-with-mcp
- OpenAI Prompt Caching: https://developers.openai.com/api/docs/guides/prompt-caching
- AgentAssay: https://arxiv.org/abs/2603.02601
