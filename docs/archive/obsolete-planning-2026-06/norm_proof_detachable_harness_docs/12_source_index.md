<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 12. Source Index

本文件列出本次文档包引用和参考的官方资料、论文与标准。生成时间：2026-06-08，Asia/Tokyo。

## 官方产品 / 框架文档

1. Pi official site
   - https://pi.dev/
   - 用途：确认 Pi 的官方定位为 minimal agent harness，以及 extensions、skills、prompt templates、packages、providers、session tree 等能力。

2. Pi Documentation
   - https://pi.dev/docs/latest
   - 用途：确认 Pi 的 customization、programmatic usage、SDK、RPC Mode、JSON Event Stream Mode、sessions、compaction 等文档入口。

3. Pi AgentHarness lifecycle docs
   - https://github.com/earendil-works/pi/blob/main/packages/agent/docs/agent-harness.md
   - 用途：确认 AgentHarness 关注 session persistence、runtime configuration、resource resolution、operation locking、extension-facing mutation semantics 等生命周期问题。

4. GitHub Spec Kit
   - https://github.github.com/spec-kit/
   - 用途：确认 Spec Kit 的 spec-driven development 定位、`Spec → Plan → Tasks → Implement` 流程、multi-agent integration。

5. OpenAI Agents SDK guide
   - https://developers.openai.com/api/docs/guides/agents
   - 用途：确认 Agents SDK 适合应用拥有 orchestration、tool execution、approvals、state 的场景。

6. OpenAI Agents SDK Python docs
   - https://openai.github.io/openai-agents-python/
   - 用途：确认 agent loop、sandbox agents、guardrails、function tools、MCP tools、sessions、human-in-the-loop、tracing 等能力。

7. OpenAI Prompt Caching
   - https://developers.openai.com/api/docs/guides/prompt-caching
   - 用途：确认 prompt caching 自动启用、exact prefix match、1024 token 要求、static prefix / dynamic tail 最佳实践、cached_tokens usage 字段。

8. OpenAI Structured Outputs
   - https://developers.openai.com/api/docs/guides/structured-outputs
   - 用途：确认 Structured Outputs 可约束模型输出遵守 JSON Schema，适合 Task IR / obligation / result schema。

9. DeepSeek Models & Pricing
   - https://api-docs.deepseek.com/quick_start/pricing
   - 用途：确认 DeepSeek V4 Flash / V4 Pro 的 context length、max output、cache hit / miss / output pricing。

10. DeepSeek Context Caching
    - https://api-docs.deepseek.com/guides/kv_cache/
    - 用途：确认 DeepSeek Context Caching 默认启用、prefix unit 命中规则、prompt_cache_hit_tokens / prompt_cache_miss_tokens、best-effort、输出仍重新推理。

11. DeepSeek Agent Integrations
    - https://api-docs.deepseek.com/quick_start/agent_integrations/claude_code
    - 用途：确认 DeepSeek 支持以 Anthropic API 兼容方式接入 Claude Code 等 agent 工具。

12. Agent Skills specification repository
    - https://github.com/agentskills/agentskills
    - 用途：确认 Agent Skills 作为开放标准、可被多个 agentic clients 支持。

13. Anthropic Agent Skills article
    - https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
    - 用途：确认 Skill 是包含 SKILL.md、instructions、scripts、resources 的目录，agent 可动态发现和加载。

14. Claude Skills and MCP blog
    - https://claude.com/blog/extending-claude-capabilities-with-skills-mcp-servers
    - 用途：确认 MCP 负责连接，Skills 负责教 Claude 如何有效使用连接；二者组合用于团队 workflow。

15. Anthropic code execution with MCP
    - https://www.anthropic.com/engineering/code-execution-with-mcp
    - 用途：确认大量 MCP tools 直接进上下文会造成 token 开销；code execution / on-demand tool loading 可显著减少上下文使用。

16. MCP specification repository
    - https://github.com/modelcontextprotocol/modelcontextprotocol
    - 用途：确认 MCP repo 包含 specification、protocol schema、official docs，并提供 JSON Schema 兼容。

17. A2A official docs
    - https://a2a-protocol.org/latest/
    - 用途：确认 A2A 是 agent 间通信协作开放标准，最初由 Google 开发并捐给 Linux Foundation。

## 论文与研究

18. Beyond Task Completion: Revealing Corrupt Success in LLM Agents through Procedure-Aware Evaluation
    - https://arxiv.org/abs/2603.03116
    - 用途：支持“只看 task completion 会掩盖 corrupt success”的论证。

19. AgentAssay: Token-Efficient Regression Testing for Non-Deterministic AI Agent Workflows
    - https://arxiv.org/abs/2603.02601
    - 用途：支持非确定性 agent 需要 token-efficient regression、trace-first offline analysis、三值判定等方法。

20. PROV-AGENT: Unified Provenance for Tracking AI Agent Interactions in Agentic Workflows
    - https://arxiv.org/abs/2508.02866
    - 用途：支持 agentic workflows 需要 provenance graph 来追踪 prompts、responses、decisions、tools、downstream outcomes。

21. SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering
    - https://arxiv.org/abs/2405.15793
    - 用途：支持 agent-computer interface 设计影响 agent performance 的观点。

## 标准 / 工程实践

22. OpenTelemetry GenAI Semantic Conventions
    - https://opentelemetry.io/docs/specs/semconv/gen-ai/
    - 用途：支持 GenAI inputs/outputs、exceptions、metrics、model spans、agent spans 等可观测标准。

23. Open Policy Agent in CI/CD
    - https://www.openpolicyagent.org/docs/cicd
    - 用途：支持 policy-as-code guardrails、CI/CD 中验证配置、输出、组织策略。

24. Architecture Decision Records repository
    - https://github.com/architecture-decision-record/architecture-decision-record
    - 用途：支持 ADR 记录重要架构决策、上下文和后果的工程实践。

## 你上传的上下文

25. 落地创新.md
    - 用途：作为本次文档包的项目上下文基础，包括 terminal truth、task proof、not-proven、reviewed apply、durable task state、SP057-SP064、Norm-Proof Completion 设想、token 成本忧虑、可拆卸 harness 目标。
