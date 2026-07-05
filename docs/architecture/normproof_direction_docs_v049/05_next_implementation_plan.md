# 后续实现计划

## 总原则

下一阶段不要继续堆 profile、template、fixture。

重点应该从 test-level loop harness 走向 host adapter boundary。

## v0.50：CI failure cleanup

目标：先恢复 CI 健康，移除 contract tests 对 ignored generated benchmark artifacts 的依赖。

建议动作：

- 将 project development feedback proof-surface exclusion tests 改为读取 tracked fixture。
- 不在 contract tests 中运行 benchmark runner 作为 hidden setup。
- 保持文档不参与 proof evidence。
- 增加轻量测试，确认 clean checkout 不需要 test/benchmark/generated。
- 不改 runtime。
- 不改 benchmark totals。

验收标准：

- npm test 不依赖 ignored generated benchmark artifacts。
- feedback metadata 不写入 ledger 或 context bundle proof surfaces。
- benchmark totals 不变。

## v0.51：Host Feedback Adapter Boundary Contract

目标：定义 host 与 NormProof 的外部交互 envelope。

建议动作与重点：
- 说明 host 如何提交 step，NormProof 如何返回 feedback packet，host 如何继续下一步。
- 仍然 metadata-only，不接 runtime。

验收标准：
- 接口能清晰定义交互边界，包住 Step 提交与 Feedback 返回的数据流。

## v0.52：Evidence Handoff Contract

目标：定义 host 修复 evidence 的 compact handoff 语义。

建议动作与重点：
- 说明 repair packet 要求的 expected evidence ids 如何由 handoff bundle 满足。
- 不执行命令，不验证真实输出真假，不写 ledger proof surface。

验收标准：
- Handoff bundle 能在不触发真实执行的情况下匹配并解除相应的 expected evidence ids 阻断。

## v0.53：Adapter Shell Test Harness

目标：将 adapter boundary、evidence handoff、v0.49 loop harness 串成 test-level shell。

建议动作与重点：
- 跑通 submit step、repair feedback、evidence handoff、next step、continue_allowed。
- 不接 production runtime。

验收标准：
- 跑通完整的多步反馈修复循环。

## v0.54：Self-Development Dogfood Scenario

目标：用 NormProof 自己的项目开发任务做 dry-run 场景。

建议动作与重点：
- 表达缺 typecheck/test/benchmark evidence、逐步补证据、最终 continue_allowed。
- 仍然 compact metadata only，不读取真实 git diff，不接真实 CI。

验收标准：
- 完成 NormProof 自我开发任务的模拟验证，跑通完整的证据补全流程。

## v0.55：Active Integration Decision Gate

目标：在进入 active integration design 前做合同层决策。

建议动作与重点：
- 检查 dogfood 三步结果、benchmark totals、proof-surface exclusion、direction docs、runtime boundary metadata。
- 仍然只消费 compact metadata，不接 runtime，不读取真实 git diff，不调用真实执行。

验收标准：
- 所有合同层 gate satisfied 时返回 ready_for_active_integration_design；关键 gate 缺失时返回 blocked。

## v0.56：Active Integration Design Proposal

目标：把 v0.55 ready decision 转成 active integration design proposal。

建议动作与重点：
- 声明 design-only scope、compact adapter input/output、forbidden runtime actions、proof-surface exclusion、human approval policy、ordered implementation stages。
- 仍然不接 runtime，不执行命令，不读取真实 git diff，不写 ledger proof surface。

验收标准：
- ready decision 和完整 design policy 产生 design_ready；缺失关键 design gate 时返回 blocked。

## v0.57：Host Adapter Invocation Contract

目标：定义 future host adapter 可提交 compact observations 的 invocation contract。

建议动作与重点：
- 声明 compact-only capability、intended adapter action、metadata-only observation batch、submission mapping。
- 仍然不接 runtime，不执行命令，不扫描文件，不读取真实 git diff，不写 ledger proof surface。

验收标准：
- design_ready proposal 和完整 compact invocation contract 产生 invocation_ready；缺失关键 contract gate 时返回 blocked。

## v0.58：Active Integration Replay Harness

目标：用纯合同 replay harness 串接 v0.56 design_ready proposal、v0.57 invocation_ready input、既有 dogfood 场景和 compact replay events。

建议动作与重点：
- 检查 replay events compact、非空、有序，并覆盖每个 required event kind 一次。
- 检查 replay event 的 sessionId、runId、loopId 同 invocation input 和 dogfood session 一致。
- 证明 dogfood 状态仍是 repair_required、repair_required、continue_allowed，且 finalCanFinalize 为 true。
- 仍然不接 runtime，不执行命令，不扫描文件，不读取真实 git diff，不写 ledger proof surface。

验收标准：
- design_ready、invocation_ready、dogfood continue_allowed 和完整 replay event sequence 产生 replay_ready；缺失关键 replay gate 时返回 blocked。

## v0.59：Runtime Safety and Implementation Readiness Gate

目标：在 v0.58 replay_ready 之后，用纯合同 readiness gate 判断是否可以进入 controlled scaffold design。

建议动作与重点：
- 检查 runtime safety boundary 仍然关闭，没有新增 active runtime、active verifier、命令执行、文件扫描、文件写入、真实 diff 校验、ledger proof 写入、generated benchmark 读取或 hidden benchmark setup。
- 检查 explicit approval 仍然是 controlled scaffold 前置要求；approval 未记录时只能 deferred，不能授权 runtime integration。
- 检查 benchmark totals、proof-surface exclusion 和 direction docs 仍然稳定。
- 仍然不接 runtime，不执行命令，不扫描文件，不读取真实 git diff，不写 ledger proof surface。

验收标准：
- replay_ready 和完整 safety checks 在 approval 记录后产生 ready_for_controlled_scaffold_design；approval 或 replay 前置项未完成时产生 deferred；关键 safety gate 缺失时产生 blocked。

## v0.60：Minimal Controlled Active Integration Scaffold

目标：在 v0.59 ready_for_controlled_scaffold_design 之后，增加最小 controlled scaffold，把 readiness result、v0.57 invocation input、v0.58 replay input 和 compact observation metadata 串成 implementation-shaped but metadata-only 的纯合同结果。

建议动作与重点：
- 只接受 controlled_metadata_only scaffold mode、compact observations 和 metadata-only mapping。
- 检查 observation batch 的 invocationId、sessionId、runId、loopId 与 invocation input 一致。
- 检查 mapping 只引用 batch 中存在的 observation ids，且 raw content 不进入 scaffold。
- 仍然不执行命令，不扫描文件，不读取真实 git diff，不写 ledger proof surface。

验收标准：
- ready readiness、invocation_ready、replay_ready 和完整 compact scaffold metadata 产生 scaffold_ready；缺失关键 scaffold gate 时产生 blocked；本文档不授权 production runtime integration。

## v0.61：Controlled Scaffold Adapter Intake

目标：增加 adapter-owned compact intake，把 compact host envelope 规范化为 v0.60 controlled scaffold input。

建议动作与重点：
- 只接受 compact envelope、controlled_metadata_only scaffold mode、compact observations 和 metadata-only mapping。
- 检查 readiness result、v0.57 invocation input、v0.58 replay input 和 v0.60 scaffold input 都保持 ready。
- 仍然不执行命令，不扫描目录，不读取项目文件，不读取真实 git diff，不写 ledger proof surface。

验收标准：
- valid compact intake 产生 intake_ready，返回的 scaffold input 可由 v0.60 产生 scaffold_ready；缺失关键 intake gate 时产生 blocked；本文档不授权 production runtime integration。

## v0.62：Controlled Scaffold Runtime Run

目标：增加 runtime-owned in-memory run，从 v0.61 Controlled Scaffold Adapter Intake 编排到 v0.60 Controlled Active Integration Scaffold。

建议动作与重点：
- 输入只接受 v0.61 compact intake input，输出保留 intakeResult 和 scaffoldResult。
- 只有 intake_ready 和 scaffold_ready 同时成立时才产生 runtime_scaffold_ready。
- 仍然不执行命令，不扫描目录，不读取项目文件，不写 public proof artifact，不写 verdict.json、ledger.json 或 context-bundle.json。

验收标准：
- valid runtime run 产生 runtime_scaffold_ready；intake 或 scaffold 缺失关键 gate 时产生 blocked；本文档不授权 production runtime integration。

## v0.63：Controlled Scaffold Host Resume Projection

目标：增加 policy-owned host resume projection，把 v0.62 blocked runtime scaffold run 投影为 compact host-facing repair instructions。

建议动作与重点：
- runtime_scaffold_ready 产生 no_resume_needed，instructions 为空。
- blocked runtime result 根据 runtime、intake 和 scaffold source gate ids 产生 stable repair action kinds。
- 仍然不执行命令，不扫描目录，不读取项目文件，不写 public proof artifact，不写 verdict.json、ledger.json 或 context-bundle.json。

验收标准：
- ready runtime result 产生 no_resume_needed；blocked runtime result 产生 resume_ready 和 compact instructions；本文档不授权 production runtime integration。

## v0.64：Controlled Scaffold Host Dry Run Packet

目标：增加 adapter-owned dry run packaging，把 v0.62 runtime run result 和 v0.63 resume result 包装为 compact host-facing dry run packet。

建议动作与重点：
- ready runtime result 加 no_resume_needed resume result 产生 dry_run_ready。
- blocked runtime result 加 resume_ready 或 blocked resume result 产生 dry_run_ready。
- 不匹配的 runtime/resume status pair 产生 blocked。
- 携带 resumeInstructionIds，但拒绝 raw content allowed instruction。
- 仍然不执行命令，不扫描目录，不读取项目文件，不写 public proof artifact，不写 verdict.json、ledger.json 或 context-bundle.json。

验收标准：
- 合法 runtime/resume pair 产生 dry_run_ready；不合法 pair 或 metadata-only 约束缺失时产生 blocked；本文档不授权 production runtime integration。

## v0.65：Controlled Scaffold Host Review Summary

目标：增加 adapter-owned review summary packaging，把 v0.62 runtime run result、v0.63 resume result 和 v0.64 dry run packet result 包装为 compact host-facing review summary。

建议动作与重点：
- ready runtime result、no_resume_needed resume result 和 dry_run_ready packet 产生 no_action_needed summary。
- blocked runtime result、resume_ready resume result 和 dry_run_ready packet 产生 show_resume_instructions summary。
- blocked runtime result、blocked resume result 和 dry_run_ready packet 产生 show_resume_blockers summary。
- blocked dry run packet 在包含 packet issue 或 blocking reason 时产生 inspect_packet_blockers summary。
- 仍然不执行命令，不扫描目录，不读取项目文件，不写 public proof artifact，不写 verdict.json、ledger.json 或 context-bundle.json。

验收标准：
- 合法 runtime/resume/packet outcome 产生 review_summary_ready；不一致的版本、status、instruction id 或 metadata-only 约束缺失时产生 blocked；本文档不授权 production runtime integration。

## 当前最推荐的下一步

完成 v0.65 后，再评估是否扩大 controlled scaffold host review summary 的合同覆盖面；本文档不授权 runtime integration；本文档不授权 production runtime integration。
