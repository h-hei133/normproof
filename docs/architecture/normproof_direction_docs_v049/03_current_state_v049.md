# 当前状态 v0.49

## 总览

截至 v0.49，NormProof 已经完成 project development feedback loop 的 test-level 核心链条。

已经具备：

- Host feedback contract。
- Project development feedback profile。
- Missing verification evidence packet fixture。
- Deterministic packet builder。
- Two-step exchange harness。
- Multi-step loop harness。

仍未具备：

- Host adapter boundary。
- Adapter test harness。
- Self-hosted project development dry run。
- Active runtime loop。
- Real host resume protocol。

## v0.44：Host Feedback Contract

新增 host feedback loop 的基础 contract。

关键对象：

- HostStepRequest
- GateFeedbackPacket
- GateFeedbackItem
- RepairInstruction
- LoopStateSnapshot
- HostResumePolicy

作用：定义中途反馈长什么样。

边界：metadata-only，不接 runtime。

## v0.44.1 与 v0.44.2：Contract cleanup

加严 contract invariant：

- canFinalize 与 blocking item 状态一致。
- repair_required 必须有 open item 和 repair instruction。
- human_review_required 必须有 human review item。
- blocked 必须不可 resume。
- createdAt 必须是带 timezone marker 的 ISO timestamp。
- 删除 contract tests 中隐藏生成 benchmark artifacts 的副作用。

## v0.45：Project Development Feedback Profile

新增 project development feedback profile。

核心内容：

- project development obligations。
- compact evidence requirements。
- feedback templates。
- activation policy。

重要版本：

- profileVersion：0.45
- profileId：project-development-feedback-v0
- hostFeedbackContractVersion：0.44.1

边界：profile_only，不产生 proof truth。

## v0.45.1：Profile cleanup

加严 profile validator：

- feedback template severity 必须匹配目标 obligation severity。
- proof-surface exclusion 包含 feedback template ids。
- 删除 v0.45 过程型 draft docs。

## v0.46：Feedback Packet Fixture

新增 fixture：

- test/fixtures/project-development-feedback/missing-verification-evidence-packet.json

场景：

- changed files present。
- typecheck evidence missing。
- test evidence missing。
- benchmark evidence missing。
- packet status repair_required。
- canFinalize false。

作用：展示一个具体 host-facing repair packet。

## v0.47：Packet Builder

新增 pure builder：

- src/contracts/proof/project-development-feedback/packet-builder.ts

作用：从 HostStepRequest + profile templates 构造 GateFeedbackPacket。

关键能力：

- 自动构造 items。
- 自动构造 repairInstructions。
- 自动构造 loopState。
- 自动构造 resumePolicy。
- 输出必须通过 validateGateFeedbackPacket。

## v0.48：Exchange Harness

新增 two-step exchange harness：

- src/contracts/proof/project-development-feedback/exchange-harness.ts

流程：

1. initialRequest 缺 evidence。
2. 输出 repair_required。
3. repairedRequest 补齐 evidence。
4. 输出 continue_allowed。

## v0.48.1：Exchange cleanup

加严：

- continueIteration 必须大于 repairIteration。
- repairedRequest.openObligationIds 必须为空，才允许 canFinalize true。

## v0.49：Loop Harness

新增 pure loop harness：

- src/contracts/proof/project-development-feedback/loop-harness.ts

三步流程：

1. typecheck、test、benchmark 都缺，输出 repair_required。
2. 只修 typecheck，继续输出 repair_required。
3. 修完 test 和 benchmark，输出 continue_allowed。

这已经接近真实 host feedback loop 的行为模型，但仍是 test-level harness。

## 当前关键缺口

缺口不是 contract，也不是 metadata。

真正缺口是 adapter boundary：

- Host 如何提交 step。
- Host 的工作状态如何被转成 HostStepRequest。
- Feedback packet 如何返回 host。
- Host 如何带 compact evidence retry。
- Loop state 如何在 test harness 中被保存和推进。

下一阶段应该围绕这些缺口推进。
