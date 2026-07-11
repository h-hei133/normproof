# 08. 中长期路线图

## 1. 总路线

从 v0.6 开始，建议路线为：

```text
v0.7  Norm Engine + Software Completion Norm v0
v0.8  Evidence Binding + Verdict Aggregation
v0.9  Obligation-driven Repair Plan
v0.10 Norm Modes + Token / Scope Control
v0.11 Detachable Harness Contract + Mock Adapter
v0.12 Real Unseen Software Task Benchmark
v0.13 Data Analysis Norm Pack v0
v0.14 Paper / Research Writing Norm Pack v0
v0.15 Feedback-to-Norm Proposal
v0.16 Cross-domain Review-only Evaluation
v0.17 Host Adapter Hardening
v0.18 Norm Pack Versioning and Governance
```

近阶段要详细做，远阶段只保留方向，避免项目变成庞大平台。

## 2. 近阶段：v0.7-v0.12

### v0.7：Norm Engine + Software Completion Norm v0

目标：

```text
obligations 从 profile 编译出来，而不是 Truth Kernel 硬编码。
```

必须完成：

```text
norm-packs/software-completion-v0/profile.json
norm-profile loader
norm-engine compiler
compiled obligations
ledger source/profile metadata
report Norm Profile section
v0.7 fixtures
```

不做：

```text
多领域
Pi adapter
LLM judge
自动 repair
```

### v0.8：Evidence Binding + Verdict Aggregation

目标：

```text
evidence 明确绑定 obligations，terminal verdict 从 obligation 状态归约。
```

必须完成：

```text
evidence registry
evidence authority
obligation evidence binding
proof gap taxonomy
verdict aggregator
multi-verdict explanation
```

### v0.9：Obligation-driven Repair Plan

目标：

```text
not_proven / failed 不再只是报告，而是生成针对 open obligation 的 repair-plan.json。
```

必须完成：

```text
repair owner
next evidence needed
recommended action
forbidden shortcut
post-repair verification expectation
```

### v0.10：Norm Modes + Token / Scope Control

目标：

```text
shadow / advisory / blocking 渐进强制，避免规范过重。
```

必须完成：

```text
normMode in task.json
wouldBlock report
open obligations summary
prompt-sized summary
no full norm prompt requirement
```

### v0.11：Detachable Harness Contract + Mock Adapter

目标：

```text
NormProof 可作为 sidecar 被外部 host 调用。
```

必须完成：

```text
stable CLI
stable JSON I/O
mock host adapter
host final answer evidence standard
adapter fixture
```

### v0.12：Real Unseen Software Task Benchmark

目标：

```text
证明 NormProof 在真实未适配软件任务中能发现 proof gaps，并不假成功。
```

建议任务数：

```text
5-10 个 unseen software tasks
至少 3 个 controlled mutation tasks
至少 2 个 bugfix / repair tasks
至少 1 个 artifact output task
```

指标：

```text
terminal complete count
not_proven accuracy
false complete count
manual correction count
repair plan usefulness
norm gap detection count
```

## 3. 中阶段：v0.13-v0.16

### v0.13：Data Analysis Norm Pack v0

目标：证明 NormProof 不是 coding-only。

第一版只做 review-only。

Obligations：

```text
input_data_declared
data_dictionary_present
missing_value_policy_declared
analysis_steps_reproducible
claims_trace_to_data
causal_claims_marked_or_rejected
```

输入：

```text
csv/xlsx
analysis.md
notebook/script optional
chart optional
```

输出：

```text
norm verdict
claim proof gaps
repair plan
```

### v0.14：Paper / Research Writing Norm Pack v0

目标：证明 claim-evidence proof 可用于科研写作。

第一版只做文本审查，不做实验设计自动化。

Obligations：

```text
major_claims_extracted
claim_evidence_map_present
citations_bound_to_specific_claims
unsupported_claims_marked_not_proven
limitations_present
novelty_claim_checked_as_warning
```

### v0.15：Feedback-to-Norm Proposal

目标：把人类反馈转化为 norm proposal，而不是直接污染规范。

流程：

```text
human feedback
  ↓
feedback classification
  ↓
norm proposal
  ↓
human approval
  ↓
norm pack version bump
```

### v0.16：Cross-domain Review-only Evaluation

目标：同一个 Truth Kernel + Obligation Ledger 支撑多个领域。

任务分布：

```text
software: 10
data-analysis: 10
paper-writing: 10
```

重点不是完成任务，而是检查：

```text
missing proof detection
not-proven discipline
norm verdict consistency
repair plan precision
```

## 4. 远阶段：v0.17 之后

远阶段只保留方向，不现在展开。

### v0.17：Host Adapter Hardening

支持真实宿主：

```text
Pi sidecar
Codex CLI / task output adapter
Claude Code output adapter
CI adapter
```

原则：

```text
adapter 只转换输入输出，不下 verdict。
```

### v0.18：Norm Pack Versioning and Governance

引入：

```text
norm pack version
migration notes
waiver expiration
rule promotion shadow -> advisory -> blocking
historical trace simulation
```

### v0.19：Math / Formal Proof Norm Pack Draft

只做低风险 proof review：

```text
claim inventory
proof step trace
Lean / formal verifier optional
unsupported lemma not_proven
```

### v0.20：Physics / Simulation Norm Pack Draft

只做仿真报告审查：

```text
units declared
parameters declared
boundary conditions declared
uncertainty / numerical method noted
reproducibility evidence
```

### v0.21：Visual / Video / 3D Artifact Norm Packs Draft

只做交付 artifact 审查：

```text
output spec
asset source
license / provenance
format correctness
claim-source binding
```

### 生物 / 医学相关任务

只放在更后面。

原则：

```text
先做论文/报告/claim-evidence 审查；
不要早期做实验自动化、临床建议或高风险 protocol generation。
```

## 5. 长期路线图表

| 阶段 | 目标 | 必须证明 |
|---|---|---|
| v0.7 | Norm Engine | obligations 可以由 profile 编译 |
| v0.8 | Evidence Binding | evidence 明确关闭 obligations |
| v0.9 | Repair Plan | proof gap 可以导向补证据动作 |
| v0.10 | Norm Modes | 规范可以渐进强制 |
| v0.11 | Detachable Contract | 外部 host 可调用 NormProof |
| v0.12 | Real Software Benchmark | 真实任务中不假成功 |
| v0.13 | Data Norm Pack | 非软件领域可用 |
| v0.14 | Paper Norm Pack | claim-evidence proof 可用 |
| v0.15 | Feedback-to-Norm | 规范可以演化 |
| v0.16 | Cross-domain Eval | 通用 proof harness 成立 |

## 6. 路线图中的关键暂停点

每个阶段完成后要问：

```text
这个能力是否进入了 ledger / verdict / report？
是否有 fixture 覆盖？
是否保持 not-proven discipline？
是否没有把 LLM claim 当 terminal proof？
是否没有破坏 host-agnostic？
```

如果答案是否定的，就不要进入下一阶段。
