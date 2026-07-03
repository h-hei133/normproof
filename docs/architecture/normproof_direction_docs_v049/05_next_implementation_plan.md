# 后续实现计划

## 总原则

下一阶段不要继续堆 profile、template、fixture。

重点应该从 test-level loop harness 走向 host adapter boundary。

## v0.50：Document set adoption

目标：把这组方向文档纳入项目。

建议动作：

- 新增 docs/project-development-feedback/ 下的文档集。
- 保持文档不参与 proof evidence。
- 增加一个轻量测试，确认关键文档存在。
- 不改 runtime。
- 不改 benchmark totals。

验收标准：

- 文档说明方向、原则、当前状态、目标设计、后续计划。
- 文档不写入 ledger 或 context bundle proof surfaces。
- benchmark totals 不变。

## v0.51：Host Feedback Adapter Boundary Contract

目标：定义 adapter 与 feedback loop 的边界合同。

建议新增对象：

- HostStepSubmission
- HostFeedbackResponse
- HostRetrySubmission
- AdapterEvidenceSummary
- AdapterLoopSessionSnapshot

重点：

- 不接 runtime。
- 不执行 command。
- 不扫描文件。
- 只定义 shape 和 validators。
- 证明可以包住 HostStepRequest 和 GateFeedbackPacket。

验收标准：

- Adapter boundary 可以表达 submit step、receive feedback、retry step。
- Boundary metadata 不进入 proof surface。
- Unknown fields rejected。
- Raw content sentinel rejected。

## v0.52：Adapter Boundary Harness

目标：用 test-level harness 连接 adapter contract 与 v0.49 loop harness。

流程：

1. HostStepSubmission 输入。
2. Adapter boundary 转为 HostStepRequest。
3. Loop harness 生成 packet。
4. HostRetrySubmission 输入。
5. Loop harness 继续推进。

验收标准：

- 三步 repair loop 仍成立。
- Adapter boundary 不决定 terminal truth。
- Loop harness 输出仍通过 validateGateFeedbackPacket。

## v0.53：Self-hosted Project Development Dry Run

目标：用 NormProof 自己的开发任务模拟一次 host feedback loop。

样例场景：

- agent 改 contract。
- 缺 typecheck evidence。
- 缺 test evidence。
- 缺 benchmark evidence。
- feedback packet 要求补证据。
- agent 补 compact evidence 后继续。

验收标准：

- dry run 是 fixture/test-level。
- 不触发 active runtime。
- 不把 feedback 当 proof。

## v0.54：Host Resume Protocol

目标：定义 host 收到 feedback 后怎样继续。

需要明确：

- repair instruction 如何映射到 host action。
- allowedActions 和 forbiddenActions 如何解释。
- retry step 如何携带 compact evidence。
- human approval 如何阻断自动继续。

## v0.55：Active Integration Decision Gate

目标：判断是否可以进入 active integration。

进入条件：

- 文档已固定。
- Adapter boundary 已稳定。
- Test harness 覆盖 repair loop。
- No proof-surface pollution。
- Benchmark totals 稳定。
- Failure mode 清楚。

如果条件不满足，不进入 active integration。

## 当前最推荐的下一步

先做 v0.50 document set adoption。

原因：

- 用户已经指出方向容易走一步看一步。
- v0.49 已经有足够技术基础。
- 如果不先固定文档，v0.51 之后很容易继续漂移。

v0.50 不应该新增大能力，只应该把方向固定下来。
