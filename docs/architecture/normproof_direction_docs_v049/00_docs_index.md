# NormProof Host Feedback 文档索引

状态：v0.49 之后
用途：固定接下来一段开发方向，避免继续走一步看一步。

Historical status note as of 2026-07-07: this v0.49 document set is retained as an old planning snapshot. Several planned items in this set have since been completed or superseded by later project-development feedback work, including the v0.77 through v0.91 current technical solution chain, v0.83 minimal real read-only workspace inventory adapter, v0.84 selected evidence reader adapter, v0.85 proof-owned evidence binding candidate rule, v0.86 minimal active host feedback loop, v0.87 proof-owned binding dry run, v0.88 proof-owned binding approval gate, v0.89 shadow binding record and builder, v0.90 shadow ledger binding integration, and v0.91 sidecar shadow binding artifact output. Use `docs/architecture/current-implementation-system-map.md` and `docs/architecture/project-development-feedback-capability-map.md` for the current technical solution status.

这组文档回答四个问题：

1. NormProof 现在到底要解决什么问题。
2. 哪些原则不能被后续实现破坏。
3. v0.44 到 v0.49 已经完成了什么，还没有完成什么。
4. 接下来应该怎样从 test-level harness 走向 host feedback adapter，而不是继续堆 metadata。

## 文档列表

- 01_direction_and_scope.md
  - 定义主方向、阶段边界、近期目标和非目标。
- 02_principles_and_boundaries.md
  - 固定 Truth surface、Evidence authority、metadata-only 边界、禁止事项。
- 03_current_state_v049.md
  - 汇总 v0.44 到 v0.49 当前项目状态、关键 artifact、已完成能力和缺口。
- 04_target_design.md
  - 描述 Host Feedback Loop 的目标设计、数据流、核心对象和状态变化。
- 05_next_implementation_plan.md
  - 给出 v0.50 之后的实现计划，先恢复 CI 健康，再走向 adapter boundary。
- 06_agent_execution_rules.md
  - 给 agent 使用的执行规范、验收清单、漂移检查。

## 推荐阅读顺序

先读 01 和 02，确定方向与边界。

再读 03，确认当前状态。

然后读 04，理解目标设计。

最后读 05 和 06，用来拆后续任务。

## 当前一句话结论

NormProof 的当前公开实现是 detachable sidecar proof kernel plus review benchmarks；project-development feedback 已推进到 v0.77 through v0.91 current technical solution chain，并且 v0.83 through v0.87 是 limited real observed-state chain，v0.88 是 non-binding approval gate，v0.89 是 shadow binding record and builder，v0.90 是 shadow ledger binding integration，v0.91 是 sidecar shadow binding artifact output，但仍不是 production active runtime loop 或 proof evidence.

当前下一方向以 `docs/architecture/current-implementation-system-map.md` 为准：guarded project-development loop entry。该方向是 compact planning metadata input only，不是 real Continuous Integration invocation，不是 real Continuous Integration log reading，不是 real Continuous Integration output validation，不是 command execution，不是 real command output validation，不是 real diff validation，不是 proof evidence binding，不是 ledger writing，也不是 obligation closure 或 public command entry。

Current boundary note: not real Continuous Integration invocation, not command execution, not proof evidence binding, not ledger writing, not obligation closure, and not production active runtime loop.
