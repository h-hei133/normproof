# 01｜证据链：Agent 正在从“会执行”走向“受规范约束地执行”

> 版本：2026-06-06  
> 用途：为你的创新点提供外部证据。核心结论是：**Agent 领域的主线正在从单纯模型能力、Prompt 技巧，转向标准化接口、任务规范、可观测执行、评估与治理。** 但这些趋势目前大多是碎片化的，你的机会在于把它们做成跨领域的“规范运行时”。

---

## 1. 关键判断

你的创新点不应该被表述为“比 Spec Kit 更会写 spec”，而应该被表述为：

> **面向多领域复杂任务的 Normative Agent Runtime：将领域规范、任务契约、工具权限、验证门禁、过程追踪与人工反馈沉淀统一成可执行的规范系统，让 Agent 在软件开发、科研、数据分析、数学证明、图像/视频/建模等任务中，按照领域规范协助人类完成工作。**

这个判断有三层证据：

1. **Agent 产品层**正在把“上下文指令、工具 schema、技能包、项目规则”标准化。
2. **Agent 研究层**正在证明：复杂 Agent 的可靠性问题不是只靠更强模型解决，接口设计、评估、规则遵循、工具调用一致性都很关键。
3. **各专业领域层**本来就存在大量规范，如 FAIR、PRISMA、CONSORT、ARRIVE、SI、GUM、OpenAPI、C4、WCAG、ACES、OpenUSD、Lean 等。Agent 要跨领域工作，必须接入这些规范，而不是把所有任务都压缩成通用 prompt。

---

## 2. 产品与基础设施趋势

### 2.1 Spec-driven development 已经成为 AI 编程的新方向

GitHub Spec Kit 将 AI 编程从“直接写代码”推进到 **Spec → Plan → Tasks → Implement** 的阶段。其仓库说明还强调它可与 30+ AI coding agents 集成。这证明：**行业已经承认“先规范，再实现”的必要性**。

但 Spec Kit 的边界也很清楚：它主要服务软件开发，且重心仍是生成规范文档和任务拆解。你的项目应当继续往后推进到：**规范执行、规范验证、规范演化、跨领域规范库**。

参考：
- GitHub Spec Kit：https://github.com/github/spec-kit
- Spec Kit website：https://speckit.org/

### 2.2 Coding agents 正在使用项目级规则文件

OpenAI Codex 的 AGENTS.md、Claude Code 的 CLAUDE.md、Anthropic Skills 都表明：Agent 需要一种比普通 README 更面向执行的规则入口。Codex 会沿目录层级加载 AGENTS.md/override/fallback 文件，Claude Code 也支持 CLAUDE.md 与自动记忆。

这说明“规范文件”已经是行业基础方向。你的差异化不能只是“我也有规范文件”，而是要解决：

- 哪些规范被加载？
- 规范是否过期？
- 规范是否可验证？
- 规范是否因任务类型而不同？
- 规范是否能阻止错误动作？
- 人类反馈是否能升级为长期规范？

参考：
- OpenAI Codex AGENTS.md：https://developers.openai.com/codex/guides/agents-md
- AGENTS.md open format：https://agents.md/
- Claude Code memory：https://code.claude.com/docs/en/memory
- Anthropic Skills repo：https://github.com/anthropics/skills
- Claude Skills docs：https://claude.com/docs/skills/how-to

### 2.3 工具协议与 Agent 互操作正在标准化

MCP 明确要求工具具有 schema 元数据，工具通过标准方式暴露给模型。A2A 试图解决 Agent 与 Agent 之间的互操作。Linux Foundation 下的 Agentic AI Foundation 将 MCP、goose、AGENTS.md 纳入开源治理，说明 Agent 生态正在进入“标准基础设施”阶段。

这对你的项目的启示是：

> 不要把规范做成某个单一模型或单一 IDE 的插件，而要做成可跨模型、跨 Agent、跨工具协议复用的运行时层。

参考：
- MCP Tools Spec：https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- A2A Protocol：https://a2a-protocol.org/latest/
- Agentic AI Foundation：https://aaif.io/
- Linux Foundation AAIF announcement：https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation

### 2.4 运行时正在内置 guardrails、human-in-the-loop、tracing

OpenAI Agents SDK 已经把 guardrails、human-in-the-loop、sessions、tracing 纳入官方能力；LangGraph 的 checkpoint/persistence 支持 replay、time travel、fault-tolerance；LangSmith、OpenAI Evals、OpenTelemetry GenAI 语义规范都说明：Agent 不能再是黑盒。

你的项目可以把这些能力统一成：**规范运行时的审计、回放、评估与治理层**。

参考：
- OpenAI Agents SDK Guardrails：https://openai.github.io/openai-agents-python/guardrails/
- OpenAI Agents SDK HITL：https://openai.github.io/openai-agents-python/human_in_the_loop/
- OpenAI Agents SDK overview：https://developers.openai.com/api/docs/guides/agents
- LangGraph persistence：https://docs.langchain.com/oss/python/langgraph/persistence
- LangSmith docs：https://docs.langchain.com/langsmith/home
- OpenTelemetry GenAI semantic conventions：https://opentelemetry.io/docs/specs/semconv/gen-ai/

---

## 3. 论文证据：为什么“更强模型”仍不足够

### 3.1 Agent 评估研究说明：最终成功率不够，要看过程与失败模式

《Survey on Evaluation of LLM-based Agents》系统分析了 Agent 评估的方向，包括规划、工具使用、记忆、特定应用基准、通用 Agent 基准和评估工具。这说明 Agent 可靠性已经不是简单问答准确率问题，而是过程型系统问题。

参考：
- Survey on Evaluation of LLM-based Agents：https://arxiv.org/abs/2503.16416

### 3.2 τ-bench 证明：领域规则遵循和多轮工具交互仍很难

τ-bench 评估 Agent 在真实领域中与用户、API 工具、领域 policy 文档交互的能力。论文指出，哪怕是强函数调用 Agent，在某些场景中的任务成功率和多次运行一致性仍然不足。这直接支持你的命题：**Agent 的问题不是只会不会调用工具，而是能否稳定遵守领域规则。**

参考：
- τ-bench：https://arxiv.org/abs/2406.12045

### 3.3 Agent-SafetyBench 证明：仅靠防御 prompt 不足

Agent-SafetyBench 覆盖 349 个交互环境、2000 个测试用例、8 类安全风险和 10 种失败模式。论文结论强调当前 Agent 存在鲁棒性和风险意识不足，并指出只依赖防御 prompt 不足以解决安全问题。

这与你对 prompt 规范化的担忧完全一致：**prompt 不是规范系统，最多是规范提示。**

参考：
- Agent-SafetyBench：https://arxiv.org/abs/2412.14470
- GitHub repo：https://github.com/thu-coai/Agent-SafetyBench

### 3.4 SWE-agent 与 Agentless 给出两个相反但互补的证据

SWE-agent 提出 Agent-Computer Interface，认为 Agent 也是一种“终端用户”，需要专门设计的接口来操作代码库、测试和文件。Agentless 则质疑复杂自治 Agent 的必要性，提出 localization、repair、validation 等更简单、更受控的流程。

这两篇共同支持你的设计原则：

- 不是所有地方都要让 Agent 自治；
- 关键是让 Agent 通过合适的接口和受控流程工作；
- 越复杂的任务越需要“规范化交互界面”。

参考：
- SWE-agent：https://arxiv.org/abs/2405.15793
- Agentless：https://arxiv.org/abs/2407.01489
- SWE-bench Verified：https://www.swebench.com/verified.html

### 3.5 科研 Agent 说明：科学工作流正在被 Agent 化，但必须依赖严格流程

AI Scientist、AI co-scientist、Coscientist、ChemCrow 都表明 AI Agent 已经开始进入科研任务：生成假设、写代码、执行实验、调用工具、撰写论文、自动评审、化学工具调用等。

但这些系统的可靠性不来自一句“请科学严谨”，而来自任务流程、工具集、评审环节、实验验证和领域工具。

参考：
- AI Scientist：https://arxiv.org/abs/2408.06292
- AI Scientist project：https://sakana.ai/ai-scientist/
- AI co-scientist / Co-Scientist：https://www.nature.com/articles/s41586-026-10644-y
- Google DeepMind Co-Scientist：https://deepmind.google/blog/co-scientist-a-multi-agent-ai-partner-to-accelerate-research/
- Coscientist：https://www.nature.com/articles/s41586-023-06792-0
- ChemCrow：https://www.nature.com/articles/s42256-024-00832-8

### 3.6 数学 Agent 说明：可验证性是高可靠任务的终点

数学领域中，Lean、miniF2F、autoformalization、IMO Grand Challenge、Aristotle 等方向说明：当任务要求高确定性时，自然语言推理必须逐渐连接到机器可检查的形式系统。

这给你的跨领域系统提供一个重要原则：

> 每个领域都要尽量寻找自己的“可验证终点”：软件是测试与类型系统，数据是 schema 与统计复现，数学是 Lean/Coq/Isabelle，物理是单位/不确定度/V&V，论文是报告清单与引用证据，视频/建模是资产清单、分镜、色彩和渲染规范。

参考：
- Lean：https://lean-lang.org/learn/
- miniF2F：https://arxiv.org/abs/2109.00110
- Autoformalization survey：https://arxiv.org/abs/2505.23486
- IMO Grand Challenge：https://imo-grand-challenge.github.io/
- Aristotle：https://arxiv.org/abs/2510.01346

---

## 4. 专业领域规范证据

你的“跨领域规范 Agent”不是凭空发明。各领域早就存在规范，只是没有被 Agent runtime 系统性吸收。

| 领域 | 已有规范/工具 | 对 Agent 的启示 |
|---|---|---|
| 软件/API | OpenAPI、C4、ADR、OPA、Semgrep、DORA | 需求、接口、架构、策略、静态分析都可机器化 |
| 数据分析 | FAIR、Frictionless Table Schema、Great Expectations、W3C PROV、RO-Crate | 数据 schema、质量规则、来源追踪、复现包 |
| 医学/生命科学论文 | EQUATOR、PRISMA、CONSORT、ARRIVE、ICMJE、COPE、CRediT | 研究报告必须对齐具体研究类型清单 |
| 生物安全 | WHO life sciences guidance、NIH Guidelines | 高风险任务需要 biorisk gate 与 human approval |
| 物理/仿真 | SI、GUM、ASME V&V/VVUQ | 单位、测量不确定度、模型验证/确认 |
| 数学 | Lean、mathlib、miniF2F、formal proof | 高置信结论应可形式验证 |
| 设计/视频/3D | WCAG、ACES、OpenUSD、Blender API | 视觉产物也有可检查的资产、色彩、可访问性、场景结构规范 |

参考：
- OpenAPI：https://www.openapis.org/
- C4 Model：https://c4model.com/
- OPA CI/CD：https://www.openpolicyagent.org/docs/cicd
- Semgrep：https://semgrep.dev/docs/
- FAIR：https://www.nature.com/articles/sdata201618
- PRISMA：https://www.prisma-statement.org/
- ARRIVE：https://arriveguidelines.org/
- ICMJE：https://icmje.org/recommendations/
- WHO responsible life sciences：https://www.who.int/publications/i/item/9789240056107
- BIPM SI：https://www.bipm.org/en/publications/si-brochure/
- JCGM GUM：https://www.bipm.org/documents/20126/2071204/JCGM_GUM-1.pdf
- WCAG 2.2：https://www.w3.org/TR/WCAG22/
- ACES：https://acescentral.com/
- OpenUSD：https://openusd.org/release/index.html

---

## 5. 证据导出的产品结论

这些资料共同指向一个清晰机会：

1. **Spec Kit 证明“规范先行”有需求，但它不是跨领域规范运行时。**
2. **AGENTS.md / Skills 证明“模块化指导”有需求，但它们多是自然语言工作流，不保证可执行验证。**
3. **MCP / A2A 证明接口标准化有需求，但它们不定义领域任务规范。**
4. **OpenAI Agents SDK / LangGraph 证明运行时治理有需求，但它们是通用框架，不内置跨领域规范库。**
5. **Agent-SafetyBench / τ-bench 证明仅靠 prompt 和强模型不足，规则遵循与安全仍是痛点。**
6. **科研、数学、数据、视频、建模领域证明专业任务天然依赖领域规范。**

因此，你的创新点可以聚焦为：

> **把“各领域人类专家工作中的规范”转化为 Agent 可读取、可执行、可验证、可追踪、可演化的 Norm Pack，并用统一 Runtime 调度它们。**

---

## 6. 最重要的一句话

**你的对手不是 Spec Kit，而是“通用 Agent + 若干人工约定”。你的机会是把人工约定升级为跨领域、可验证、可治理的规范基础设施。**
