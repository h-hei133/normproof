<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 05. Token、缓存与成本策略：缓存有用，但不能替代上下文治理

## 1. 最重要的结论

DeepSeek V4 Pro 的高缓存命中率当然算一种省 token 成本的方法，但它不是完整方案。

更准确地说：

```text
缓存节省的是重复输入前缀的计费和 prefill 延迟；
它不会减少模型“需要处理的语义负担”；
也不会自动防止模型漏看规范、误读证据、假装完成。
```

你的 Norm-Proof Harness 必须同时做四层优化：

```text
1. Prompt caching：让稳定前缀便宜。
2. Progressive disclosure：只加载当前需要的规范片段。
3. Evidence by reference：大证据留在 store，prompt 只传摘要和 ref。
4. Verifier outside model：可确定检查不消耗 LLM token。
```

## 2. DeepSeek V4 Pro 的官方缓存信息

DeepSeek 官方价格页显示：

```text
deepseek-v4-pro
1M input tokens cache hit:  $0.003625
1M input tokens cache miss: $0.435
1M output tokens:           $0.87
context length:             1M
max output:                 384K
```

这意味着：

```text
V4 Pro cache-hit input price ≈ cache-miss input price / 120
```

DeepSeek Context Caching 官方文档说明：

```text
- Context Caching on Disk 默认启用。
- 每个请求会触发硬盘缓存构建。
- 后续请求如果与先前请求有重叠前缀，并完整匹配已持久化的 cache prefix unit，则重叠部分可命中。
- response usage 中有 prompt_cache_hit_tokens 和 prompt_cache_miss_tokens。
- 硬盘缓存只匹配输入前缀；输出仍然由推理生成。
- 缓存是 best-effort，不保证 100% 命中。
- cache 构建需要数秒，不再使用后通常数小时到数天内自动清理。
```

所以你的 harness 可以把 DeepSeek cache 当成强成本杠杆，但不能把它当成 correctness 机制。

## 3. OpenAI Prompt Caching 的官方约束

OpenAI 官方 Prompt Caching 文档说明：

```text
- Prompt caching 自动启用。
- 对 1024 tokens 及以上的 prompt 可用。
- cache hit 需要 exact prefix match。
- 静态内容应放在 prompt 前部，动态用户内容放在末尾。
- tools、images、structured output schema 也可以被缓存，但必须保持一致。
- usage.prompt_tokens_details.cached_tokens 会显示命中 token 数。
- 文档称 Prompt Caching 可降低延迟和输入 token 成本。
```

这对你的 prompt layout 有直接影响。

## 4. Cache-friendly prompt layout

推荐把一次 runtime 调用拆成：

```text
[Stable Prefix]
  1. Harness identity, short and invariant
  2. Completion semantics, short and invariant
  3. Evidence authority rules, short and invariant
  4. Structured output schema, stable order
  5. Tool / verifier interface manifest, stable order

[Semi-stable Project Prefix]
  6. Project constitution summary hash
  7. Active norm pack names + versions
  8. Current domain profile summary

[Dynamic Tail]
  9. Current task
  10. Open obligations only
  11. Minimal evidence summaries
  12. Current action request
  13. Recent failures / repair attempts
```

重要规则：

```text
不要把时间戳、随机 run id、完整 trace、完整 diff 放在 stable prefix。
不要在每轮重排 schema 和工具列表。
不要把所有 norm pack 内容放进 prefix。
把动态内容放到末尾。
```

## 5. 规范内容的四级加载

```text
L0 Always loaded
  - 100-300 tokens 的 Norm-Proof Completion 语义摘要
  - evidence authority rules 摘要
  - structured output schema

L1 Task loaded
  - 当前 task IR
  - 当前 domain profile summary
  - 当前 open obligations

L2 On-demand loaded
  - 具体 obligation 的详细 closure predicate
  - 相关 verifier 文档
  - 相关 artifact/evidence summary

L3 Out-of-context store
  - 完整 Norm Pack
  - 完整 trace
  - 完整 artifacts
  - 完整 test logs
  - 历史 sessions
```

模型默认只看 L0+L1。只有当 open obligation 需要时，才加载 L2。L3 永远不默认注入 prompt。

## 6. Evidence by reference

错误做法：

```text
把完整 test output、完整 diff、完整 notebook、完整 report 全塞进 prompt。
```

正确做法：

```yaml
evidence_ref: ev_test_001
kind: test_result
summary: "pytest passed: 42 passed, 0 failed"
authority: A0
source_hash: sha256:...
location:
  path: .normproof/evidence/ev_test_001.json
```

模型只需要知道：

```text
这个 evidence 是什么、权威等级是什么、能关闭哪个 obligation、在哪里可复查。
```

真正的长内容留在文件或数据库里。

## 7. Verifier-first 省 token

可确定检查不要调用大模型：

```text
schema_valid
artifact_exists
field_non_empty
diff_has_file
test_exit_code
coverage threshold
OpenAPI changed
migration file present
notebook rerun status
claim_map YAML schema
```

LLM 只处理：

```text
模糊分类
claim extraction
repair proposal
risk explanation
human-readable summary
```

这能把 token 花在真正需要语义判断的地方。

## 8. Model tiering

推荐模型分层：

```text
Tiny / cheap model:
  task classification
  simple claim extraction
  norm pack selection candidate

Mid model:
  repair proposal
  obligation gap explanation
  review summary

Strong reasoning model:
  architecture tradeoff
  difficult root cause analysis
  research claim support judgment
  cross-file design decision
```

DeepSeek V4 Flash / Pro 的价格差和 cache hit 差异适合这种模式：Flash 可以处理大量轻量任务，Pro 用于高风险、高不确定、需要深推理的阶段。

## 9. Token budget policy

建议每个任务都有 `token_budget.yaml`：

```yaml
task_budget:
  max_total_input_tokens: 180000
  max_llm_calls: 40
  max_strong_model_calls: 8

per_phase:
  classify: 2000
  compile_obligations: 4000
  plan: 6000
  execute_step: 8000
  repair: 10000
  finalize: 4000

context_policy:
  max_open_obligations_loaded: 8
  max_evidence_summaries_loaded: 12
  max_trace_events_loaded: 20
  full_artifact_loading: forbidden_by_default
```

如果超过预算，runtime 不应该继续盲目消耗 token，而应该：

```text
summarize state
persist open obligations
ask verifier for targeted evidence
or return not-proven with next evidence plan
```

## 10. Cache hit observability

要把 cache 命中率纳入 trace：

```yaml
llm_usage:
  provider: deepseek
  model: deepseek-v4-pro
  input_tokens: 50000
  prompt_cache_hit_tokens: 45000
  prompt_cache_miss_tokens: 5000
  output_tokens: 1200
  estimated_cost_usd: 0.003...
  stable_prefix_hash: sha256:...
  prompt_layout_version: v0.2
```

OpenAI 则记录：

```yaml
prompt_tokens_details:
  cached_tokens: 1920
```

你的评估指标需要包括：

```text
cache_hit_rate
cost_per_obligation_closed
cost_per_proven_task
cost_per_false_complete_prevented
```

## 11. 关键误区

### 误区 1：上下文越大越好

大上下文解决“能放下”的问题，不解决“模型能否稳定关注”的问题。1M context 不能替代 context router。

### 误区 2：cache hit 高就可以塞长规范

cache hit 高会降低账单，但仍可能增加延迟、注意力噪声、输出错误概率。规范应该编译成 obligations，而不是完整塞进 prompt。

### 误区 3：输出 token 被缓存

DeepSeek 官方说明硬盘缓存只匹配输入前缀，输出仍然重新推理。OpenAI prompt caching 也主要是 prompt side 的缓存。长输出仍然昂贵。

### 误区 4：缓存是 correctness

缓存不是验证。缓存只是更便宜地重复处理相同输入前缀。

## 12. 推荐结论

```text
DeepSeek V4 Pro cache 是你降低成本的强力工具；
但你的核心 token 优化应该是 cache-aware harness architecture。
```

具体就是：

```text
稳定前缀 + 动态尾部
Norm Pack 按需加载
open obligations only
Evidence by reference
verifier outside model
trace-first offline analysis
model tiering
budget-aware runtime
```

## Source notes

- DeepSeek Models & Pricing: https://api-docs.deepseek.com/quick_start/pricing
- DeepSeek Context Caching: https://api-docs.deepseek.com/guides/kv_cache/
- OpenAI Prompt Caching: https://developers.openai.com/api/docs/guides/prompt-caching
- Anthropic code execution with MCP: https://www.anthropic.com/engineering/code-execution-with-mcp
- AgentAssay: https://arxiv.org/abs/2603.02601
