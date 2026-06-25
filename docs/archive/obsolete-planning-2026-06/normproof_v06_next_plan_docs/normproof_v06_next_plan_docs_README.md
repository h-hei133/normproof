# NormProof v0.6 之后的阶段规划

## 一句话结论

NormProof 现在已经完成了一个 **headless、host-agnostic、manifest-aware、ledger-backed completion proof harness** 的原型。v0.6 之后最重要的工作不是继续增加零散 CLI，也不是立刻接入 Pi，而是把目前由 Truth Kernel 硬编码生成的 completion checks 抽象成：

```text
Task Manifest
  ↓
Norm Engine
  ↓
Software Completion Norm v0
  ↓
Compiled Proof Obligations
  ↓
Evidence Binding
  ↓
Truth Kernel / Verdict Aggregator
  ↓
verdict.json + ledger.json + report.md
```

也就是说，下一阶段的核心目标是：

> 把 NormProof 从“完成判定 harness”推进成“规范义务驱动的完成证明 harness”。

## 当前阶段定位

你已经完成的 v0.1-v0.6 可以概括为：

```text
v0.1  Post-only Completion Proof
v0.2  Before/After Evidence Proof
v0.3  Controlled Mutation Proof
v0.4  Repeatable Shadow Run Harness
v0.5  Completion Manifest / Task Manifest
v0.6  Proof Obligation Ledger
```

这条路线已经证明：

```text
Host agent 负责执行任务；
NormProof 负责判断它有没有足够证据宣称完成。
```

但 v0.6 仍然有一个关键问题：

```text
obligations 还主要由 Truth Kernel / check-run 逻辑硬编码生成，
还不是由可版本化、可替换、可演化的 Norm Profile 编译出来。
```

因此 v0.7 的主目标应该是：

```text
Norm Engine + Software Completion Norm v0
```

## 文档目录

| 文件 | 侧重点 |
|---|---|
| `01_current_state_and_core_direction.md` | 当前 v0.6 的准确定位、创新点主线、不能偏离的方向 |
| `02_target_architecture_after_v06.md` | v0.6 之后的目标架构：Norm Engine、Norm Pack、Evidence Binding、Verdict Aggregator |
| `03_v07_norm_engine_software_completion_norm.md` | 近阶段最详细计划：v0.7 应该如何实现 Norm Engine + Software Completion Norm v0 |
| `04_v08_evidence_binding_and_verdict_aggregation.md` | v0.8：Evidence Binding、multi-verdict、proof gap 归因 |
| `05_v09_obligation_driven_repair_and_check_run.md` | v0.9：obligation-driven repair、repair_plan.json、check-run 行为调整 |
| `06_v10_modes_token_and_scope_control.md` | v0.10：shadow/advisory/blocking 模式、token 成本控制、规范强制策略 |
| `07_v11_detachable_harness_and_host_adapters.md` | v0.11：可拆卸 harness 边界、Pi / Codex / Claude Code 适配策略 |
| `08_mid_and_long_term_roadmap.md` | 中长期路线：软件规范稳定后，再扩展数据分析、论文写作和更多领域 |
| `09_project_structure_and_code_boundaries.md` | 建议的项目结构、模块边界、禁止耦合关系 |
| `10_stage_gate_checklists.md` | 每个阶段必须完成的内容和验收清单 |
| `11_risks_limitations_and_requirements.md` | 创新点限制、硬性要求、风险与范围控制 |
| `12_templates_and_schemas.md` | Task、Norm Profile、Obligation、Evidence、Verdict、Repair Plan 模板 |

## 推荐阅读顺序

建议先读：

```text
01_current_state_and_core_direction.md
02_target_architecture_after_v06.md
03_v07_norm_engine_software_completion_norm.md
10_stage_gate_checklists.md
11_risks_limitations_and_requirements.md
```

这五篇足够支撑你开始 v0.7。

## 最重要的项目原则

NormProof 的创新点不是增强模型能力，而是定义一种完成规范：

```text
Agent 不能因为 final answer 存在、patch 已 apply、artifact 已生成、测试命令被执行，
就宣称任务完成。

它必须证明：
1. 任务目标被满足；
2. 允许的修改被记录；
3. 必要验证被执行并通过；
4. 领域规范义务被关闭；
5. 缺失证据时保持 not-proven；
6. verdict 只能由 Truth Kernel / Evidence / Obligation Ledger 归约得出。
```

v0.7 之后的所有开发都应该服务这条主线。
