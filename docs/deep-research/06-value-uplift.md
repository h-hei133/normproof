# 价值提升路径（Value Uplift）

> 深度研究 · docs/deep-research · 基线提交 `369fb1c`
>
> 用户命题：顺着产品方向，项目的价值如何提升。本文定义价值是什么、当前价值构成、被什么压制、以及按证据-回报排序的提升路径。

## 1. 价值定义（从证据反推，不从愿景正推）

项目已证明的价值（有数字）：
1. **判定价值**：传递可达性检查发现 21 处暴露 vs 手工审计 2 处（assurance §1.6）——架构 fitness function + 证据链 + 修复路径，此层有先验（ArchUnit/dependency-cruiser）但 NormProof 版本多了权威模型与归因。
2. **预防机制价值**：写入门 39–50 ms 内拒绝违规写并给修复路径——机制存在且快，但"拒绝的东西真的会发生"尚未在真实任务上观察到（15 运行零违规）。
3. **测量价值**：四类架构计数器 + 校准基建——第一次让"这些代理会不会腐化"可测。

未证的价值（假设）：会话内强制 > 提示交付（中心命题）。

**价值等式的当前短板不是功能少，是三个未兑现**：因果命题未证（P0）、FP 率未知（P2）、70% 资产悬置（P1）。提升路径就是逐一兑现。

## 2. 生态位价值（2026-08 检索后的重估）

 differentiation.md 写于 spec-kit 生态尚无执行层时。检索显示窗口变化：

- **利好**：InfoQ 2026-08《Agentic Fitness Functions》确立的主流框架（确定性门禁守客观不变量 + agentic 层守判断密集面 + 证据包/结构化裁决/校准/升级）与 NormProof 的 A0–A4 权威模型、advisory/blocking 分级、offendingMembers 归因**同构**——本项目可以宣称自己是该框架中"确定性门禁层"的现成实现，且其"promote stable findings into deterministic rules"路线图正是 delegation 义务的诞生路径。**外部概念框架的出现降低了市场教育成本。**
- **威胁**：spec-kit Discussion #4001 显示社区正把门禁能力（SpecGuard 类）接进 extensions.yml 机制，maintainer 点名存在 "architecture-guard extension"。若 spec-kit 官方目录收录架构守卫扩展，"ecosystem 下方的执行层"卡位被占。

**结论**：价值提升的第一杠杆是**时间**——在 spec-kit 目录收录架构守卫之前，把"读 spec-kit 工件作为规范源"做出来（F9），把竞争位形从"可被收录的扩展点"变为"已存在的集成方"。

## 3. 价值提升路径（按证据-回报排序）

### V1（最高优先）：把唯一破零的类变成义务——delegation

校准已判定 delegation 类非零基础率（39 函数 God Module @707 行，独立复现）。GOAL 顺序：义务 → 反例 → 三臂。**这一步同时兑现三个价值**：中心命题首次可测（有违规人群了）、产品规则首次覆盖外部证据指认的主导缺陷类（God Class 是研究五大缺陷之首）、vacuity 夹具库获得第一个架构类反例。

前置：collector 发射 per-module 导出符号（module-graph 同扫描的扩展，非新源类型）；豁免声明化（hub 的 types.ts 教训：豁免必须是 pack 字段）。

### V2：完成校准，关闭"找到会衰减的任务"

剩余 5 增量（worksheet 2–3、dispatcher 1–3）。无论结果（含零）都写入 assurance——零基础率是"这条线结束"的合法结果（GOAL 明文）。校准的产出物（阈值、任务协议、计数器）即使零结果也是可复用的测量资产。已落地的四个状态（319/585/707/1,103 行）本身就是本项目第一批纵向体量-腐化数据。

### V3：FP 率正式化——从 n=1 到可报告数字

对本仓库 + 2–3 个外部 TS 仓库跑计数器并人工核验。产出：每类 FP 率 + 豁免假设清单（types/model/contract/schema 假设已在 §1.9 记录为待验证假设）。**这是采用经济学的核心数字**：deny 门禁的价值 = 防住的损失 × 命中率 − 误拒成本 × FP 率，第二项今天完全未知。

### V4：spec-kit 工件集成（F9）——卡位时效杠杆

最小形态：evidence-collector 新 source kind（或 record-projection 的一个 profile）读取 spec.md/plan.md 的结构化声明 → 编译为义务。价值三重：卡位（§2）、非专家用户的规范来源问题被回答（他们的"架构规范"就在 plan 里，只是没人检查）、pack 生态获得真实输入源。

### V5：Block 9 三批裁决——三臂结果已出，接线批转为退役批

**2026-08-24 更新**：三臂比较完成（C ≈ B < A），V1/V2 的条件已兑现且答案是否定的——gate 未胜出。原"若 gate 胜出则接线 repair-control"的条件落空。SupervisorReassess 逐符号审计（13-direction-reassessment.md §4）将退役批扩大：repair-control、operator-handoff、agent-delivery、agent-reconciliation、session-lifecycle、completion-claim、proof-preview 全部转明确退役，合计 **53 模块 / 14,300 src 行 + 19,757 测试行**；仅提取六个保留符号（密封发布三个 + 指纹两个 + 工作区修订一个）。退役批与扩大批合并执行，租金一次清零。

历史方案存档：立即退役批（~4,500 行）、接线批（6 符号面）、保留批（开发面）。

### V6：需求 15 独立审计重算（低成本高辨识度）

ledger 已含全部输入引用；写独立重算器（测试形态）。这是 norm-language 需求清单中"最少被先验覆盖、最具辨识度"的一条——做成后，"verdict 可验证而非可信"从主张变机制，是面向严肃采用者（企业/安全敏感用户）的差异化论据。

### V7：发布与采用面（被方向文档刻意推迟，此处仅记录条件）

当前不做（scope-control not-doing 仍成立）。触发条件：V1–V3 完成（命题可测 + FP 率已知）且三臂结果非致命行。届时价值主张才具备对外一致性——在此之前任何推广都会被自家 assurance 文档反驳。

## 4. 价值提升的约束（不做什么）

- 不做托管服务/编辑器插件/TUI（not-doing 清单维持）。
- 不软化裁决换 recall（precision 是确定性评估唯一结构优势）。
- 不为三臂而三臂：校准零基础率的类不建义务（GOAL 纪律）。
- 不提前建需求 5/6/7 语法（测量先行）。

## 5. 一句话总结

**价值提升 = 把三次未兑现逐一兑现**：校准跑完（命题可测）→ delegation 义务落地（规则打中真缺陷）→ FP 率入账（误拒成本已知），在此期间用 spec-kit 集成锁定卡位、用 Block 9 裁决清空租金；悬置资产的接线决策让三臂结果说话。
