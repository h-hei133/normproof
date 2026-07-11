# 01. 当前状态与核心方向

## 1. 当前 v0.6 的准确定位

NormProof v0.6 的准确定位是：

> 一个 headless、host-agnostic、manifest-aware、ledger-backed completion proof harness。

它已经不是简单检查脚本，而是有了完整的完成证明链路：

```text
completion manifest / task
        ↓
host final answer
        ↓
deterministic evidence
        ↓
truth kernel
        ↓
verdict.json
        ↓
proof obligation ledger
        ↓
ledger.json
        ↓
report.md
```

当前最重要的成果不是某个 CLI，而是证明了下面这个产品分工成立：

```text
Host agent / human / 外部执行器：负责执行任务
NormProof：负责判断有没有足够证据宣称完成
```

这意味着 NormProof 的价值不绑定某个 agent，不需要和 Pi、Codex、Claude Code、Cursor 正面对抗。它可以成为这些 agent 之外的 detachable proof harness。

## 2. v0.1-v0.6 已经完成了什么

### v0.1：Post-only Completion Proof

建立了最小证明闭环：

```text
task.md
pi-final-answer.md
git-status.txt
git-diff.patch
package-scripts.json
        ↓
truth-kernel
        ↓
verdict.json
```

核心意义：

```text
完成声明可以被外部 harness 审查，而不是由 agent 自己说了算。
```

### v0.2：Before/After Evidence Proof

从静态最终状态升级为状态转移证明：

```text
before evidence
host execution
after evidence
```

核心意义：

```text
NormProof 不要求环境起点完美，只要求 host 没有引入新的未授权变化。
```

### v0.3：Controlled Mutation Proof

开始支持允许修改的开发任务：

```text
changed-files.txt
verification-command.txt
verification-output.txt
verification-exit-code.txt
```

核心意义：

```text
Agent 可以修改代码，但必须证明修改是受控的，并且验证通过。
```

### v0.4：Repeatable Shadow Run Harness

把零散流程包装成可重复运行的 run：

```text
run:init
capture:before
capture:after
verify
check-run
report.md
run-metadata.json
```

核心意义：

```text
NormProof 成为 headless shadow harness，而不只是几个检查函数。
```

### v0.5：Completion Manifest / Task Manifest

引入 `task.json`，把完成判定条件显式化：

```text
version
taskId
mode
goal
workspace
allowsMutation
verification commands
constraints
```

核心意义：

```text
完成条件开始由 manifest 声明，而不是由临时 CLI 参数隐式决定。
```

### v0.6：Proof Obligation Ledger

引入 `ledger.json`，记录：

```text
obligations
evidence bindings
proof gaps
verdict derivation summary
```

核心意义：

```text
NormProof 从 verdict generator 变成 proof obligation state recorder。
```

## 3. v0.6 之后最缺什么

目前缺的不是更多命令，也不是更复杂的 report，而是：

```text
Norm Engine
```

也就是说：

```text
当前 obligations 仍然主要由 Truth Kernel / check-run 硬编码生成；
下一阶段要让 obligations 由 Norm Profile 编译出来。
```

这一步完成后，NormProof 才真正进入你的创新点核心：

```text
规范不是 prompt；
规范不是 checklist；
规范是可执行、可证明、可追踪的 proof obligations。
```

## 4. 新阶段的核心方向

新方向应该表述为：

> NormProof 是一个可信规范完成证明 harness。它把任务和规范编译成 proof obligations，并要求 host agent 用 terminal evidence 关闭这些 obligations；缺失证明时必须 not-proven。

压缩成公式：

```text
Completion Claim
  + Task Manifest
  + Norm Profile
  + Evidence
  → Proof Obligation Ledger
  → Terminal Verdict
```

更短：

```text
不是让 Agent 更会做事，
而是让 Agent 不能无证据地宣称自己按规范完成了事。
```

## 5. 不能偏离的三条主线

### 主线 1：成功必须有 task-relevant proof

任何成功都不能来自：

```text
provider output
host final answer
artifact existence
patch apply success
tool output
status string
report text
```

这些都只能是 candidate evidence 或 derived observation，不能直接变成 terminal complete。

### 主线 2：规范能力必须进入 product behavior

不能做成：

```text
docs-only
catalog-only
surface-only
report-only
evaluation-only
prompt-only
```

所有规范能力至少要进入以下位置之一：

```text
task.json
norm profile
compiled obligations
ledger.json
verdict aggregation
repair plan
report.md
fixture tests
```

### 主线 3：缺 proof 必须 not-proven

缺失证据时，不允许用自然语言补齐结论。

正确行为是：

```text
obligation.status = not_proven
proof_gap.type = missing_evidence | insufficient_evidence | failed_verification | untrusted_evidence
terminal_verdict != complete
```

## 6. v0.7 的核心目标

v0.7 应该叫：

```text
Norm Engine + Software Completion Norm v0
```

它要完成：

```text
Task Manifest
  ↓
Norm Profile Selection
  ↓
Obligation Compilation
  ↓
Ledger Initialization
  ↓
Evidence Binding
  ↓
Verdict Aggregation
```

v0.7 不应该做：

```text
Pi adapter
多领域 norm pack
GUI
复杂 LLM judge
自动 repair agent
跨领域 benchmark
```

v0.7 的成功标准很简单：

```text
同一个 run，在不破坏 v0.1-v0.6 兼容性的情况下，
可以由 software-completion-v0 profile 编译出 obligations，
并由 check-run 输出 norm-aware ledger / verdict / report。
```
