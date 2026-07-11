# 02｜差异化定位：为什么不是“Codex/Claude + Spec Kit”就能碾压你

> 版本：2026-06-06  
> 用途：回答你的核心担忧：如果别人用通用 Agent 产品，再加 Spec Kit，是否就能复制或碾压这个创新点？

---

## 1. 先承认一个事实

如果你的创新点只是：

```text
用户需求 → 生成 spec → 生成 plan → 生成 tasks → 让 Codex/Claude Code 写代码
```

那确实会被 Spec Kit、Codex、Claude Code、Cursor、GitHub Copilot、Devin 等产品快速覆盖。因为这是**流程层创新**，壁垒不够高。

真正值得做的是：

```text
用户任务
→ 任务类型识别
→ 领域规范选择
→ 规范包编译
→ 上下文路由
→ 受控执行
→ 门禁验证
→ 过程追踪
→ 人类反馈沉淀
→ 规范库演化
```

也就是从 **Spec-driven development** 变成 **Norm-driven work execution**。

---

## 2. Spec Kit 的强点与边界

### 2.1 Spec Kit 的强点

Spec Kit 把 AI 编程前移到需求和计划阶段，强调先明确“what”和“why”，再实现。这对减少 AI 编程中的随机性很有帮助。

它的典型价值：

- 避免用户一句话直接变成代码；
- 让需求、计划、任务成为可见 artifact；
- 适配多种 coding agent；
- 适合软件项目的 spec-first 开发。

参考：
- GitHub Spec Kit：https://github.com/github/spec-kit
- Spec Kit website：https://speckit.org/

### 2.2 Spec Kit 的边界

Spec Kit 并不天然解决以下问题：

1. **跨领域规范差异**：科研、生物、物理、数学、视频、3D 建模的规范与软件开发不同。
2. **规范是否被执行**：spec 写得好，不代表 Agent 实现时不会偏离。
3. **规范是否可验证**：自然语言 spec 不能直接 pass/fail。
4. **工具调用是否受控**：Spec Kit 不等于工具权限系统。
5. **人类反馈是否沉淀为规范资产**：review comment 往往还是一次性修正。
6. **过程是否可回放**：无法回答“Agent 当时为何这样做”。
7. **模型差异是否被抹平**：弱模型仍可能不遵守或误解规范。

所以 Spec Kit 是一个很好的外部验证：它证明“规范先行”方向正确；但它也给你划出差异化空间：**规范运行时、领域规范库、可验证门禁、跨任务类型治理**。

---

## 3. 对比矩阵

| 能力 | Spec Kit + Coding Agent | AGENTS.md / CLAUDE.md / Skills | OpenAI Agents SDK / LangGraph | 你的 Normative Agent Runtime |
|---|---|---|---|---|
| 软件 spec-first | 强 | 弱/中 | 取决于实现 | 强 |
| 跨领域任务规范 | 弱 | 中，靠手写 skill | 弱，框架中立 | 核心能力 |
| 规范可执行 | 弱 | 弱/中，通常是指令 | 中，支持 guardrail 但无领域规范 | 强 |
| 规范可验证 | 弱 | 弱 | 中 | 强 |
| 任务类型识别 | 中 | 弱/中 | 取决于实现 | 核心能力 |
| 受控工具调用 | 取决于 agent | 取决于平台 | 强 | 强，并与领域 gate 绑定 |
| Trace/replay | 取决于 agent | 弱 | 强 | 强，并绑定规范版本 |
| Feedback→Norm | 弱 | 中，自动记忆但不可控 | 取决于实现 | 核心能力 |
| 安全/合规策略 | 弱 | 弱/中 | 中/强 | 强，并可 domain-specific |
| Moat | 低到中 | 中 | 框架层 | 规范库 + 验证器 + 数据 + 工作流闭环 |

---

## 4. 你真正应该构建的壁垒

### 4.1 壁垒一：Domain Norm Packs

不是一个 prompt，而是一组领域规范包：

```text
norm-packs/
  software-engineering/
  data-analysis/
  scientific-research/
  biology-safe-research/
  physics-simulation/
  formal-math/
  visual-design/
  video-production/
  3d-modeling/
  paper-writing/
```

每个 Norm Pack 包含：

```text
profile.yaml            # 领域任务类型与适用范围
schemas/*.json          # 结构化输入输出
checklists/*.md         # 人类可读清单
policies/*.rego         # 可执行策略
verifiers/*.yaml        # 测试/验证器声明
examples/*              # 正反例
risk_model.md           # 风险与升级条件
sources.md              # 规范来源
```

这不是 Spec Kit 的替代，而是**跨领域规范层**。

### 4.2 壁垒二：Norm Compiler

用户需求不是直接变成 spec，而是先通过 Norm Compiler：

```text
user intent
→ task classification
→ domain norm selection
→ required artifacts
→ gates
→ verifier plan
→ execution permissions
```

例如：

```yaml
input: "帮我分析这个 CSV 并写一份商业洞察报告"
compiled_norms:
  domain: data-analysis
  required_artifacts:
    - data_dictionary
    - cleaning_log
    - assumptions
    - analysis_notebook
    - figure_claim_map
  gates:
    - schema_validation
    - missing_value_policy
    - chart_claim_traceability
    - reproducibility
```

这一步是“从需求到规范约束”的核心能力。

### 4.3 壁垒三：Gate Engine

Spec Kit 主要生成文档，你要让规范进入 pass/fail 系统。

```text
G0 任务完整性
G1 领域规范匹配
G2 输入数据/资源合法性
G3 计划与影响分析
G4 工具权限
G5 产物结构
G6 领域验证
G7 安全与伦理
G8 可复现性
G9 交付质量
G10 规范漂移
```

这会显著区别于“写得很好的 prompt”。

### 4.4 壁垒四：Trace 与 Norm Version 绑定

你的 trace 不只记录“调用了哪个工具”，还要记录：

```yaml
norm_trace:
  task_id: task_2026_0606_001
  domain_profile: data-analysis@0.3.1
  selected_gates:
    - schema_validation@1.0.0
    - provenance_required@0.2.0
  artifacts_generated:
    - data_dictionary.md
    - analysis.ipynb
    - claim_map.yaml
  failed_gates:
    - chart_claim_traceability
  human_decisions:
    - approved_scope_reduction
```

这样才能回答隐形 bug 的根源：是模型错、规范错、gate 漏了，还是用户需求本身不完整。

### 4.5 壁垒五：Feedback-to-Norm 学习闭环

人类反馈不能只留在聊天记录里。它要进入一个“规范变更流程”：

```text
human feedback
→ classify feedback
→ propose norm patch
→ run regression examples
→ human approve
→ merge norm pack
→ future tasks inherit
```

这会形成可积累资产。Spec Kit 的流程可以被复制，但长期积累的规范库、失败案例、验证器和领域数据集不容易复制。

---

## 5. 反击“通用 Agent + Spec Kit”的产品叙事

你可以这样定位：

> Spec Kit 解决的是“让 AI 编程前有一份好 spec”。我们解决的是“让 AI 在各类专业任务中遵守领域规范，并把规范变成可执行、可验证、可审计、可演化的运行时”。

或者更直接：

> Spec Kit 是软件开发的 spec workflow；Normative Agent Runtime 是跨领域复杂工作的规范操作系统。

---

## 6. 你应该避免的同质化陷阱

### 陷阱一：只做更复杂的 spec 模板

模板很容易复制。真正要做的是模板背后的 schema、gate、verifier 和 trace。

### 陷阱二：只支持软件开发

只支持软件开发会被 Codex、Claude Code、Cursor、Devin、Spec Kit 夹击。你要从一开始设计跨领域内核，但 MVP 可以先选 2-3 个领域。

建议首批领域：

1. 软件开发：因为容易验证，有现成工具链。
2. 数据分析：schema、数据质量、可复现性清晰。
3. 论文/科研写作：规范多、需求强、能体现跨领域能力。

### 陷阱三：把“规范”做成知识库

知识库只能检索，不会执行。你要做的是：

```text
knowledge base + schema + gate + verifier + trace + learning loop
```

### 陷阱四：只做 Agent，而不做规范资产

通用 Agent 越强，你越难竞争。你要把模型当执行器，把规范资产当核心资产。

---

## 7. 可防御的创新命名

建议你不要叫“Spec Agent”，而使用更有差异化的词：

- **Normative Agent Runtime**
- **Spec-as-Code Agent Runtime**
- **Domain Norm Runtime**
- **NormPack Agent OS**
- **Verified Workflow Agent**
- **Agent Governance Runtime**

其中我最推荐：

> **Normative Agent Runtime：A cross-domain runtime for executable norms, verifiable artifacts, and auditable agent work.**

中文：

> **规范驱动 Agent 运行时：面向跨领域复杂任务的可执行规范、可验证产物与可审计执行系统。**

---

## 8. 结论

“Codex/Claude + Spec Kit”会碾压的，是一个“只会生成 spec 的 Agent”。

它碾压不了的是：

1. 一套跨领域 Norm Pack 体系；
2. 一个可执行 Gate Engine；
3. 一个绑定规范版本的 trace/replay 系统；
4. 一个 Feedback-to-Norm 的学习闭环；
5. 一批领域验证器和评估集；
6. 一个把人类专业规范转化为机器可执行工作流的产品生态。

你的创新点必须从“规范文档”上升到“规范基础设施”。
