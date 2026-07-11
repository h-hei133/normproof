# 10｜资料索引与可继续追踪的研究/产品清单

> 版本：2026-06-06  
> 用途：集中列出本组文档参考的近期论文、产品、标准和软件开发知识来源。后续可把该文件扩展为项目的 `source_index.md`。

---

## 1. Agent 产品与框架

### GitHub Spec Kit

- URL：https://github.com/github/spec-kit
- URL：https://speckit.org/
- 关键启示：AI 编程正在从“直接生成代码”转向 specification-driven development。你的项目应兼容该趋势，但往 runtime、gate、跨领域扩展。

### Anthropic Building Effective Agents

- URL：https://www.anthropic.com/research/building-effective-agents
- 关键启示：优先用简单 workflow，只有在必要时增加 Agent 自治；复杂框架可能增加调试难度。

### OpenAI Codex / AGENTS.md

- URL：https://developers.openai.com/codex/guides/agents-md
- URL：https://agents.md/
- URL：https://openai.com/codex/
- 关键启示：项目级 agent 指导文件正在标准化；但它们多是自然语言提示，不等于可执行规范系统。

### Claude Code / Skills

- URL：https://code.claude.com/docs/en/memory
- URL：https://github.com/anthropics/skills
- URL：https://claude.com/docs/skills/how-to
- URL：https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
- 关键启示：Skills 把专业流程封装为文件夹和资源，证明“模块化专业能力”有需求。你的项目可把 Skills 进一步升级为 schema/gate/verifier。

### MCP / A2A / AAIF

- URL：https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- URL：https://a2a-protocol.org/latest/
- URL：https://aaif.io/
- URL：https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation
- 关键启示：Agent 生态正在围绕工具协议、互操作、开放标准收敛。

### OpenAI Agents SDK / AgentKit

- URL：https://developers.openai.com/api/docs/guides/agents
- URL：https://openai.github.io/openai-agents-python/guardrails/
- URL：https://openai.github.io/openai-agents-python/human_in_the_loop/
- URL：https://openai.com/index/introducing-agentkit/
- 关键启示：guardrails、HITL、tracing 正在成为生产级 Agent 的默认能力。

### LangGraph / LangSmith / AutoGen

- URL：https://docs.langchain.com/oss/python/langgraph/persistence
- URL：https://docs.langchain.com/langsmith/home
- URL：https://github.com/microsoft/autogen
- URL：https://www.microsoft.com/en-us/research/publication/autogen-enabling-next-gen-llm-applications-via-multi-agent-conversation-framework/
- 关键启示：状态机、checkpoint、time travel、multi-agent orchestration 适合做 runtime 底座，但不提供领域规范库本身。

---

## 2. Agent 评估与可靠性论文

### Survey on Evaluation of LLM-based Agents

- URL：https://arxiv.org/abs/2503.16416
- 关键启示：Agent 评估要覆盖规划、工具使用、记忆、具体应用和通用 Agent，而不是只看一次性结果。

### τ-bench

- URL：https://arxiv.org/abs/2406.12045
- 关键启示：真实领域中，Agent 需要在多轮对话中调用工具并遵守 domain policy；当前 Agent 的一致性和规则遵循仍不足。

### Agent-SafetyBench

- URL：https://arxiv.org/abs/2412.14470
- URL：https://github.com/thu-coai/Agent-SafetyBench
- 关键启示：Agent 行为安全是独立问题，仅靠防御 prompt 不足。

### AgentBench / AgentBoard

- URL：https://arxiv.org/html/2308.03688v3
- URL：https://arxiv.org/abs/2401.13178
- 关键启示：需要多维度、过程型、可分析的 Agent 评估。

### SWE-agent / Agentless / SWE-bench Verified

- URL：https://arxiv.org/abs/2405.15793
- URL：https://arxiv.org/abs/2407.01489
- URL：https://www.swebench.com/verified.html
- 关键启示：接口设计影响 Agent 性能；受控流程有时比复杂自治更可靠；人类验证过的基准更适合评估工程 Agent。

### MCP-Bench

- URL：https://arxiv.org/abs/2508.20453
- 关键启示：复杂现实任务需要跨工具协调、参数控制、计划和推理。

---

## 3. 科研 Agent 与 AI for Science

### AI Scientist

- URL：https://arxiv.org/abs/2408.06292
- URL：https://sakana.ai/ai-scientist/
- 关键启示：科研流程可被拆成 idea、code、experiment、visualization、paper、review，但需要评审和实验验证。

### AI co-scientist / Co-Scientist

- URL：https://arxiv.org/abs/2502.18864
- URL：https://www.nature.com/articles/s41586-026-10644-y
- URL：https://deepmind.google/blog/co-scientist-a-multi-agent-ai-partner-to-accelerate-research/
- 关键启示：多 Agent 可以用于结构化科学思考和假设生成，但目标是辅助科学家，不是替代实验验证。

### Coscientist

- URL：https://www.nature.com/articles/s41586-023-06792-0
- 关键启示：LLM + 工具 + 机器人实验 API 可以执行复杂科学任务，但更凸显安全和审批 gate 的必要性。

### ChemCrow

- URL：https://www.nature.com/articles/s42256-024-00832-8
- URL：https://arxiv.org/abs/2304.05376
- 关键启示：领域工具能显著增强 LLM，但专家工具必须被规范化调度。

---

## 4. 数学与形式化验证

### Lean / mathlib

- URL：https://lean-lang.org/learn/
- URL：https://leanprover-community.github.io/
- 关键启示：数学和形式化验证领域提供了“机器可检查”的高置信验证路径。

### miniF2F / IMO Grand Challenge / Autoformalization

- URL：https://arxiv.org/abs/2109.00110
- URL：https://imo-grand-challenge.github.io/
- URL：https://arxiv.org/abs/2505.23486
- URL：https://arxiv.org/abs/2510.01346
- 关键启示：自然语言证明需要逐渐连接形式化表示和机器检查。

---

## 5. 软件工程规范与工具

### OpenAPI

- URL：https://www.openapis.org/
- URL：https://swagger.io/specification/
- 关键启示：API 契约可被机器读取、生成文档、生成测试，是软件 Norm Pack 的关键基础。

### C4 Model

- URL：https://c4model.com/
- 关键启示：架构图需要分层抽象，适合 Agent 生成和审查系统边界。

### ADR

- URL：https://adr.github.io/
- URL：https://github.com/architecture-decision-record/architecture-decision-record
- 关键启示：重要设计决策应记录上下文和后果。

### OPA / Semgrep

- URL：https://www.openpolicyagent.org/docs/cicd
- URL：https://semgrep.dev/docs/
- 关键启示：策略和代码规范可以转化为 CI/CD、commit、editor 阶段的自动检查。

### DORA / SRE / Team Topologies / Evolutionary Architecture

- URL：https://dora.dev/guides/dora-metrics/
- URL：https://sre.google/sre-book/service-level-objectives/
- URL：https://teamtopologies.com/key-concepts-content/team-interaction-modeling-with-team-topologies
- URL：https://evolutionaryarchitecture.com/
- 关键启示：工程效率、可靠性、组织结构和架构演进都可以转化为长期规范与指标。

---

## 6. 数据、科研复现与论文规范

### FAIR / Data Package / Great Expectations / PROV / RO-Crate

- URL：https://www.nature.com/articles/sdata201618
- URL：https://specs.frictionlessdata.io/table-schema/index.html
- URL：https://docs.greatexpectations.io/docs/home/
- URL：https://www.w3.org/TR/prov-dm/
- URL：https://www.researchobject.org/
- 关键启示：数据分析要有 schema、质量规则、来源追踪和复现包。

### EQUATOR / PRISMA / CONSORT / ARRIVE

- URL：https://www.equator-network.org/
- URL：https://www.prisma-statement.org/
- URL：https://www.bmj.com/content/340/bmj.c332
- URL：https://arriveguidelines.org/
- 关键启示：不同研究类型有不同 reporting checklist，Agent 应根据任务选择。

### ICMJE / COPE / CRediT

- URL：https://icmje.org/recommendations/
- URL：https://publicationethics.org/guidance-and-tools
- URL：https://credit.niso.org/
- 关键启示：论文写作和发表有伦理、作者贡献、利益冲突、报告透明度规范。

---

## 7. 生物安全与 AI 治理

### WHO / NIH / NIST / OECD

- URL：https://www.who.int/publications/i/item/9789240056107
- URL：https://osp.od.nih.gov/wp-content/uploads/NIH_Guidelines.pdf
- URL：https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-ai-rmf-10
- URL：https://www.oecd.org/en/topics/ai-principles.html
- 关键启示：高风险领域要有风险识别、审批、治理和责任边界。

---

## 8. 物理、仿真、测量

### SI / GUM / ASME V&V

- URL：https://www.bipm.org/en/publications/si-brochure/
- URL：https://www.nist.gov/pml/special-publication-811
- URL：https://www.bipm.org/documents/20126/2071204/JCGM_GUM-1.pdf
- URL：https://www.asme.org/codes-standards/publications-information/verification-validation-uncertainty
- 关键启示：单位、不确定度、模型 verification/validation 是物理和工程仿真的核心 gate。

---

## 9. 设计、视频、3D

### WCAG / ACES / OpenUSD / Blender

- URL：https://www.w3.org/TR/WCAG22/
- URL：https://acescentral.com/
- URL：https://www.smpte.org/standards/aces-standards
- URL：https://openusd.org/release/index.html
- URL：https://www.pixar.com/openusd
- URL：https://docs.blender.org/manual/en/latest/advanced/scripting/introduction.html
- 关键启示：创意工作也有规范，如可访问性、色彩管理、资产交换、脚本自动化、输出规格。

---

## 10. 后续持续跟踪建议

建议每月更新一次此 source index，重点跟踪：

1. Agent 标准：MCP、A2A、AGENTS.md、Skills。
2. Agent 评估：τ-bench、Agent-SafetyBench、MCP-Bench、SWE-bench。
3. AI for Science：Co-Scientist、AI Scientist、化学/生物实验自动化。
4. 形式化验证：Lean、autoformalization、theorem proving。
5. 各领域 reporting/checklist 标准更新。
6. 生产级 Agent 框架：OpenAI Agents SDK、LangGraph、AutoGen/Microsoft Agent Framework。
