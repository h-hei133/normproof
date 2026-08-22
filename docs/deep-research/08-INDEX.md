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

## 关键事实速查（本次研究实测，2026-08-22）

| 事实 | 数值 | 来源 |
| --- | --- | --- |
| src 模块 / 行数 | 305 / 69,846 | 实测 |
| 可达模块（4 编译入口闭包） | 88（16,867 行） | LimboMapper2 |
| 不可达模块 | 217（52,979 行；文档记 52,819，+160 漂移） | LimboMapper2 |
| 锁定不可达集的测试 | ~172 文件 / ~53,490 行 | LimboMapper2 |
| 表达式 kind / 上限 | 13 种；深度 8、操作数 32 | EvaluatorMapper2 |
| 编译闭包残留 | 10 个 closureId / 4 文件 717 行 | EvaluatorMapper2 |
| 规范包 | 6 目录，registry 仅注册 4（2 孤儿） | EvaluatorMapper2 + 实测 |
| judge:self 当前状态 | partial（acyclic advisory 失败，15 循环在不可达集） | 实测运行 |
| 目录文件限额 | 全部守住（core 9/9、cli-supervisor 10/10 等） | 实测 |
| 校准进度 | 计数器已建（阈值移植 PyExamine），任务已声明，4/9 增量已落；God Module 随体量增长（39→61 函数 @707→1,103 行，文件数不变）；快照与 runner 在 /tmp/np-cal | fac0bbc + assurance §1.9 + /tmp/np-cal 实测（2026-08-22） |

## 方法与证据说明

- **现行 vs 过期文档判别**依据 `docs/DOCS_STATUS.md` 层级：AGENTS.md（不变量）→ product-direction（方向）→ GOAL.md（当前任务输入）→ README/STRUCTURE（现状）→ system map（实现图）；`normproof-v2-plan` 与 v049 目录为历史记录；`current-state-audit.md` 为刻意不修订的日期测量。
- **代码事实**来自 Serena 符号导航、两个只读测绘代理（Stealth Ox Alpha）、直接命令核验（judge:self、包脚本、目录计数、grep 消费者）。子代理报告中的数字经抽样复核（可达性总数、包矩阵、脚本清单均独立验证一致）。
- **外部证据**：内置 web_search（多源交叉）+ TinyFish 深度抓取（arXiv 摘要原文、InfoQ《Agentic Fitness Functions》全文、spec-kit Discussion #4001 全文）。引用以抓取当日可见内容为准。

## 局限声明

1. 校准仍在进行中（GOAL 任务未完结），涉及"三臂比较"的判断均为条件式。
2. 外部生态检索快照为 2026-08-22，spec-kit 目录与 hook 生态变化可能快速过时。
3. 低价值分类中的"wire 成本/retire 成本"为静态评估，未经实际接线演练验证。
4. 本目录文档自身也会过期：其中断言应随 Block 9 裁决、校准完成、闭包迁移三个事件重新校对。
