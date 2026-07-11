# Norm Engineering Runtime research package

This package is historical research context. It preserves the original product-direction
analysis and early architecture vocabulary; it does not define current behavior, commands,
storage, proof truth, or implementation stages. Use `docs/architecture/NER_ARCHITECTURE.md`,
the current implementation map, code, and tests for present guidance.

> 生成日期：2026-06-06  
> 主题：如何把“规范化”从 prompt 提示升级为跨领域 Agent Runtime。  
> 核心命题：**真正的创新点不是再做一个 Spec Kit，而是构建一个跨领域 Normative Agent Runtime：让 Agent 在软件开发、数据分析、科研、生物、物理、数学、绘图、视频、3D 建模、论文写作等任务中，调用对应领域规范，并通过 gate、verifier、trace、human review 和 feedback-to-norm 机制完成可验证协作。**

---

## 文件说明

### 01_evidence_recent_agent_and_norms.md

证据链总览。整理了近期 Agent 产品、论文、工具协议和专业领域规范，说明为什么“规范化 Agent”不是空想，而是行业正在发生的方向。

重点：

- Spec Kit、AGENTS.md、Claude Skills、MCP、A2A、OpenAI Agents SDK、LangGraph；
- Agent-SafetyBench、τ-bench、SWE-agent、Agentless、AI Scientist、Co-Scientist、Lean 等论文/系统；
- 跨领域规范来源，如 FAIR、PRISMA、CONSORT、ARRIVE、SI、GUM、WCAG、ACES、OpenUSD。

---

### 02_positioning_vs_speckit_and_coding_agents.md

专门回答你的担忧：**如果别人使用 Codex/Claude + Spec Kit，是否会碾压你的创新点？**

结论：如果只做 spec workflow，会被复制；如果做跨领域规范运行时、可执行 gate、领域 Norm Pack、trace/replay、feedback-to-norm，则与 Spec Kit 拉开层级差异。

---

### 03_normative_agent_runtime_architecture.md

提出核心系统架构：Normative Agent Runtime。

包含：

- Task Classifier；
- Norm Pack Selector；
- Spec/Artifact Compiler；
- Context Router；
- Planner + Impact Analyzer；
- Gate Engine；
- Controlled Executor；
- Domain Verifier；
- Trace/Replay/Review；
- Feedback-to-Norm Learning Loop。

---

### 04_domain_norm_profiles.md

说明跨领域任务为什么需要不同 Norm Profile。

覆盖领域：

- 软件开发；
- 数据分析；
- 科研；
- 生物/生命科学安全；
- 物理/仿真；
- 数学形式化证明；
- 视觉设计/绘图；
- 视频制作；
- 3D 建模；
- 论文写作。

每个领域都列出风险、必需 artifacts、gates 和参考规范。

---

### 05_gate_engine_eval_trace.md

把规范落到执行层。解释 Gate Engine、Eval 和 Trace 如何配合，解决 prompt 规范不稳定的问题。

包含：

- G0-G10 gate 分类；
- gate 统一接口；
- schema validator、policy-as-code、static analysis、domain verifier；
- eval 集结构；
- trace/replay；
- feedback-to-norm 流程。

---

### 06_mvp_implementation_roadmap.md

给出落地路线。

建议 MVP 从三个领域起步：

1. 软件开发；
2. 数据分析；
3. 科研/论文写作。

阶段：

- MVP 0：Norm Reviewer；
- MVP 1：Task IR + Norm Pack Format；
- MVP 2：Spec Workspace Compiler；
- MVP 3：Gate Engine；
- MVP 4：受控执行器；
- MVP 5：双领域/三领域 demo。

---

### 07_schema_templates_and_repo_layout.md

提供可直接实现的文件结构和模板。

包含：

- `.agent/` 项目目录结构；
- Norm Pack 目录结构；
- `profile.yaml`；
- `task.yaml`；
- `claim_map.yaml`；
- `asset_manifest.yaml`；
- JSON Schema 示例；
- OPA/Rego 示例；
- Trace JSONL 示例；
- CLI 草案。

---

### 08_cross_domain_playbooks.md

把不同任务变成具体 playbook。

覆盖：

- 软件新增功能；
- 软件修 bug；
- 数据分析报告；
- 科研假设生成；
- 生物/医学文献综述与风险筛查；
- 物理/工程仿真；
- 数学证明；
- 绘图/视觉设计；
- 视频制作；
- 3D 建模；
- 论文写作。

---

### 09_risks_safety_governance.md

讨论项目本身的风险、安全和治理。

重点：

- 避免伪规范化；
- 避免过度自动化；
- 高风险领域 human-in-the-loop；
- 生物/医学安全；
- prompt injection；
- trace 隐私；
- Norm Pack 供应链风险；
- 安全 eval。

---

### 10_source_index.md

资料索引。集中列出所有重要论文、产品、标准、框架、规范来源，方便后续持续维护。

---

## 建议阅读顺序

如果你想快速判断创新点是否成立：

```text
01 → 02 → 03
```

如果你想开始做产品架构：

```text
03 → 05 → 06 → 07
```

如果你想证明跨领域价值：

```text
04 → 08 → 10
```

如果你担心安全和边界：

```text
09
```

---

## 最终定位建议

不要把项目叫做“Spec Agent”。这会让人直接联想到 Spec Kit。

更好的定位：

> **Normative Agent Runtime**  
> 面向跨领域复杂任务的可执行规范、可验证产物与可审计执行系统。

一句话版本：

> **我们不是让 Agent 更会自由发挥，而是让 Agent 在不同专业领域的规范约束下，稳定地产出可维护、可验证、可复现、可审计的工作成果。**

---

## 第一阶段最小可行产品

建议先做：

```text
Norm Reviewer + Task IR + Norm Pack + Gate Engine + Trace Store
```

首批支持：

```text
software-engineering
data-analysis
paper-writing / research-review
```

核心验证指标：

```text
普通 Agent 漏掉的问题，Norm Runtime 能否发现？
人类 review 轮次是否减少？
同一任务跨模型输出是否更稳定？
人类反馈能否沉淀为下次可执行 gate？
```

---

## 结论

这个创新点仍然有意义，但必须避开“写更好 spec”的低壁垒路线。

真正可防御的方向是：

```text
跨领域 Norm Pack
+ 可执行 Gate Engine
+ 领域 Verifier
+ Trace / Replay
+ Feedback-to-Norm
+ Eval Benchmark
```

也就是：

> **从 Prompt Engineering 走向 Norm Engineering。**
