# 需求分析（Requirements）

> 深度研究 · docs/deep-research · 基线提交 `369fb1c`
>
> 从产品论点、方向文档与代码现状推导需求全集，标注每条需求的满足状态与证据。区分：已满足、部分满足、未满足、被明确拒绝（scope-control 的 not-doing）。

## 1. 用户与场景

| 用户层 | 场景 | 规范来源 | 现状 |
| --- | --- | --- | --- |
| 非专家（problem.md 目标用户） | 用 agent 产品建项目，无法描述干净架构 | 打包规范包，零配置 | `normproof init` 已交付（Block 6）；生成包刻意小于手工包 |
| 专家/组织 | 用 agent 日常开发，要固化 house rules | 自写 norm pack | 作者本人即第一用户；本仓库即第一个包（日常回路） |
| CI 系统 | 无宿主的独立判定 | manifest + pack | `normproof judge` 独立可跑（Block 1/7） |

## 2. 功能需求与满足状态

| # | 需求 | 满足状态 | 证据 |
| --- | --- | --- | --- |
| F1 | 对工作区判定并输出三态裁决（proven/not-proven/could-not-judge），退出码区分 | ✅ | judge 退出码 0/2/1；本仓库 judge:self 实测 partial |
| F2 | 写时拒绝违规写入并给出修复路径 | ✅ | write-gate 四规则类，39–50 ms，良性零误拒测试 |
| F3 | 完成时阻塞并返回结构化缺口清单 | ✅ | completion-gate `decision:"block"` + reason；终止性由 stop_hook_active 保证 |
| F4 | 零配置初始化（探测工作区、生成配置，不覆盖） | ✅ | init 幂等，重跑无变化 |
| F5 | 新增规则 = 写 pack 文件而非改引擎 | ✅（主体） | Block 3 五规则零引擎改动；但 32→49 条义务中仍有编译闭包残留（见 F5a） |
| F5a | 全部六包声明式化 | ⚠️ 部分 | software-completion-v0（9 条闭包）与两个孤儿包未迁移；registry 只注册 4 包 |
| F6 | 架构义务：分层方向、传递可达、无环、体量上限 | ✅ | module-graph 源 + noDependency/acyclic/count |
| F7 | 集中式/散布类义务（delegation、cohesion） | ❌ 未建 | GOAL 校准判定 delegation 值得建；collector 需发射 per-module 导出符号 |
| F8 | 记录投影与记录-证据连接 | ✅ | record-projection 源 + everyReferenceResolves（Block 7） |
| F9 | 读 spec-kit 工件（spec.md/plan.md/constitution）作为规范源 | ❌ 未建 | differentiation.md 提出的卡位，无实现 |
| F10 | 实验测量基建（独立计数器、任务声明、运行报告） | ✅（进行中） | measure.ts 四类 + CALIBRATION_TASK；校准 4/9 增量已落（catalogue 场景完成） |

## 3. 非功能需求与满足状态

| # | 需求 | 满足状态 | 证据/缺口 |
| --- | --- | --- | --- |
| N1 | 确定性与字节级重放 | ✅ | localeCompare 修复 + guard；canonical 比较器 18+ 调用点 |
| N2 | fail-closed（静默不批准、失败读不隐藏） | ✅ | 静默落回宿主流；typed 失败原因 6 种 |
| N3 | 有界性（深度/操作数/集合/边/步数上限） | ✅ | 深度 8、操作数 32、集合 1024、边 8192、步数 20k |
| N4 | 权威保持（pack 不能自证权威） | ✅（含残留） | authority 由 collector 确立；但 norm-engine.ts:241-247 仍按证据名推断 A4（norm-language.md 需求 19 记录的遗留推断） |
| N5 | 启动成本约束 | ✅（已降级为天花板） | 39–50 ms vs 8.3% 预算，三个数量级余量 |
| N6 | 假阳性预算与报告 | ❌ 缺失 | 强制报告表要求 FP 率，项目自身 n=1（types.ts 误中）；无系统性测量与豁免机制 |
| N7 | 修复路径体验 | ✅ | deny 必带 rule/path/repair（Block 5 漂移修复） |
| N8 | 豁免/申诉机制 | ❌ 缺失 | PyExamine 豁免表（util/common/base/core）硬编码在 measure.ts:61；pack 无法声明豁免。hub 规则的假阳性直接源于此——**豁免应是 pack 可声明面** |
| N9 | pack 版本化与兼容策略 | ⚠️ 弱 | registry.json 仅列 4 包；无版本兼容语义文档 |
| N10 | 跨语言支持 | ❌（被明确推迟） | module-graph 只扫 TS 形态 import；one-domain-first 纪律下正确，但 init 对不可扫扩展名跳过环规则（防空图空洞通过）已处理边界 |

## 4. 规范语言的表达力缺口（需求侧记录）

norm-language.md 需求清单中仍不可表达：

- **5 时序关系**（先失败测试后修复）、**6 条件耦合**（A 变则 B 必变）：需要 collector 不产生的"变化"事实。
- **7 profile 组合**（core+domain+task 分层叠加、确定性冲突消解）：仍一 profile 一运行。
- **14 失败升级**（失败证据要求更强替代）：语法可拼（any+更强替代）但无声明性替代结构。
- **15 独立审计重算**：最少被既有 fitness-function 先验覆盖、最具辨识度的一条，未动。

**判断**：这些是真实需求，但当前都不挡校准与 delegation 义务的路。优先级应服从 GOAL 的测量先行纪律，不应提前建语法。

## 5. 被明确拒绝的需求（scope-control not-doing，防止范围蠕变回潮）

终端所有权/PTY、常驻守护、操作员交接、模型判裁决、托管服务、编辑器插件/TUI、社区 pack 生态计划、additionalContext 注入规范全文、公共基准作为验收 oracle。

**研究判断**：这份拒绝清单在 2026-08 生态检索后依然全部成立——唯一需要重新审视的是其**相邻项**：spec-kit 扩展机制（extensions.yml）不是"社区 pack 生态"的复刻，而是分发渠道；若 F9 落地，pack 的分发可以搭 spec-kit 的目录而非自建 registry，N9 的成本结构会改变。

## 6. 需求优先级建议（与 GOAL 纪律一致）

1. **P0（挡住核心验证）**：完成校准（F10 剩余 5 增量）→ delegation 义务 + 反例（F7）→ FP 率正式测量（N6）。
2. **P1（挡住差异化时效）**：spec-kit 工件读取（F9）+ 豁免声明机制（N8，与 F7 同批：collector 发射导出符号时一并支持 pack 级豁免）。
3. **P2（挡住广度成本）**：剩余闭包迁移（F5a，含两个孤儿包的处置决策——见 low-value-code 文档）；profile 组合（需求 7）。
4. **P3（研究性）**：时序/耦合（需求 5/6，需新事实源）、独立审计重算（需求 15）。
