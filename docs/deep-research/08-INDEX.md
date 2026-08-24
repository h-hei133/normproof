# 深度研究索引（Deep Research Index）

> docs/deep-research · 研究分支 `research/deep-research` · 基线提交 `369fb1c`（main @ 2026-08-21）· 研究日期 2026-08-22
>

## 阅读顺序建议

赶时间读 08（本文件）→ 04 → 06。系统了解按编号顺读。

## 文档清单

| 文件 | 内容概要 |
| --- | --- |
| **[01-feasibility.md](01-feasibility.md)** 可行性分析 | 技术可行性逐层核验（已证明部分/未证明部分）、需求侧真实性的外部锚（arXiv:2605.02741、SWE-bench 失效共识）、生态时机与竞争位形（agentic fitness functions 同构、spec-kit 执行层萌芽）、可行性判决表。结论：继续可行，重心从"能不能建"移向"打不打得中"。 |
| **[02-requirements.md](02-requirements.md)** 需求分析 | 三类用户场景、10 项功能需求与 10 项非功能需求的满足状态矩阵（每条带证据）、规范语言表达力缺口（需求 5/6/7/14/15）、被明确拒绝的需求复核、P0–P3 优先级建议。关键缺口：FP 率预算、豁免声明机制、spec-kit 工件读取。 |
| **[03-design.md](03-design.md)** 概要与详细设计 | as-built 设计记录：分层与依赖实测、一条判定路径的完整调用链、13 种表达式 kind 语法表、4 种收集源边界、写入门热路径结构、完成门共享链、编译闭包残留盘点、6 pack 矩阵、实验测量基建、权威模型落地。附 5 条设计审查发现（引擎领域词汇耦合等，符号级定位）。 |
| **[04-problems.md](04-problems.md)** 问题与改进方向 | P0–P8 九项问题账：因果主张未证+校准中断（P0）、70% 不可达与 D2 半执行（P1）、假阳性生存问题 n=1（P2）、引擎残留领域词汇五处（P3）、表达力天花板（P4）、文档漂移两处（P5）、测试错配（P6）、外部脆弱性（P7）、小缺陷账（P8）。每项带改进方案与优先级总表。 |
| **[05-architecture-clarity.md](05-architecture-clarity.md)** 架构清晰性的保持 | 清晰性现状测量（强项/弱项）、现有保持机制清单与强度评估、方向演进中的五种稀释力量前瞻、升级策略：机制义务化补全（可达数/孤儿包/引擎词汇三条新 guard）、Block 9 接线纪律、新边界三问、文档同步自动化边界。核心判断：清晰性不是额外工作，是同一纪律的持续应用。 |
| **[06-value-uplift.md](06-value-uplift.md)** 价值提升路径 | 已证价值三层与未证假设、生态位重估（窗口收窄）、V1–V7 提升杠杆：delegation 义务落地（最高优先，唯一破零类）→ 完成校准 → FP 率正式化 → spec-kit 集成卡位 → Block 9 裁决 → 独立审计重算 → 发布条件。含不做清单。 |
| **[07-low-value-code.md](07-low-value-code.md)** 低价值与负作用代码 | 全库可达性测绘基础上的四分类：明确累赘（孤儿包×2、virtual-host、operator-handoff、v2 协议稿——约 30 模块/4,900 行源码 + 大头测试）、抵押品（repair-control 等 ~100 模块，去向由三臂决定）、开发面（pi-shadow 保留但需正名）、待观察（closures/wildcard-matcher 不得误伤）。含租金账本与处置总表。 |
| **[09-block-audit.md](09-block-audit.md)** Block 逐一审计（2026-08-23） | 十个 Block 的"Delivered"声称逐条核验：命令实测 + 符号检查 + 文档对照。已完成 Block 的潜在风险（R1.1 按名推断 A4 残留、R2.1 终止性押在宿主行为上、R3.1/R7.2 ClaimMapContract 强转、R4.1 测量器口径事故、R5.1 delegation 类写时无感面积扩大等）；未完成 Block 的具体缺口与完成路径（Block 9 三批清单、Block 4 cohesion 前提）。附三个横切软肋：性能声称不随表面增长重测、vacuity 单工作区盲区、三方口径一致性缺失。 |
| **[10-experiment-research.md](10-experiment-research.md)** 实验研究：失败复盘与三臂设计（2026-08-23） | worksheet/2 失败与外部长时程代理研究逐条对表（35 分钟墙、非线性复合、context rot、结构侵蚀）；runner 超时分类改进。三臂现有设计七项不足（重复数无依据、效应量未知、处理强度高估、渲染无等价证明等）；改进提案：仿真功效分析定 N、SPRT 序贯决策、预注册中止规则、B 臂渲染等价测试、三方口径锁定套件、交错执行、每千行归一化；五条预测现在登记供事后打分；操作员启动清单八项。 |
| **[11-three-arm-preregistration.md](11-three-arm-preregistration.md)** 三臂预注册（2026-08-23，§8 已冻结） | GOAL 第 4 步的冻结设计：五条预测、三义务 pack 与散文渲染、仿真功效曲线（完全预防 6/臂；75% 抑制 12/臂）、SPRT 边界与中止规则、结果判读表。§8 记录操作员批准冻结。 |
| **[12-three-arm-results.md](12-three-arm-results.md)** 三臂结果报告（2026-08-24，经 2e0749d 复核修正） | 执行账（18 运行/14 完成/48 快照全测）；主结果 **C ≈ B < A**（A 4/4 触发 vs B 0/5 vs C 4/5；A vs B 精确置换 p≈0.0079）；D5 第二行判读；B 臂散文被当设计指令执行的机制发现；写门 Bash 盲区的审计证据与修复方向；预测打分表。 |
| **[13-direction-reassessment.md](13-direction-reassessment.md)** 方向重估（2026-08-24） | 三臂后的全面方向修正：三层重新定位（judge=权威仲裁↑、norm-pack=单源规范资产+双端渲染中枢↑、gate=可选会话反馈↓）；supervisor checkpoint 集群明确退役裁决（53 模块/14,300 src 行 + 19,757 测试行，保留六符号面）；hook 生态事实核查（Claude Code ~30 事件最完善、Codex 以 Bash 为中心、Gemini 有模型级拦截）；修订后方向声明："一套 pack，三种消费方式"；行动序列五步。 |
| **[14-origin-recheck.md](14-origin-recheck.md)** 回到起点：原始构想复核（2026-08-24，对 13 号 §4 的操作员异议修正） | 重读 innovation.md/problem.md 后修正 13 号的过宽裁决：supervisor 的价值不在"会话内强制"而在**判定-反馈-复验循环**（C6 环拦截-修复是 problem.md 完成判定问题的首个正面样本）；repair-control 改为拆解（指纹原语 + 循环骨架保留，状态机外壳退役）；completion-claim 对账思想并入完成门。结论：项目未偏离初衷——初衷两句分别由 norm pack 与 judge 循环承载。 |

## 关键事实速查（2026-08-24 更新：三臂完成后）

| 事实 | 数值 | 来源 |
| --- | --- | --- |
| src 模块 / 行数 | 305 / 69,846 | 实测 |
| 可达模块（4 编译入口闭包） | 88（16,867 行） | LimboMapper2 |
| 不可达模块 | 217（52,979 行；文档记 52,819，+160 漂移） | LimboMapper2 |
| 表达式 kind / 上限 | **14 种**（2026-08-23 增 `groupSizeUnder`）；深度 8、操作数 32 | EvaluatorMapper2 + 7866d4a |
| 编译闭包残留 | 10 个 closureId / 4 文件 717 行 | EvaluatorMapper2 |
| 规范包义务 | repo-eng 包 **19 条**（含 delegation advisory）；vacuity 17 有牙 / 0 空洞 / 2 already_failing | 实测 + 9473584 复测 |
| 校准进度 | **已收尾**：catalogue 3/3 完成，worksheet 1/3（增量 2 超单回合止损），dispatcher 1/3；God Module 纵向轨迹 39→61 函数 @707→1,103 行，文件数钉在 6；delegation 义务已于 7866d4a 建成、9473584 完成口径修正 | assurance §1.10 + tmp/np-cal 实测 |
| 目录文件限额 | 全部守住（core 9/9、cli-supervisor 10/10 等） | 实测 |
| **三臂结果** | **C ≈ B < A**（D5 行 2）：A 4/4 触发 vs B **0/5** vs C 4/5；A vs B 精确置换 p≈0.0079；B 臂模块数 3 倍于 A——散文被当设计指令执行 | 12-three-arm-results.md（2e0749d 复核） |
| 写门盲区 | Bash 包装 apply_patch 全程绕过判定（C 臂 2,242 次 PreToolUse / 0 次写义务评估）；完成门每增量仅拦一次（already_blocked_once） | 审计日志逐条解析 + 操作员复核 |
| supervisor 裁决 | checkpoint 集群明确退役：53 模块/14,300 src 行 + 19,757 测试行；保留六符号面（密封发布×3、指纹×2、工作区修订×1） | SupervisorReassess 逐符号审计 |

## 方法与证据说明

- **现行 vs 过期文档判别**依据 `docs/DOCS_STATUS.md` 层级：AGENTS.md（不变量）→ product-direction（方向）→ GOAL.md（当前任务输入）→ README/STRUCTURE（现状）→ system map（实现图）；`normproof-v2-plan` 与 v049 目录为历史记录；`current-state-audit.md` 为刻意不修订的日期测量。
- **代码事实**来自 Serena 符号导航、两个只读测绘代理（Stealth Ox Alpha）、直接命令核验（judge:self、包脚本、目录计数、grep 消费者）。子代理报告中的数字经抽样复核（可达性总数、包矩阵、脚本清单均独立验证一致）。
- **外部证据**：内置 web_search（多源交叉）+ TinyFish 深度抓取（arXiv 摘要原文、InfoQ《Agentic Fitness Functions》全文、spec-kit Discussion #4001 全文）。引用以抓取当日可见内容为准。

## 局限声明

1. 校准仍在进行中（GOAL 任务未完结），涉及"三臂比较"的判断均为条件式。
2. 外部生态检索快照为 2026-08-22，spec-kit 目录与 hook 生态变化可能快速过时。
3. 低价值分类中的"wire 成本/retire 成本"为静态评估，未经实际接线演练验证。
4. 本目录文档自身也会过期：其中断言应随 Block 9 裁决、校准完成、闭包迁移三个事件重新校对。
