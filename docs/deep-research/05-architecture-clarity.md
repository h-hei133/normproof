# 架构清晰性的保持（Architecture Clarity）

> 深度研究 · docs/deep-research · 基线提交 `369fb1c`
>
> 用户命题：顺着产品方向，项目架构的清晰如何保持。本文回答：清晰性当前由什么机制保证、哪里在漏、方向演进中哪些力量会稀释它、以及保持机制本身如何升级。

## 1. 清晰性的现状测量

**强项（实测）**：
- 分层依赖纪律零违例（core→adapters 0、engine→runtime 0 等，assurance §3.6 实测 + 双重断言：guard 测试 + 规范义务）。
- 单一裁决路径成立（legacy 回退与 enableLegacyCompatibility 已删，verdict 派生两所有者即分层判定器本身）。
- 目录文件数限额全部守住（core 9/9、cli-supervisor 10/10、repair-control 15/15、advancement 3/3 等）。
- 语义重复已收敛：glob 四副本合一（第五分歧记录不合并）、localeCompare 全清（guard 覆盖含 adapters）。

**弱项（实测）**：
- **清晰性最大的敌人不是坏代码，是不可达代码**：217 模块/52,979 行不可达 + 53,490 行测试锁定。读者面对的"项目"是 88 模块产品 + 217 模块悬置考古层。任何新人（或未来代理会话）理解成本被放大 3.5 倍。
- 15 个循环全在不可达集——清晰性义务（acyclic）被悬置代码绑架，自判永远 partial。
- 文档数字漂移两处（52,819→52,979 行；registry 4 包 vs 目录 6 包）。

## 2. 清晰性当前靠什么保持（机制清单）

| 机制 | 保护对象 | 强度 |
| --- | --- | --- |
| `test/structure.test.ts` | 目录形状、文件数限额 | 强（数字断言） |
| `test/guard/dependency-direction.test.ts` | 分层方向 | 强 |
| repository-engineering-v0 义务（12 表达式） | 分层、上限、命名、无未解析说明符 | 强（与 guard 双重） |
| localeCompare guard | 确定性 | 强（目录范围声明式） |
| glob 单一拥有者 guard | 匹配语义 | 强 |
| vacuity 反例夹具 | 义务可失败性 | 强 |
| dist/ 可达性 oracle | 不可达集测量 | 中（人工运行，未义务化——见 §4） |
| AGENTS.md 关键性分级 | 避免全库过度工程 | 流程性 |
| DOCS_STATUS 层级 | 文档-现实同步 | 流程性（本次仍发现漂移） |

**评价**：这套机制的共同点是**把不变量写成可失败断言**——正是本项目卖给用户的东西被用在自己身上。机制本身是健康的；漏洞在覆盖面与自动化程度。

## 3. 方向演进中的稀释力量（前瞻）

1. **Block 9 裁决本身**：接线 checkpoint 语义会把 repair-control（21 模块）等拉入可达集——接线若不守目录限额与分层，会把 7,925 行状态机逻辑带入产品面。风险点：completion-gate 是 166 行的薄适配器，接线面必须保持"决策在判定路径、适配器不累积语义"（AGENTS.md：表面开始累积决策即漂移）。
2. **delegation/hub 义务落地**：collector 将发射 per-module 导出符号——新事实源意味着新边界（符号提取的解析深度、豁免声明）。若豁免表再硬编码进引擎，就是 P3 模式复犯。
3. **spec-kit 集成（F9）**：读外部工件作为规范源会引入新 source kind 与解析面。风险：把 spec-kit 的格式知识写进引擎而非 collector/manifest 层。
4. **多 pack 生态化**（若发生）：profile 组合（需求 7）一旦实现，冲突消解语义是新的清晰性负载。
5. **AI 代理贡献者**：本项目由代理会话开发——代理不继承会话记忆，清晰性机制是它们唯一的项目理解来源。机制覆盖面的每个洞都会被下一个会话放大。

## 4. 保持策略：把清晰性机制本身升级

### 4.1 已有机制的义务化补全（低成本高回报）

1. **可达性数字义务化**：结构测试断言"dist 清单 ⊆ src 清单且可达模块数 = N"。N 变化必须显式改测试——不可达集的每次增减都被强制可见。这是把 §1.6"手审计发现漂移→写义务"规则应用到本次研究发现的漂移上。
2. **孤儿包状态义务化**：registry.json 与 norm-packs/ 目录一致性断言（目录中每个 pack 要么在 registry、要么在 STRUCTURE.md 标注为兼容/退役中）。
3. **引擎词汇 guard**：断言 evaluate.ts/norm-engine.ts 不 import 领域契约（ClaimMapContract 类）且不含中文字面量/义务身份字符串字面量——P3 五处的机械化防线。

### 4.2 接线时的清晰性纪律（Block 9 执行手册）

- **接线面最小化**：completion-gate 只增调用，不增决策；repair-control 的 6 个最小符号（observeRepairControlReadiness/startRepairControl/advanceRepairControl/deriveSubstantiveProgressFingerprint/constructAuditedProofPublicationCandidate/publishSealedProofPublication）经 runtime 门面进入，cli-supervisor 不复活。
- **接线一批、裁决一批**：每接入一个集群，同批删除其"不可达"状态记录（STRUCTURE.md 行数限额表更新、guard 条目更新），不允许"既可达又按不可达维护"的双重状态。
- **退役即清锁**：退役目录的 guard 条目、文档锁（project-development-feedback-capability-map 类）、barrel 导出同批删除——AGENTS.md 已明文，执行时按 07 文档清单核对。

### 4.3 新边界引入时的既定模式（防 P3 复犯）

collector 发射新事实（导出符号、验证执行结果、spec-kit 工件）时的三问：
1. 事实的权威等级是什么？（导出符号=A0 静态；验证执行=A0 运行时；spec-kit 工件=A1 任务源）
2. 领域词汇（豁免名、验证词、记录字段）是否全部由 pack/manifest 声明？
3. 失败形态是否 typed 且可归因？（module-graph 的 unresolved 模式是范本）

### 4.4 文档-代码同步的自动化边界

DOCS_STATUS 的流程性同步依赖人（代理）自觉，已两次漏（§1 弱项）。可义务化的最小集：STRUCTURE.md 行数限额表 vs 实测；registry vs 目录；README 四子命令 vs dispatch.ts CLI_COMMAND 表。三者都是纯结构比对，guard 测试形态即可。

## 5. 判断

架构清晰性的**保持机制已经存在且健康**——这个项目的独特优势是它把清晰性当作产品纪律的一部分（吃自己狗粮）。当前清晰性的真实威胁按序：不可达集的租金（P1）、引擎词汇残留的先例效应（P3）、文档数字漂移的信任侵蚀（P5）。三者都有低成本机制化对策（§4.1/§4.4），且都不需要新抽象——只需要把已有的"决定→断言"模式补全到覆盖面之外。

方向演进（接线、新义务、集成）不会稀释清晰性，只要每次边界扩张都过 §4.3 三问。**清晰性的保持不是额外工作，是同一纪律的持续应用。**
