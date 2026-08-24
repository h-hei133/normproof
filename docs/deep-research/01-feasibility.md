# 可行性分析（Feasibility）

> 深度研究 · docs/deep-research · 研究分支 `research/deep-research` · 基线提交 `369fb1c`（2026-08-22）
>
> 本文回答一个问题：NormProof 想做的事，在技术上、工程上、生态上是否可行；可行性证据到什么强度；哪些环节仍是假设。

## 0. 结论先行

**技术可行性：已证明。** 判定器（judge）、写入门（write gate）、完成门（completion gate）三条路径均已实现并被本仓库自用验证：写入门实测 39–50 ms/次（product-line.md Block 5），完成门 ~0.98 s/次，judge ~0.44 s 冷启动；规范语言已承载 6 个 pack 中 49 条义务的迁移主体（Block 7 后仅 software-completion 与两个孤儿包仍用编译闭包）。

**机制可行性：部分证明，核心因果主张未证。** "会话内门禁优于提示词交付"这一中心命题至今未被测量——不是没跑实验，而是跑了两次（15 个运行、4 种任务设计、2 种代理基底）全部零违规，处理组与对照组操作上无差异（assurance.md §1.7/§1.8）。2026-08-21 的部分校准首次测到一个真实违规（39 函数 God Module @707 行，独立复现），使 delegation 类成为第一个有非零基础率的类——这是整个项目从"规则可能有牙"走向"规则有对象"的第一个实证支点。

**生态时机：正在变好，但窗口在收窄。** 见 §3。

## 1. 技术可行性——逐层核验

### 1.1 已被实现与测量支撑的部分

| 能力 | 实现位置 | 证据 | 强度 |
| --- | --- | --- | --- |
| 单一判定路径 | `src/adapters/sidecar-file/cli.ts` → `runtime/check-run.ts` → `norm-engine.ts` → `verdict-aggregator.ts` | EvaluatorMapper2 调用链测绘；legacy 回退已删（§3.2） | 强 |
| 声明式规范语法 | `src/contracts/proof/obligation-expression.ts`（702 行），13 种 kind，深度≤8、操作数≤32 | 语法契约与评估器一一对应 | 强 |
| 写时拒绝 | write-gate 四类规则，热路径仅 1 stat + 至多 1 readdir | 39–50 ms 实测；良性写零误拒测试 | 强 |
| 完成阻塞 | completion-gate 复用同一判定路径 | 端到端验证：同状态首 Stop 阻塞、再 Stop 放行 | 强 |
| 规则可失败性 | `test/norm-vacuity/` 反例夹具 | 16/17 有牙、0 空洞（assurance.md §1.5） | 强 |
| 架构违规可测 | `test/experiment/measure.ts` 四类计数器 + PyExamine 移植阈值 | 正负夹具 + 阈值边界测试齐备（fac0bbc） | 强 |
| 违规真实发生 | 校准增量 2：God Module 触发，独立复现 | assurance.md §1.9 | 中（n=1+1 复现） |

### 1.2 未被证明的部分

1. **因果主张（gate > prompt）**：零基础率人群无法区分处理效果。这不是失败，是欠功效——但它意味着产品的核心卖点今天仍是一个假设。
2. **cohesion 类可达性**：不稳定依赖/hub/scattered 三类的阈值在 6–7 模块工作区结构性不可达（需要单模块 5 条依赖边）。校准 4/9 增量落地后工作区仍在 6–7 模块（体量增长全部进入既有文件：707→1,103 行而文件数不动）——cohesion 类的零仍需更大工作区才能读数。
3. **假阳性率**：项目自己的第一个数据点是"2 次触发中 1 次疑似假阳性"（types.ts 被 hub 规则命中，Python 习语豁免表缺 `types` 条目）。外部领域的基线是 63.1%（heuristic 架构检测专家验证假阳性率，assurance.md §1 引用）。一个 deny 型门禁若假阳性率接近这个数，采用率归零——这是比 recall 更致命的风险（fuzzing 研究：over-blocking 缺陷是 under-blocking 的近 2 倍）。

### 1.3 工程可行性约束的核验

- **启动成本**：hook 是每事件一进程模型，Node ~30 ms 底价 + gate 自身几毫秒，已被 8.3% 预算研究解除为非约束（评估计划 §强制报告：agent turn 以分钟计，gate 以毫秒计，三个数量级余量）。
- **打包**：包声明零依赖，archive 97 项，四入口编译，安装后 init→judge 两命令可用（Block 6 验收）。
- **确定性**：localeCompare 缺陷已修并加 guard（§3.1）；同 pack 同证据字节级重放成立。

## 2. 需求侧真实性——问题存在性的外部锚

- **arXiv:2605.02741**（Zhu/Tsantalis/Rigby，ASE 2026 接收，2026-05-04 提交）：摘要原文确认 Reasoning-Complexity Trade-off、Volume-Quality Inverse Law、"neither functional correctness nor detailed prompting mitigates this decay"、结论呼吁"equipping agents with explicit architectural foresight"。本项目的问题定义与该论文的未来工作清单互为印证。
- **OpenAI 于 2026 年公开停止使用 SWE-bench Verified 作为前沿评测**（解泄漏 ~30–33%、弱测试 25–48% 可疑）：本项目拒绝公共基准作为验收 oracle 的决策从"特立独行"变为"与领域共识一致"。
- **写模式（write-only mode）行业数据**（copy-paste 升、refactor 降，vendor 数据带利益声明但方向受控研究佐证）：结构债在人类侧也在累积。

结论：**问题是真的，且在变大。** 这是最强的一块可行性基石。

## 3. 生态时机与竞争位形

2026 年 8 月的检索显示三股汇流：

1. **fitness-function 主流仍确定性**（ArchUnit v1.4.x、dependency-cruiser 活跃），InfoQ 2026-08-17 文章《Agentic Fitness Functions》明确主张："deterministic gates for objective invariants, agentic judges for evidence-bound interpretation"，且其生产化清单（evidence scoping、versioned rubric、structured verdict、escalation、anti-injection）与本项目的 A0–A4 权威模型高度同构。**NormProof 的权威纪律恰好是该文认为 agentic 层必需而业界尚缺的东西。**
2. **spec-kit 生态出现执行层萌芽**：Discussion #4001（SpecGuard，2026-08-06）提出"guard the spec, not just the code"，maintainer 回应引导其接入 `.specify/extensions.yml` 钩子机制；社区已有 specwarden 等 PreToolUse-deny 门禁实践。**但注意分野：这些门禁守的是流程状态与规格授权，不守架构结构。** NormProof 的差异化第一层（检查什么：架构结构）仍未被占据。
3. **hook wire 格式跨厂商标准化持续深化**（Claude Code 文档为中心的 harness engineering 叙事成为 2026 共识）。

风险面：spec-kit 若把 architecture-guard 类扩展做成官方目录项（maintainer 回应中已点名 "architecture-guard extension" 存在），"enforcement beneath spec-driven ecosystem" 的卡位窗口将收窄。**行动含义：价值提升路径里"读 spec.md/plan.md 作为 norm-pack 源"的集成优先级应当提前**——见 value-uplift.md。

## 4. 可行性判决表

| 维度 | 判决 | 依据强度 | 关键缺口 |
| --- | --- | --- | --- |
| 问题存在 | 成立 | 强（外部论文+行业数据+内部 judge 21 vs 2 实证） | — |
| 技术实现 | 成立 | 强（三 tier 全部落地且自用） | — |
| 规范语言表达力 | 大体成立 | 中强（49 义务中表达式化主体完成；ordering/change-coupling 不可表达） | 需求 5/6/7/14/15 |
| 因果机制 | **已测：不支持 gate 增益**（三臂 C ≈ B < A，A vs B p≈0.0079 精确置换；见 12-three-arm-results） | 强（冻结设计的受控实验） | gate 层若要重证需先修 Bash-patch 盲区并单独重跑 C 臂 |
| 采用经济学 | 未决 | 弱（假阳性率 n=1；deny 门禁无外部用户） | FP 率测量、修复路径体验 |
| 生态卡位 | 窗口开放、收窄中 | 中 | 与 spec-kit 工件集成 |

**总判决：继续可行，但可行性的重心已经移动。** 2025 年的问题是"能不能建出来"（已答：能）；2026 年的问题是"规则打不打得中人、打错了会不会赶走用户"。资源应随重心转移：完成校准 → delegation 义务落地（含反例）→ FP 率正式测量，然后才轮到第三臂比较。

## 5. 本文档的证据来源

- 内部：product-direction 13 文档、GOAL.md、STRUCTURE.md、EvaluatorMapper2/LimboMapper2 测绘（2026-08-22）、`npm run judge:self` 实测（partial，1 advisory failed）、包脚本清单。
- 外部：arXiv:2605.02741 摘要页（TinyFish 抓取）、InfoQ《Agentic Fitness Functions》（TinyFish 抓取）、spec-kit Discussion #4001（TinyFish 抓取）、SWE-bench 有效性多源检索（web_search，含 openai.com 公告）。
