<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 02. 外部趋势证据：为什么现在适合做 detachable harness

## 1. Pi：通用 agent host 正在变成“可改造底座”

Pi 官方首页把 Pi 定义为 `minimal agent harness`，并明确说要 “Adapt Pi to your workflows, not the other way around”。它支持 extensions、skills、prompt templates、themes，并能把这些打包成 Pi packages。Pi 文档进一步说明，它的核心保持小，扩展通过 TypeScript extensions、skills、prompt templates、themes、packages 实现，还提供 SDK、RPC Mode、JSON Event Stream Mode 等 programmatic usage。

这说明通用 agent 产品正在从“一体化工具”变成“可挂载能力的 host”。你的创新点如果是一个可拆卸 harness，就能顺着这个趋势，而不是和它竞争。

## 2. Spec Kit：spec-first 已经不是差异化本身

GitHub Spec Kit 官方文档的定位是：定义要构建什么，再交给任意 AI coding agent 实现。它的核心流程是：

```text
Spec → Plan → Tasks → Implement
```

并且支持多种 coding agent 集成，包括 Copilot、Gemini、Codex、Claude 等。它还强调每个阶段会产生 Markdown artifact，给 agent 结构化上下文，而不是临时 prompt。

这对你有两个含义：

```text
1. “先写 spec 再实现”已经会变成基础能力。
2. 你的差异必须从 spec artifact 升级到 proof obligation 和 terminal verdict。
```

你的创新不是“生成更好的 spec”，而是“spec/norm 是否产生了必须关闭的证明义务”。

## 3. OpenAI Agents SDK：成熟 agent runtime 正在把 state、guardrails、sandbox、tracing 纳入标准层

OpenAI Agents SDK 官方文档把 agent 描述为可以规划、调用工具、跨 specialist 协作并保留足够状态以完成多步工作的应用。它建议当应用需要拥有 orchestration、tool execution、approvals 和 state 时使用 Agents SDK。OpenAI Agents SDK Python 文档列出了一系列 runtime 能力：agent loop、sandbox agents、guardrails、function tools、MCP server tool calling、sessions、human-in-the-loop、tracing。

这说明单纯“能调模型和工具”已经不是前沿。真正可产品化的 agent 系统正在向：

```text
stateful runtime
sandboxed workspace
guardrails
human approval
trace/eval
resumable execution
```

发展。你的 harness 不需要重做这些通用 runtime，但必须能接入它们，并在其上提供更严格的 completion semantics。

## 4. Agent Skills：领域能力正在被封装成可复用、可迁移的包

Anthropic 对 Agent Skills 的定义是：包含 `SKILL.md` 的目录，其中组织了 instructions、scripts、resources，让 agent 能动态发现和加载，以更好地完成特定任务。官方文章还提到，agent 在启动时预加载每个已安装 skill 的 `name` 和 `description`，而不是一开始加载所有具体内容。这就是“渐进式披露”的工程思想。

Agent Skills 已经作为开放标准进入生态。这说明：

```text
领域 harness / skill / package 化是大趋势。
```

但 Skills 更偏“教 agent 怎么做”，你的 Norm-Proof Harness 更偏“判断 agent 有没有资格说完成”。两者可组合：

```text
Skill: procedural knowledge.
Norm Pack: proof obligations.
Harness: terminal verdict.
```

## 5. MCP / A2A：工具和 agent 互操作正在标准化

MCP 官方仓库说明它包含 MCP specification、protocol schema 和官方文档，TypeScript schema 也提供 JSON Schema 以兼容更多系统。A2A 官方文档把 A2A 定义为 AI agents 之间通信协作的开放标准，最初由 Google 开发，后捐给 Linux Foundation。

这进一步支持你不要把项目绑定在单一 host 上。未来 host、tool、agent 之间会越来越标准化，你的 harness 应该通过 adapter 接入：

```text
MCP: 接工具和外部上下文。
A2A: 接远程 agent / specialist。
Agent Skills: 接领域工作流知识。
Norm-Proof Harness: 接完成语义和证据判断。
```

## 6. Token 效率：官方趋势不是“更大 prompt”，而是按需加载、代码执行、缓存

Anthropic 关于 code execution with MCP 的文章指出，当 agent 接入大量 MCP tools 时，直接把所有工具定义和中间结果放进上下文会显著增加成本和延迟。它提出把 MCP tools 暴露成代码 API，让 agent 在执行环境中按需读取工具定义、过滤数据、处理结果。文章中的示例把 token 使用从 150,000 降到 2,000，节省 98.7%。

这对你的项目非常关键：

```text
不要把 Norm Pack、所有领域规则、所有历史 trace 都塞进 prompt。
要让 agent 只看到当前 task、open obligations、必要 schemas、必要 evidence summary。
大量证据、工具定义、历史 trace 留在执行环境或数据库里。
```

## 7. 论文趋势：从任务是否完成，转向“是否可信地完成”

PAE 论文指出，当前很多 LLM agent benchmark 主要评估任务是否完成，而不是如何完成；它在 tau-bench 上发现 27%-78% 的 benchmark-reported successes 是 corrupt successes，表面成功但隐藏过程或完整性违规。

AgentAssay 论文说明，非确定性 agent workflow 的回归测试不能简单依赖 deterministic pass/fail；它提出 stochastic three-valued verdicts、behavioral fingerprinting、trace-first offline analysis 等方法来降低测试成本。

PROV-AGENT 论文提出扩展 W3C PROV 和 MCP，以捕获 agentic workflows 中 prompts、responses、decisions、tools 和 downstream outcomes 的 provenance。

SWE-agent 论文则提出 Agent-Computer Interface，说明接口设计会显著影响 LM agent 在软件工程任务中的表现。

这些资料共同指向一个研究空白：

```text
大家都在做 better harness、better eval、better provenance、better interfaces。
但仍需要一种 runtime-level completion semantics：
什么条件下 agent 有资格宣称任务已经按规范完成？
```

你的 Norm-Proof Completion 可以正好填这个空白。

## 8. 你的新位置

```text
Spec Kit: define what to build.
Pi / Agents SDK / Claude Code: execute the work.
MCP / A2A: connect tools and agents.
Skills: package procedural knowledge.
OPA / verifiers: enforce local rules.
PROV / tracing: record what happened.
Your harness: decide whether completion is proven under task and domain obligations.
```

这就是你的差异化空间。

## Source notes

- Pi official site: https://pi.dev/
- Pi docs: https://pi.dev/docs/latest
- GitHub Spec Kit: https://github.github.com/spec-kit/
- OpenAI Agents SDK: https://developers.openai.com/api/docs/guides/agents
- OpenAI Agents SDK Python docs: https://openai.github.io/openai-agents-python/
- Agent Skills: https://github.com/agentskills/agentskills
- Anthropic Agent Skills article: https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
- Anthropic code execution with MCP: https://www.anthropic.com/engineering/code-execution-with-mcp
- MCP specification repository: https://github.com/modelcontextprotocol/modelcontextprotocol
- A2A official docs: https://a2a-protocol.org/latest/
- PAE: https://arxiv.org/abs/2603.03116
- AgentAssay: https://arxiv.org/abs/2603.02601
- PROV-AGENT: https://arxiv.org/abs/2508.02866
- SWE-agent: https://arxiv.org/abs/2405.15793
