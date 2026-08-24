# 方向重估：三臂之后（Direction Reassessment）

> docs/deep-research · 第二轮深度研究 · 分支 `research/deep-research` · 基线 `2e0749d` · 2026-08-24
>
> 三臂实验（C ≈ B < A，D5 行 2）落地后，对项目方向的全面重估：gate / norm-pack / judge 三层重新定位、v2 supervisor 回归裁决、hook 生态事实核查、既有研究文档的修正。**本文是方向建议，不是行为变更授权。**

## 0. 一段话结论

三臂实验没有杀死 NormProof——它杀死了 NormProof 的**一个卖点**（"写时拒绝优于提示交付"），同时意外证明了另一个被忽视的资产（**norm pack 的散文渲染是产品最强武器**）。方向修正的核心：从"gate 是差异化"转向 **"norm pack 是单源规范资产，judge 是无宿主权威仲裁，gate 降级为可选的会话内加速器"**；supervisor 的 checkpoint 语义集群（~53 模块/34,057 行含测试）从"待裁决抵押品"转为"明确退役"，仅提取三个纯函数符号面。

## 1. 新证据改变了什么

### 1.1 被驳倒的主张

| 原主张 | 出处 | 三臂证据 |
| --- | --- | --- |
| "prompt 不改变架构（p>0.8）" | differentiation.md 第 2 层、product-thesis.md | **B 臂 0/5 触发 + 模块数 3 倍于 A 臂**——这句散文被模型当设计指令执行了 |
| "gating > prompting"（中心因果） | evaluation-plan.md 主假设 | C ≈ B < A；A vs B p≈0.0079 精确置换 |
| "写时拒绝是最强干预形态" | checkpoint-architecture.md "This is the intervention the entire thesis rests on" | 写门对主测量类零次评估（Bash 盲区）；即便 blocking 完成门也每增量只拦一次 |

### 1.2 幸存并增强的主张

1. **Norm 内容有效**——无论通过什么渠道送达，这套规范确实让 agent 不产生 God Module。B 臂证明了内容价值。
2. **Judge 层完全独立且已建成**——LayerReposition 实测：judge 核心 ~4,400 行占代码库 80%，与 gate 共享的是引擎不是契约。
3. **确定性评估的精确度优势不变**——precision 83.8% 的文献数字未被触碰。

## 2. Hook 生态事实核查（2026-08 检索 + Claude Code 官方文档抓取）

操作员的体验判断被检索证实，且比预期更极端：

| 能力 | Claude Code | Codex CLI | Gemini CLI |
| --- | --- | --- | --- |
| 事件数 | **~30+ 全生命周期**（含 PostToolBatch、TaskCompleted、FileChanged、WorktreeCreate、Prompt/Agent-based hooks） | ~12（SessionStart/End、UserPromptSubmit、PreToolUse、PostToolUse、PermissionRequest、PreCompact、Stop、SubagentStart/Stop） | ~11（含独有的 BeforeModel/AfterModel/BeforeToolSelection——模型请求级拦截） |
| 处理器类型 | Command、HTTP、MCP Tool、Prompt-based、Agent-based | 仅 Command (Bash) | Command |
| 工具语义覆盖 | 全部具名工具 + MCP tools matcher | **以 Bash/shell 为中心**——非 shell 操作走 MCP 另行治理 | BeforeTool/AfterTool 泛型拦截 |
| 拦截能力 | deny + updatedInput 重写 + additionalContext | deny（PreToolUse）、block（Stop） | exit 2 阻断 |
| 成熟度定位 | "industry benchmark; production-grade governance" | Beta，需 `[features].codex_hooks = true` 显式开启 | Experimental |

**对项目的三个推论**：

1. **"wire 格式跨厂商标准化"只对了一半。** 事件名与 payload 形状趋同了，但**工具词汇表没有**——Codex 的 agent 把补丁包进 Bash 是其工具生态的自然结果（Claude Code 的 agent 用具名 Write/Edit 工具）。D8 说"对着契约构建"在事件层成立，在工具语义层不成立。
2. **Claude Code 是唯一能把 gate 层做全的宿主。** 其 PreToolUse 对全部具名工具触发（含 MCP tools matcher），且支持 updatedInput 重写。若 gate 层要继续，第一优先宿主应从 Codex 切换到 Claude Code。
3. **Gemini CLI 的 BeforeModel/BeforeModelSelection 揭示了第三条路**：在模型请求前注入规范上下文——这恰是 norm pack 散文渲染的程序化版本，值得跟踪。

## 3. 三层重新定位

### 3.1 Judge 层 → 权威真理仲裁（Ground-Truth Authority）【地位上升】

- 无宿主依赖、退出码 0/1/2 契约清晰、CI 集成天然。
- LayerReposition 实测可隔离性：gate 专用层 ~1,100 行（20%），judge 核心 4,400 行（80%）——**重心转移不需要伤筋动骨**。
- 改造点：(a) CI 报告输出规范化（SARIF/JUnit 格式，融入现有流水线生态）；(b) `open-obligations-summary.json` 的修复指导结构化升级。

### 3.2 Norm-Pack 层 → 单源规范资产 + 双端渲染中枢【地位跃升为产品核心】

这是三臂最大的战略发现。现状缺陷（LayerReposition 确认）：**`src/` 内不存在任何把 pack 渲染成散文的函数**；B 臂散文是手写的（`calibrationNormProse`），与 profile.json 存在阈值撕裂风险。

改造路线：
1. **`renderNormProfileToProse(profile)` 编译器**：pack → 散文单源生成（expression kind → 句式映射已有完整清单），消除手工漂移。
2. **双端输出**：同一 pack 渲染出 (a) 给 agent 的 prompt 段落（B 臂机制产品化）、(b) CLAUDE.md/AGENTS.md 追加段、(c) spec-kit 兼容格式。
3. **`.specify/` 集成**（工作量 Low-Medium，~250–350 行）：探测 `.specify/` 目录 → 编译 constitution/spec 为 pack 模板。不需要新 source kind——现有 file/file-set + record-projection 已覆盖。**证明引擎零改动。**

### 3.3 Gate 层 → 会话内快速反馈（降级为可选加速器）【地位下降】

诚实的新角色定义："实时方向盘"而非"强制执行者"。保留理由：即时反馈避免 agent 在错误路径上消耗上下文；哨兵类违规（环依赖）的兜底。

必须修的（否则 gate 连方向盘都算不上）：
- **Bash-patch 解析**：`parseWriteGateHookPayload` 扩展 Bash 命令内的 apply_patch/git apply/heredoc 提取。Update File 需要旧内容时执行**一次有界单文件读取**（~0.5ms，在预算内，与现有 stat/readdir 同级）；无法干净修补时安全降级为路径级规则 + `could_not_decide` 上报。
- **完成门多轮修复循环**：废除一刀切 `already_blocked_once`，改为 3 轮有界状态机（缺口收敛则继续 block 并输出下一轮指令；停滞或预算尽则放行移交 CI）。~30–50 行改动。

## 4. Supervisor v2 回归裁决

SupervisorReassess 逐符号审计的结论：**checkpoint 语义集群从"待裁决"转为"明确退役"**——新证据下它为之设计的场景（会话内多轮自动修复）已被证明无增益。

| 集群 | 裁决 | 规模 |
| --- | --- | --- |
| repair-control（状态机+快照+策略，9 个导出符号调用者全部为 0） | **退役**（先提取指纹函数） | 见下合并 |
| operator-handoff | **退役** | 合并计 |
| agent-delivery + packet-delivery | **退役** | 合并计 |
| agent-reconciliation + repair-result | **退役** | 合并计 |
| session-lifecycle + local-control + attach 系列 | **退役** | 合并计 |
| completion-claim | **退役** | 合并计 |
| proof-preview | **退役**（与完成门渲染重叠度≈0%，1,285 行对此无用） | 合并计 |
| proof-publication-store | **保留核心**（publishSealedProofPublication/commitProofPublication/inspectSealedProofPublication——密封发布是判定器基础设施） | 精简 |
| checkpoint/workspace-revision | **改造**（保留 observeWorkspaceRevision 哈希检测） | 精简 |
| **退役合计** | — | **53 模块 / 14,300 src 行 / 19,757 测试行** |

**最小保留符号面**（跨范式持久价值）：`publishSealedProofPublication`、`commitProofPublication`、`inspectSealedProofPublication`、`deriveSubstantiveProgressFingerprint`、`deriveGateEquivalenceFingerprint`、`observeWorkspaceRevision`——六个符号，纯函数，无持久化 loop 依赖。

> **⚠️ 操作员异议修正（2026-08-24，见 14-origin-recheck.md）**：上表把 repair-control 与 completion-claim 整体判退，裁决过宽——它把 supervisor 的价值等同于"会话内强制"，而 `innovation.md`/`problem.md` 的原始构想核心是"规范化 + 完成判定"，C 臂 C6 的环拦截-修复循环正是 problem.md 问题的首个正面样本。修正：repair-control **拆解而非整体退役**（提取指纹原语与"判定→反馈→修复→复验"循环骨架为 judge 复验模式；11 个 stop 原因中 `no_progress`/`repeated_gate_decision` 的语义由指纹承担）；completion-claim 的对账思想并入完成门改造。执行时以 14 号文档 §4 修正表为准。

## 5. 修订后的方向声明（替代 differentiation.md 的三层排序）

**新排序**（对照 D3 的旧三层）：

1. **检查什么（不变）**：架构结构——代码级分析不可达的信号。这条没变。
2. **规范如何维护（原"如何交付"）**：norm pack 作为机器可读的单源规范资产，编译出散文（给模型）、义务（给 judge）、配置（给 init）。
3. **何时判定（原"何时拦截"）**：CI 与本地 judge 是权威时点；会话内 hook 是可选的快速反馈层，按宿主能力分级启用（Claude Code 全量 > Gemini 部分 > Codex 反馈-only）。

**一句话新方向**：NormProof 从"agent 会话内的强制门禁"重新定位为 **"面向 AI 开发工作流的架构规范工程系统——一套 pack，三种消费方式：提示词编译、CI 判定、会话反馈。"**

## 6. 既有研究文档的修正清单

| 文档 | 过时结论 | 修正 |
| --- | --- | --- |
| 01-feasibility.md §0/§4 | "机制可行性部分证明" | 补充三臂结果引用；可行性判决表"因果机制"行更新为"已测：不支持 gate 增益" |
| 04-problems.md P0 | "校准中断" | 已解决（校准收尾+三臂完成），P0 应改写为"中心主张已测未获支持"+ Bash 盲区新缺陷 |
| 06-value-uplift.md V5/V7 | "接线批取决于三臂结果" | 结果已出：接线批转为退役批（§4 表） |
| 09-block-audit.md R2.1/R5.1 | "终止性押在宿主上"、"写时无感面积扩大" | 三臂证实两者都是真实风险而非理论风险 |
| 12-three-arm-results.md §6 第 4 条 | "修 Bash-patch 解析即可重跑 C 臂" | 操作员复核补充：完成门的 already_blocked_once 结构上限同样复现，需一并修 |
| INDEX.md | 快照表停在三臂前 | 更新至本轮 |

## 7. 下一步行动序列（按证据-回报排序）

1. **立即（零风险）**：Block 9 退役批按 §4 表扩大执行——新增 repair-control/agent-delivery/reconciliation/session-lifecycle 等，合计清退 14,300 src 行 + 19,757 测试行的租金；提取六个保留符号。
2. **短期（产品核心）**：`renderNormProfileToProse` 编译器 + init 的 `.specify/` 探测集成（F9 落地，卡位 spec-kit 生态）。
3. **中期**：judge 层 CI 输出规范化（SARIF/JUnit）；completion-gate 多轮修复状态机（若保留 gate 层）。
4. **条件性**：Bash-patch 解析 + C 臂重跑（仅当决定继续追求 gate 层差异化时）。
5. **持续**：FP 率测量（delegation 义务已有真实触发点可供核验）。

## 8. 本轮研究的证据来源

- 内部：三臂实验全量数据（48 快照实测、审计日志逐条解析）、两个只读子代理报告（SupervisorReassess 逐符号审计、LayerReposition 五问测绘）、`2e0749d` 操作员复核。
- 外部：Claude Code hooks 官方参考（TinyFish 抓取，~30 事件清单）、Codex/Gemini CLI hook 体系多源检索、2026 agentic fitness functions 与 harness engineering 文献。
