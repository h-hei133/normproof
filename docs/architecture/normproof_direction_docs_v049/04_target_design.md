# 目标设计

## 目标系统图

目标设计分五层：

1. Host
   - 实际执行任务的主体。
2. Adapter
   - 把 host 当前状态整理成 compact metadata。
3. Feedback Builder
   - 根据 profile template 构造 GateFeedbackPacket。
4. Loop Harness
   - 在 test-level 模拟多轮 repair attempts。
5. Verdict and Ledger
   - 最终 proof truth surface。

## 核心数据流

正常中途反馈流程：

1. Host 做一步工作。
2. Adapter 生成 HostStepRequest。
3. Builder 根据 request 和 profile 选中 feedback templates。
4. 如果缺 evidence，输出 repair_required。
5. Host 根据 repair instruction 补 compact evidence。
6. Adapter 生成下一 HostStepRequest。
7. Loop harness 判断是否继续 repair。
8. 所有 open obligations 清空后，输出 continue_allowed。
9. 最终仍进入既有 verdict and ledger flow。

## HostStepRequest 的角色

HostStepRequest 是 host 当前状态的 compact snapshot。

它应该包含：

- request id
- run id
- loop id
- step index
- task text
- mutation permission
- evidence summary
- open obligation ids
- host claim
- createdAt

它不应该包含：

- raw command output
- raw file body
- raw diff body
- final answer body
- dataset rows
- paper body

## GateFeedbackPacket 的角色

GateFeedbackPacket 是 NormProof 对 host 的中途反馈。

它回答：

- 现在能不能继续。
- 哪些 obligation 还没满足。
- 缺哪些 compact evidence。
- host 应该做哪些 repair action。
- repair 后下一步应怎样 retry。

状态含义：

- repair_required：必须修复后重试。
- continue_allowed：当前 gate 允许继续。
- human_review_required：需要人工判断。
- blocked：当前不能继续。

## Builder 的角色

Builder 是 deterministic mapping：

HostStepRequest + ProjectDevelopmentFeedbackProfile + selected templates
→ GateFeedbackPacket

Builder 不读文件。

Builder 不执行命令。

Builder 不访问 runtime state。

Builder 只接受已整理好的 compact metadata。

## Loop Harness 的角色

Loop Harness 是 test-level 多轮模型。

它验证：

- partial repair 不会被误判为 complete。
- 剩余 missing evidence 会继续产生 repair_required。
- 所有 open obligations 清空后才 continue_allowed。
- request 顺序必须稳定。
- runId 和 loopId 必须一致。

Loop Harness 不是生产 loop。

它是 adapter boundary 之前的行为模型。

## Adapter Boundary 的下一阶段目标

Adapter boundary 应该定义：

- HostStepSubmission
- HostFeedbackResponse
- HostRetrySubmission
- AdapterEvidenceSummary
- AdapterLoopSession

这些名字可以在下个 milestone 中进一步确定。

Adapter boundary 要回答：

1. 谁创建 HostStepRequest。
2. request 的 evidenceSummary 从哪里来。
3. command result 只保留哪些 compact fields。
4. packet 怎样交回 host。
5. host retry 怎样关联上一轮 packet。
6. loop state 怎样在 test 中推进。

## Final truth 仍不变

即使 adapter boundary 成立，最终 truth 仍然不能迁移到 feedback packet。

最终判断仍由 verdict.json 和 ledger.json 承担。
