# 低价值与负作用代码研究（Low-Value & Negative-Value Code）

> 深度研究 · docs/deep-research · 基线提交 `369fb1c`
>
> 回答三个问题：哪些代码是累赘、为什么、怎么处置。证据来自 LimboMapper2 全库测绘（2026-08-22，可达性 = 从 4 编译入口的静态 import 闭包）与直接核验。**本文是研究报告，不是执行指令**；任何退役须按 AGENTS.md 退役纪律（连同测试、guard、文档锁、barrel 导出）走正常变更流程。

## 1. 总量判决

| 度量 | 数值 |
| --- | --- |
| src 模块总数 | 305 |
| 可达模块 | **88（16,867 行）** |
| 不可达模块 | **217（52,979 行，占源码 76%）** |
| 锁定不可达集的测试 | ~172 文件 / ~53,490 行 |

文档声称 52,819 行——实测 +160 行漂移（fac0bbc 校准基建加入后未刷新该数字）。不可达本身不等于低价值：其中约 6,140 行是 D2 认定的"最有价值 salvage"（checkpoint 语义）。真正的分类在 §2。

## 2. 分类：累赘 / 抵押品 / 开发面 / 待裁决

### 2.1 明确累赘（负价值：零产品调用 + 零开发用途 + 持续租金）

#### A. 孤儿规范包 `norm-packs/data-analysis-v0` 与 `paper-writing-v0`

- **事实**：不在 registry.json（仅注册 4 包）；被 Block 7 迁移后的 review 包取代；消费者仅剩 4 个测试文件 + v0.13/v0.14 夹具（grep 实证）；EvaluatorMapper2 盘点确认其义务全是闭包形态（5+5 条），语义上是 review 包的旧版子集。
- **为什么累赘**：双份"同域不同版本"pack 直接违背"严格封闭验证、单一语义所有者"纪律；新读者无法从目录判断哪对是现行的；它们还拖着 final-answer/verification/presence 三类编译闭包的引用计数，阻碍 P3 的闭包迁移收尾。
- **处置方案**：退役两包 + 对应测试断言改为指向 review 版包 + 夹具迁移或归档；registry 不变。成本：中低（夹具迁移是主要工作）。收益：pack 矩阵从 6 收敛到 4，闭包引用面缩小。

#### B. `src/adapters/virtual-host`（289 行，1 模块）

- **事实**：唯一 src 入边为 0；仅 `virtual-host:run` 脚本与 test/core/architecture-boundaries.test.ts 一处引用。
- **为什么累赘**：scope-control 已判 superseded；脚本无日常使用证据；289 行沙箱宿主的存在持续暗示"还有第二种运行宿主"，与"invoked, not resident"的产品不变量叙事相悖。
- **处置方案**：删模块 + 删脚本 + 删边界测试中的对应断言行。成本：极低。收益：adapters 目录少一个幽灵。

#### C. `contracts/v2 & policy/v2-repair`（16 模块 / 1,835 行 + 40 测试文件 / 14,193 行）

- **事实**：LimboMapper2 评估 wire 成本"极高"——它是为完整 Supervisor 通信协议设计的常量/校验器草稿；除被其他不可达集群引用外无产品路径。
- **为什么累赘**：这是**未落地的协议设计稿**，不是已建成能力。若 checkpoint 接线批需要协议形状，应按需重建所需子集（届时契约进 contracts 正规位置并受结构守卫），而非保留 16 模块全量以备万一。"备而不用"正是 limbo 的定义。
- **处置方案**：接线批开工时按需提取实际用到的形状；其余随批次退役。注意：repair-control 接线若消费其中类型，先提取再删余量。

#### D. `runtime/operator-handoff`（3 模块 / 1,429 行）

- **事实**：D2/scope-control 明文退役清单项（"the human claim the gate eliminates from the path"）；wire 成本评估"高"（需引入人工审批异步等待机制，直接违背 hook 无会话模型）。
- **为什么累赘**：它的存在前提（操作员在场中介）已被产品形态否定；AGENTS.md 权威模型把人从判定路径移除后，这组代码是反向能力的遗骸。
- **处置方案**：立即退役批。连带：STRUCTURE.md 中 operator-handoff 条目、相关 guard、8 个测试文件。

### 2.2 抵押品（不是累赘，但被错误定价——wire-or-retire 未裁决的悬置价值）

| 集群 | 规模 | 为什么保留有价值 | 裁决条件 |
| --- | --- | --- | --- |
| runtime/repair-control | 21 模块 / 7,925 行 | gate 拒绝后的修复回路，已写好；D2 salvage 核心 | 三臂证明 gate 有效 → 接线（6 符号面）；否则退役 |
| proof-publication-store/candidates | 19 / 4,867 | 密封发布、原子提交——proof-critical 资产 | 同上；judge-only 形态下可只接 publication-store 子集 |
| runtime/checkpoint | 7 / 1,137 | 进程轮次状态存储，completion-gate 潜在留痕工具 | 随 repair-control 决策 |
| agent-reconciliation/delivery/completion/gate/task 等 | ~40 模块 | 多轮修复编排的配套 | 与 repair-control 同进退（集群不可拆，product-line Block 9 已认定） |

这些合计约 90–100 模块。**它们的租金问题不是删除能解决的，是裁决延迟能解决的**：三臂结果一出，每集群的去向即定。当前唯一正确动作是把 GOAL 的校准-比较链条跑完。

### 2.3 开发面（低产品价值、高开发价值，保留但需正名）

#### `src/adapters/pi-shadow`（10 模块 / 1,266 行）

- **事实**（LimboMapper2 逐脚本测绘）：src 内部入边 0；触达全部来自 package.json 10 个脚本 + 8 个测试文件。关键脚本 `fixtures:regen` 传递依赖 50 个 src 模块（含 benchmark 黄金夹具再生成的确定性断言链）。
- **判断**：**不是死代码**（orientation.md 步骤 2 结论一致）。但"pi-shadow"这个名字与其真实角色（开发/验证工具链适配层）不符，且 10 个脚本里 `dev` 指向旧 check-run 路径（48 模块闭包）与产品判定路径并存，有误导后续会话的风险。
- **处置方案**：保留全部功能脚本；重命名或在 STRUCTURE.md 标注其为 development tooling（非产品 adapter）；`dev` 脚本改指 sidecar-file/cli.ts 或删除，消除双判定入口的暗示。virtual-host:run 若退役则同步清点。

### 2.4 待观察（本类不算累赘，记录防止误伤）

- `engine/proof/closures/*`（717 行）：verification.ts 386 行等仍被 software-completion 注册包使用——**不能删**，只能迁移（P3/V 批次）。presence.ts 是 registry 中 evidence_presence_only 的合法兼容路径。
- wildcard-matcher：语义分歧已知，但其唯一调用方 mutation 闭包是 proof-critical——统一需要独立正反证据，**不得作为清理顺手做**（§3.6 明文）。

## 3. 租金账本（维持现状的代价，供决策参考）

| 租金项 | 当前规模 |
| --- | --- |
| 测试时长与维护（锁定不可达集） | ~53,490 行测试（占 test/ 约 45%） |
| guard/结构条目 | cli-supervisor 目录限额、多个 boundaries 测试文件 |
| 自判状态 | judge:self 永远 partial（15 循环全在不可达集） |
| 认知负担 | 新会话理解成本 ×~3.5（88 vs 305 模块的表面积差） |
| 文档漂移风险 | 本次实测发现 2 处数字漂移均与该区域相关 |

## 4. 处置总表

| 对象 | 分类 | 处置 | 时机 | 连带清理 |
| --- | --- | --- | --- | --- |
| data-analysis-v0 / paper-writing-v0 | 累赘 A | 退役 | 独立批次，随时可做 | 4 测试文件改指向、v0.13/v0.14 夹具、闭包引用计数下降 |
| virtual-host | 累赘 B | 退役 | 独立批次，随时可做 | 脚本、1 断言行 |
| contracts/v2 + policy/v2-repair | 累赘 C | 先提取后退役 | 接线批开工时 | 40 测试文件的对应部分 |
| operator-handoff | 累赘 D | 退役 | 立即退役批 | 8 测试、STRUCTURE 条目 |
| repair-control 等抵押品 | 抵押品 | 三臂结果裁决 | V1/V2 之后 | 接线则更新限额表；退役则按 AGENTS.md 清锁 |
| pi-shadow | 开发面 | 保留 + 正名 + dev 脚本修正 | 低优先 | STRUCTURE 标注 |
| closures 剩余 | 合法兼容 | 迁移而非删除 | P3/V 批次 | norm-engine 胶水同批清除 |

**一句话**：真正的累赘是四组明确对象（孤儿包×2、virtual-host、operator-handoff、v2 协议稿），合计约 30 模块 / ~4,900 行源码 + 大头在测试侧 ~29,800+14,200 行；最大的价值不确定区是约 100 模块抵押品，它们的答案在三臂实验里，不在本文档里。
