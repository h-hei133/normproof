<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 01. 核心回答：可拆卸 harness 是正确方向，但必须做成“完成判定层”而不是“规范提示词层”

## 1. 结论

你应该把当前创新点做成可拆卸 harness。更准确地说，它应该是：

```text
Trusted Norm-Proof Completion Harness
可信规范证明完成型 harness
```

它不是一个新的通用 agent，也不是 Spec Kit 的替代品，而是一个可以挂载到不同 agent host 上的**完成真相层**：

```text
Host agent: 负责执行、工具调用、编辑、生成、探索。
Your harness: 负责“凭什么能宣称完成”。
```

这个方向能解决三个关键问题：

1. 你不必和 Pi、Codex、Claude Code、Cursor 竞争生成能力。
2. 你的创新点不会因为原项目 runtime 发展失败而失败。
3. 你的论文贡献可以落在新的完成语义：`Norm-Proof Completion`，而不是“把一些已有工具拼起来”。

## 2. 你不应该转向做什么

不要把创新点做成：

```text
一套超长 system prompt
一套普通 checklist
一个 Spec Kit 风格的文档生成器
一个新的通用 coding agent
一个必须接管所有工具调用的完整框架
```

这些方向不是不能做，而是很容易被现有产品吞掉。Spec Kit 已经把 `Spec → Plan → Tasks → Implement` 这种 spec-first 流程普及到多种 coding agent，Pi 官方也明确定位为可扩展的 minimal agent harness。你的差异不能停留在“也有规范文件”。

你的差异应该是：

```text
普通 agent 说：我完成了。
Spec-first agent 说：我按计划完成了。
你的 harness 说：这些 blocking proof obligations 已由 terminal evidence 关闭，所以它有资格被判定为 complete；否则只能是 not-proven。
```

## 3. DeepSeek V4 Pro 缓存算不算省 token？

算，但要精确定义：它主要节省**计费输入 token 成本和部分 prefill 延迟**，并不自动解决上下文污染、模型漏看、规范过重、证据不可验证这些问题。

DeepSeek 官方文档显示，V4 Pro 的 1M input tokens cache hit 价格是 `$0.003625`，cache miss 是 `$0.435`，output 是 `$0.87`。也就是说，在命中情况下，V4 Pro 输入缓存价格约为未命中的 `1/120`。DeepSeek 的 Context Caching 默认启用，请求之间如果有重叠前缀并形成可命中的 cache prefix unit，重叠部分会算作 cache hit；响应 usage 中会返回 `prompt_cache_hit_tokens` 和 `prompt_cache_miss_tokens`。但 DeepSeek 也明确说明缓存是 best-effort，不保证 100% 命中，并且硬盘缓存只匹配输入前缀，输出仍然重新推理。

OpenAI Prompt Caching 也有类似方向：官方文档说明缓存自动启用，静态内容应放在 prompt 前部，动态内容放在末尾；cache hit 依赖 exact prefix match。OpenAI 文档还指出 prompt caching 对符合条件的请求可降低输入 token 成本和延迟，但这仍然是“更便宜地处理重复前缀”，不是“让模型看到更少内容”。

所以你的策略应该是：

```text
Prompt caching 是账单优化层；
Context Router 是上下文优化层；
Proof Obligation Ledger 是完成语义层；
Verifier / Evidence Store 是可信判断层。
```

不要把缓存当成唯一解。缓存让“大量重复规范前缀”更便宜，但真正让系统可持续的是：规范不全塞进 prompt，而是按任务、领域、开放义务、证据缺口动态加载。

## 4. 可拆卸 harness 的产品定位

推荐定位：

```text
一个可嵌入到任意 agent host 的 completion governance layer。
```

它对外暴露的是一组 host-neutral API：

```text
init_task
select_norm_pack
compile_obligations
pre_action_check
post_tool_observe
post_write_review
bind_evidence
verify_obligations
repair_gap
finalize_result
export_trace
```

它对 host 的要求很少：host 只需要把 task、tool call、write diff、artifact、test result、final answer 等事件转交给 harness。harness 不必一开始控制所有工具，也不必一开始实现所有 agent loop。

## 5. “Pi 上限高”对你意味着什么

Pi 官方把自己称为 minimal agent harness，并强调可以通过 extensions、skills、prompt templates、themes、packages 自定义；官方文档还列出了 SDK、RPC、JSON Event Stream 等 programmatic usage。这个方向非常适合你的策略：

```text
Pi 负责 agent loop / terminal UX / provider / session tree；
你的 harness 作为 extension 或外部 sidecar 接收事件、检查写入、归约 proof、输出 verdict。
```

不建议早期深度 fork Pi。更稳妥的是做三层适配：

```text
Level 1: Sidecar wrapper
  用 CLI/RPC/JSON event stream 包住 host，收集事件并生成 norm report。

Level 2: Extension adapter
  在 Pi extension hook 中拦截 write/edit/bash/result 事件，做 pre/post checks。

Level 3: Native package
  当 API 稳定后，把 norm packs、skills、prompt templates、verifiers 打包成 Pi package。
```

## 6. 最小转向决策

从今天起，你项目内部的创新点应该这样调整：

```text
从：主 agent runtime 的内置可信功能
到：host-neutral Trusted Norm-Proof Completion Harness
```

具体第一步不是接 Pi，而是先把内部能力抽象为独立 API：

```text
Truth Kernel 不再依赖你的 QueryEngine；
Proof Obligation Ledger 不再依赖某个具体 workspace；
Evidence Store 不再假设只有代码文件；
Result Verdict 不再只服务 coding task；
Adapter 层负责把 Pi / CLI / Codex / Claude Code 的事件转成统一 Harness Event。
```

## 7. 最小成功标准

第一阶段完成后，你应该能做到：

```text
同一个任务在你的原项目中运行：harness 能产出 task verdict + norm verdict。
同一个任务由 Pi 或其他 agent 执行：harness 能在 shadow mode 下产出同样结构的 verdict。
同一份 norm pack 不需要改核心代码即可切换 host。
缺 proof 时，不论 host 怎么声称成功，harness 都只能输出 not-proven。
```

这就是“可拆卸”的本质。

## Source notes

- Pi official site: https://pi.dev/
- Pi docs: https://pi.dev/docs/latest
- DeepSeek Models & Pricing: https://api-docs.deepseek.com/quick_start/pricing
- DeepSeek Context Caching: https://api-docs.deepseek.com/guides/kv_cache/
- OpenAI Prompt Caching: https://developers.openai.com/api/docs/guides/prompt-caching
- GitHub Spec Kit: https://github.github.com/spec-kit/
