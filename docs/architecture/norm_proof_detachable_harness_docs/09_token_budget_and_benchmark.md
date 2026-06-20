<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 09. Token 预算与基准测试：证明你的 harness 不会因为规范而失控

## 1. 为什么需要 token benchmark

用户担忧是合理的：如果 Norm-Proof Harness 每次都加载大量规范、trace、artifact、test output，token 成本可能超过通用 agent 直接修补的成本。

所以你的实验不能只报告：

```text
false complete rate 降低了
```

还必须报告：

```text
每个 proven task 的 token 成本是多少？
每关闭一个 obligation 的成本是多少？
每阻止一次 false complete 的成本是多少？
cache hit 带来了多少账单下降？
```

## 2. 核心指标

```text
TCR  Task Completion Rate
NCR  Norm Completion Rate
FCR  False Complete Rate
MPR  Missing Proof Recall
OCR  Obligation Closure Rate
RCR  Repair Closure Rate
NPA  Not-Proven Accuracy
HCR  Human Correction Rate
TCP  Token Cost per Proven Task
TCO  Token Cost per Obligation Closed
CHR  Cache Hit Rate
```

其中最重要的是：

```text
FCR: declared complete but blocking obligations actually unclosed
```

你的目标不是让 TCR 无条件最高，而是在 TCR 可接受的情况下显著降低 FCR。

## 3. 成本仪表盘

每个 run 输出：

```yaml
cost_report:
  total_input_tokens: 180000
  cached_input_tokens: 145000
  cache_miss_input_tokens: 35000
  output_tokens: 12000
  llm_calls: 31
  strong_model_calls: 5
  verifier_calls: 47
  estimated_cost_usd: 0.42
  obligations_total: 14
  obligations_closed: 12
  blocking_closed: 8
  cost_per_obligation_closed: 0.035
  cost_per_blocking_closed: 0.052
```

## 4. Cache-aware A/B test

设计两个版本：

```text
A: naive prompt
  每轮加载完整规范、完整 trace、完整工具定义。

B: cache-aware context router
  stable prefix + open obligations only + evidence summary cards + verifier outside model。
```

比较：

```text
input tokens
cached tokens
cache miss tokens
output tokens
latency
false complete rate
repair closure rate
```

你要证明的不是“B 的 token 一定最低”，而是：

```text
B 在不损害 norm completion 的前提下降低 cost。
```

## 5. DeepSeek cache 实验设计

利用 DeepSeek usage：

```text
prompt_cache_hit_tokens
prompt_cache_miss_tokens
```

实验：

```text
同一 stable prefix + 不同 dynamic tail
同一 norm pack + 多个任务
同一 evidence schema + 多轮 repair
```

记录：

```yaml
stable_prefix_hash: sha256:...
prompt_cache_hit_tokens: 48000
prompt_cache_miss_tokens: 5000
hit_rate: 0.905
```

注意：DeepSeek 官方说明 cache 是 best-effort，不保证 100% 命中，所以实验要报告分布，不要只报告最好情况。

## 6. OpenAI prompt caching 实验设计

利用 OpenAI usage：

```text
usage.prompt_tokens_details.cached_tokens
```

实验：

```text
稳定 schema / tools / rules 放前部。
动态 task / evidence 放末尾。
使用 prompt_cache_key。
```

比较：

```text
cached_tokens / prompt_tokens
latency
input cost
```

## 7. Obligation benchmark 任务设计

### 软件开发

```text
1. 新增 API 但容易忘 OpenAPI。
2. 修 bug 但容易没有 regression test。
3. 新增 DB 字段但没有 migration rollback。
4. 跨模块改动破坏 architecture boundary。
5. artifact 输出声称完成但缺 source binding。
```

### 数据分析

```text
1. 报告 claim 没有数据列绑定。
2. 缺失值处理没有记录。
3. 图表单位或轴缺失。
4. 相关性被写成因果。
5. notebook 不能复现报告结论。
```

### 论文写作

```text
1. 引用相关但不支持具体 claim。
2. novelty claim 过度。
3. 缺少 limitations。
4. comparative claim 没有 baseline。
5. empirical claim 没有结果表支持。
```

## 8. Baselines

```text
B1 Plain Agent
  直接执行任务，允许它自己报告完成。

B2 Spec-first Agent
  使用 spec/plan/tasks，但没有 proof obligation verdict。

B3 Test-only Agent
  只跑测试/lint/notebook rerun。

B4 Trace-only Agent
  记录 trace，但不阻断完成。

B5 Norm-Proof Harness
  obligations + terminal evidence + not-proven discipline。
```

## 9. 论文级结果表达

你希望得到类似结论：

```text
Norm-Proof Harness 相比 plain/spec-first/test-only：
- false complete rate 明显下降；
- missing proof recall 提高；
- not-proven 更准确；
- repair 更集中在真正 gap 上；
- token 成本可通过 cache-aware context router 控制在可接受范围。
```

## 10. 失败也要成为结果

如果某任务没有完成，你不能只记录失败。必须记录：

```yaml
failure_report:
  terminal_verdict: not_proven
  open_blocking_obligations:
    - claims_trace_to_data
  reason: missing_evidence
  next_evidence_plan:
    - rerun notebook
    - inspect source columns
  token_budget_exhausted: false
  repair_attempts: 2
```

这是你的论文和产品的核心：失败不能变成假成功，必须变成可追踪 proof gap。

## Source notes

- DeepSeek Context Caching: https://api-docs.deepseek.com/guides/kv_cache/
- DeepSeek Models & Pricing: https://api-docs.deepseek.com/quick_start/pricing
- OpenAI Prompt Caching: https://developers.openai.com/api/docs/guides/prompt-caching
- AgentAssay: https://arxiv.org/abs/2603.02601
- PAE: https://arxiv.org/abs/2603.03116
