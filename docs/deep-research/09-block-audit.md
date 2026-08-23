# Block 逐一审计：完成声称的核验、风险与缺口（Block Audit）

> 深度研究 · docs/deep-research · 分支 `research/deep-research` · 基线 `9473584`（含操作员 2026-08-23 修正）
>
> 对 product-line.md 十个 Block 的"Delivered"声称逐条核验：已完成的是否真完成、有无潜在风险；未完成的具体缺什么、怎么补。核验方法：命令实测 + 代码检查 + 文档交叉对照。**本文是研究报告，不构成行为变更授权。**

## 核验环境快照（2026-08-23 实测）

typecheck 干净；四入口构建成功；双基准可跑（6 + 23 案例，跨域 4 个 `failed` 状态均为**预期的反例案例**——`controlled-mutation-failed-verification` 等设计上就该 not-proven）；dogfood 验收通过（archive 96 项、installedMatchesSource=true、verdict partial/exit 0）；judge:self = partial（2 个 advisory 失败：acyclic + 新 delegation 义务，13 模块超限）；全套件 237/238 文件通过（唯一失败 `repair-control/observation.test.ts` 一个 5s 超时，隔离重跑 19/19 通过，与 §3.7 已记录的并发负载敏感同型——**非回归**）。

## Block 1 — Standalone judge ✅ 声称成立，一个被掩盖的残留

**声称**：退出码三态；唯一评估路径；两文件输入。

**核验**：✅ 成立。judge:self 实跑出 partial + 退出码正确；legacy 回退与 `enableLegacyCompatibility` 已删（§3.2）。

**潜在风险（R1.1）**：`buildCompiledEvidenceList` 仍按证据**名**推断 A4 用于 verdict 摘要（norm-language 需求 19 记录的遗留）。义务路径已不消费它，但 verdict.json 的证据列表仍带这个推断——一个按名提权的展示路径活在证明产物里。**风险等级：低（不进裁决）但违背"按名推断权威是待替换的遗留"的自我声明。** 完成路径：verdict 摘要改读 collector 确立的 authority，删除名字映射表；有 benchmark 字节等价护栏兜底。

**潜在风险（R1.2）**：退出码语义的文档-实现一致性依赖 `verification_passed_if_required → verification_passed` 这条写死映射（norm-engine.ts:200-203）。闭包迁移时应一并消除，否则每加一个闭包都可能加一条映射。

## Block 2 — Completion gate ✅ 声称成立，两个已知边界要盯

**核验**：✅ Stop 阻塞/放行端到端验证过（§Block 2 记录）；dogfood 实跑 completionGateBlocked=false（本仓库当前无阻塞义务，符合预期）。

**风险（R2.1）**：`stop_hook_active` 终止性依赖宿主正确上报重入。宿主不报 → 潜在循环。缓解已存在（repair-control 的 11 个 stop 原因），但 repair-control 未接线（Block 9），所以**终止性保证今天完全押在宿主行为上**。这是"声称完成"与"风险转移"的区别，值得在系统图里写明。

**风险（R2.2）**：完成门 ~0.98s/次是 2026-08 数字，module-functions 收集器加入后（全 src 扫描 + 函数提取）成本会涨。未重测。完成路径：把 completion-gate 计时纳入 dogfood 断言或基准，防漂移。

## Block 3 — Norm language ✅ 声称成立

**核验**：✅ 13 kind 语法与评估器一一对应（EvaluatorMapper2 测绘）；五规则零引擎改动的迁移记录在案；D10 三语义（显式域/onEmpty/禁否定量词）parse 期强制——`groupSizeUnder` 的实现复用了同一套强制，证明该设计可扩展。

**风险（R3.1）**：`everyReferenceResolves` 的 `ClaimMapContract` 强转（evaluate.ts:768-774）是 D10 第五点（pack 声明词汇）的现行违例——引擎仍知晓一个领域的文档形状。**这是 Block 7 交付时留下的，不是 Block 3 的，但记在 Block 3 的语法上。** 完成路径：claim-binding 形状改为 pack 声明字段（recordsPath/statusField 同款模式）。

## Block 4 — Architectural obligations ⚠️ 部分完成——声称已更新，风险在口径

**当前状态**（含 `9473584` 修正后）：dependency direction / reachability / cycle freedom / volume ceilings ✅；**delegation ✅（2026-08-23 新增，`groupSizeUnder` + `module-functions` 源）**；cohesion 两个代理 ❌（阈值在 <10 模块工作区不可达）；reuse ❌。

**风险（R4.1）——已由操作员修正，记录其价值**：校准测量器曾把注释/字符串里的名字计为声明（context-bundle-contracts.ts 读出 23 实为 3），超限模块 13→14 是**发明违规**。操作员修正：测量器加独立字符扫描 masker（保持对 src/ 独立性，不 import 产品代码），产品侧收集器本就 mask 所以无恙。**这次事故验证了一个设计原则：门禁与测量器必须对同一事实口径一致，否则三臂 C 臂测的是两个实现的差而不是门禁的效果。** 五个快照复测数字不变（39/61 成立）。

**风险（R4.2）**：delegation 义务的 vacuity 状态是 `already_failing`（基线即失败，反例无法归因）。`9473584` 已把声称修正为"fires on real code ≠ fails under injected violation"。**补牙路径**：造一个全合规的小夹具工作区（所有模块 ≤20 函数），在其上跑反例注入——vacuity harness 目前只对本仓库工作区测量，这是 harness 的能力缺口而非义务缺陷。

**风险（R4.3）**：上限 20 是 PyExamine 移植默认，对本仓库 305 模块测出 13 个超限（4.3%）。若未来转 blocking，这 13 个就是 13 次误拒——advisory 晋升 blocking 前必须先有 FP 率测量与豁免声明机制（见 04-problems P2）。

## Block 5 — Fast gate ✅ 声称成立

**核验**：✅ 四规则类、39–50ms、良性零误拒、write-rules 与 pack 一致性 guard。

**风险（R5.1）**：写门只判**拟议写**的路径+imports，`groupSizeUnder` 这类**组内计数**义务在写门不可判定（需要全组清单）——这意味着 delegation 违规只能被完成门/CI 拦截，写时无感。这是设计上的诚实边界（Block 5 明文"transitive reachability is not decidable this way"），但**新义务类把"写时无感"的面积扩大了**：God Module 的形成过程恰恰是逐次写入累积的，每一步都合法，完成时才违规。完成路径：写门可加"本目录当前计数 + 拟议新增 > 上限"的廉价预判（一次 readdir + 一次清单读取），成本可控——但这是新决策，需按 Block 5 的预算纪律单独评估。

## Block 6 — Packaged norms ✅ 声称成立

**核验**：✅ init 幂等、生成包三义务、registry 4 包、安装验收通过（dogfood 实测）。

**风险（R6.1）**：`init` 生成器**不生成** delegation 义务（它只写体量/环/命名三条）。非专家用户拿不到刚建成的最强规则。完成路径：init 在检测到可扫描 TS 源时追加 `declared_functions_within_module_ceiling`（module-functions 源 + advisory）——生成器已有"跳过不可扫描扩展名防空洞通过"的先例模式，直接复用。

## Block 7 — Second domain ✅ 声称成立（含操作员修正后的限定）

**核验**：✅ 13 义务迁移、双闭包文件删除、基准等价（含后来发现的 gap-kind 变化已如实记录 §3.8）。

**风险（R7.1）**：`record-projection` 清单源"目前只有测试在用"的状态未变——两个 review 域的证据走指针路径，清单源仍无 pack 消费。这不是缺陷（norm-language 已声明），但它是**未验证的交付面**：真实工作区第一次用它时才见真章。

**风险（R7.2）**：`ClaimMapContract` 强转（同 R3.1）。

## Block 8 — Measure the claim ✅ 仪器完备，实验欠功效×2——状态准确

**核验**：✅ vacuity 17/19 有牙 0 空洞（`9473584` 复测后数字）；两次三臂实验欠功效的诊断成立。

**风险（R8.1）**：vacuity 的 `already_failing` 分类掩盖了一个 harness 盲区：**它只能测"本仓库工作区"**。任何在本仓库基线上就失败的义务（acyclic、delegation）永远拿不到"注入违规可检出"的证据。完成路径：harness 支持指定一个全合规夹具工作区作为基线（一次性投入，之后每个新义务都有干净的牙齿证明路径）。

## Block 9 — Resolve the limbo ❌ 未开始——缺口具体化

**缺口清单**（LimboMapper2 实测数字）：
1. **立即退役批**（不依赖任何测量）：operator-handoff（3 模块/1,429 行 + 8 测试）、virtual-host（1/289 + 脚本 + 1 断言）、孤儿包×2（data-analysis-v0、paper-writing-v0 + 4 测试文件 + v0.13/v0.14 夹具迁移）。合计 ~30 模块/4,900 行源码 + 大头在测试。
2. **接线批**（依赖三臂结果）：repair-control 等 ~100 模块抵押品。最小接线面 6 符号已定位（07-low-value-code 文档）。
3. **开发面正名**：pi-shadow 保留，STRUCTURE.md 标注 + `dev` 脚本改指产品判定路径。

**完成路径**：批次 1 可立即做且应做——它不依赖三臂，且每拖一天都在交测试租金（~53,490 行）。批次 2 等 GOAL 第 4 步。

## Block 10 — One matcher ✅ 声称成立，第五分歧仍开放

**核验**：✅ glob-pattern 单一拥有者 + guard。

**风险（R10.1）**：wildcard-matcher（mutation 闭包用）的 `a**b` 跨段语义分歧仍在。§3.6 明文"统一需独立正反证据"。**这是已知开放项，不是被遗忘的**——但它在 proof-critical 路径上，任何 allowlist 语义变化都动裁决。完成路径：单独一个变更，带正反夹具与基准等价证明，不得搭车。

## 横切发现：三个"完成"的共同软肋

1. **完成 = 交付时点为真**：Block 2 的 0.98s、Block 5 的 39-50ms 都是交付时数字，新增收集器/义务后未重测。性能声称需要随表面增长重测的机制（dogfood 计时断言）。
2. **vacuity 的单工作区盲区**（R8.1）让"有牙"证明对本仓库基线失败的义务结构性缺席。
3. **口径一致性是三臂的前提**（R4.1 事故的教训）：门禁、judge、测量器三方对同一事实（函数计数）的口径必须在实验前用同一夹具套件锁定——操作员的 masker 修正是第一步，缺的是**三方口径一致性测试**（同一组源文件，三个实现读出同一计数）。
