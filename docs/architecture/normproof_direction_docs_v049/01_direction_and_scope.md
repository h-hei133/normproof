# 方向与范围

## 核心问题

NormProof 要解决的问题不是让 host 声称任务完成，而是让系统能判断完成声明是否有足够证据。

更具体地说，当前主线是：

host 做到一半时，NormProof 能检查当前 compact evidence，发现缺口，生成结构化 repair feedback，然后让 host 补证据或修动作，再继续下一步。

这避免了只在最后做一次 review 的模式。

## 目标形态

目标不是一个单次 verdict 工具，而是一个 gate-mediated host feedback loop。

理想流程：

1. Host 提交一个工作 step。
2. Adapter 把当前状态整理为 HostStepRequest。
3. NormProof 根据 profile 和 evidence summary 生成 GateFeedbackPacket。
4. 如果缺证据，packet 是 repair_required。
5. Host 根据 repair instruction 补 compact evidence 或调整动作。
6. Host 再提交下一 step。
7. 当阻塞项全部满足，NormProof 才返回 continue_allowed。
8. 最后仍由 verdict 和 ledger 承担 proof truth。

## 当前阶段定位

v0.44 到 v0.49 的工作已经完成了合同、profile、fixture、builder、exchange harness、loop harness。

这说明 feedback loop 的数据结构和 test-level 行为已经基本清楚。

但现在仍然不是 active runtime，也不是生产 loop。

当前最重要的下一步是把 adapter boundary 固定下来，而不是继续增加新的 profile 或样例。

## 近期目标

近期目标分三层：

1. 文档固定
   - 固定方向、原则、当前状态、目标设计、后续计划。
2. Adapter boundary
   - 定义 host step 怎样进入 NormProof，feedback packet 怎样返回 host。
3. Test-level integration
   - 用测试证明 adapter boundary 能驱动现有 builder 和 loop harness。

## 非目标

近期不要做这些事：

- 不接 active runtime。
- 不改 RunInputs。
- 不改 sidecar input shape。
- 不改 sidecar result shape。
- 不改 verdict semantics。
- 不改 ledger semantics。
- 不让 feedback metadata 变成 proof evidence。
- 不让 feedback packet 直接 close obligation。
- 不加入 server、daemon、database、UI、network service 或 heavy dependency。
- 不继续为了写样例而扩 metadata。

## 判断是否跑偏

如果一个新任务没有让 host feedback loop 更接近真实 host 交互，它就可能跑偏。

优先级应该是：

1. 固定文档。
2. 固定 adapter boundary。
3. 做 test-level adapter harness。
4. 做 self-hosted dry run。
5. 最后才考虑 active integration。
