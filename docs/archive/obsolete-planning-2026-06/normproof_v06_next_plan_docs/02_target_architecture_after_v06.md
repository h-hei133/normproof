# 02. v0.6 之后的目标架构

## 1. 目标架构总览

v0.6 之后的目标不是“更多检查项”，而是让 NormProof 具备一个可插拔的 Norm Engine。

目标链路：

```text
Host / Human / External Agent
        ↓
Task Manifest               Norm Profile
        ↓                         ↓
        └──────→ Norm Engine ←────┘
                     ↓
          Compiled Proof Obligations
                     ↓
          Evidence Collection / Binding
                     ↓
              Truth Kernel
                     ↓
            Verdict Aggregator
                     ↓
        verdict.json + ledger.json + report.md
```

## 2. 五层结构

建议把 v0.7 之后的系统拆成五层。

```text
1. Run / Manifest Layer
2. Norm Engine Layer
3. Evidence Layer
4. Truth / Verdict Layer
5. Report / Adapter Layer
```

### 2.1 Run / Manifest Layer

已有基础：

```text
task.json
run-metadata.json
evidence/*
```

下一步需要在 task manifest 中增加：

```json
{
  "normProfile": "software-completion-v0",
  "normMode": "shadow",
  "taskType": "read_only | controlled_mutation | bugfix | feature | artifact_generation"
}
```

原则：

```text
manifest 声明本次任务是什么；
norm profile 声明本次任务要满足哪些规范义务；
truth kernel 判断这些义务是否被 evidence 关闭。
```

### 2.2 Norm Engine Layer

新增核心模块。

职责：

```text
1. 读取 task.json
2. 选择 norm profile
3. 根据 task mode / task type / constraints 编译 obligations
4. 初始化 obligation ledger
5. 把 compiled obligations 交给 check-run / truth kernel
```

Norm Engine 不应该负责：

```text
执行 host task
调用 LLM judge 宣称 pass/fail
替代 Truth Kernel 下 verdict
直接修改 workspace
```

### 2.3 Evidence Layer

已有 evidence：

```text
git-status-before.porcelain
git-status-after.porcelain
git-diff-before.patch
git-diff-after.patch
changed-files.txt
verification-command.txt
verification-output.txt
verification-exit-code.txt
pi-final-answer.md
package-scripts.json
```

下一步需要增加 evidence binding 概念：

```json
{
  "obligationId": "verification_passed",
  "evidenceRefs": [
    "evidence/verification-command.txt",
    "evidence/verification-output.txt",
    "evidence/verification-exit-code.txt"
  ],
  "bindingStatus": "bound",
  "authority": "terminal"
}
```

也就是说：

```text
不是 evidence 文件存在就算完成；
必须说明 evidence 关闭了哪条 obligation。
```

### 2.4 Truth / Verdict Layer

Truth Kernel 保持核心地位。

它负责：

```text
obligation closure
proof gap classification
not-proven discipline
terminal verdict derivation
```

但它不应该继续硬编码所有 obligation。

v0.7 后的关系应该是：

```text
Norm Engine：生成 obligations
Truth Kernel：判定 obligations 是否被 evidence 关闭
Verdict Aggregator：从 obligation 状态归约 terminal verdict
```

### 2.5 Report / Adapter Layer

report.md 不只是把 verdict 美化，而应该说明：

```text
本次任务使用了哪个 norm profile
哪些 obligations 是 profile 编译出来的
哪些 obligations satisfied
哪些 obligations failed / not_proven
哪些证据关闭了哪些 obligations
哪些缺口导致 terminal verdict 不能 complete
下一步应如何修复
```

Adapter 层暂时后置。

原因：

```text
在 Norm Engine 稳定之前接 Pi / Codex / Claude Code，
会让你把精力消耗在宿主差异、工具协议和 session 兼容上，
反而推迟核心创新点完成。
```

## 3. 关键数据流

### 3.1 v0.6 数据流

```text
task.json
  ↓
check-run
  ↓
hardcoded checks
  ↓
verdict.json
ledger.json
report.md
```

### 3.2 v0.7 目标数据流

```text
task.json
  ↓
norm-engine compile
  ↓
compiled-obligations.json
  ↓
check-run
  ↓
evidence binding + truth kernel
  ↓
ledger.json
verdict.json
report.md
```

### 3.3 v0.8 目标数据流

```text
task.json
norm-profile.yaml
compiled-obligations.json
evidence-registry.json
  ↓
truth kernel
  ↓
obligation verdicts
  ↓
verdict aggregation
  ↓
terminal verdict + proof gaps + repair hints
```

## 4. 推荐模块边界

```text
src/core/task-manifest.ts
src/core/norm-profile.ts
src/core/norm-engine.ts
src/core/proof-ledger.ts
src/core/evidence-registry.ts
src/core/truth-kernel.ts
src/core/verdict-aggregator.ts
src/core/report.ts
```

模块职责：

| 模块 | 职责 | 不应做的事 |
|---|---|---|
| `task-manifest.ts` | 读取、校验 task.json | 生成 verdict |
| `norm-profile.ts` | 读取、校验 norm profile | 执行 verifier |
| `norm-engine.ts` | 编译 obligations | 关闭 obligations |
| `proof-ledger.ts` | 表达 obligation 状态 | 判断 host 是否完成 |
| `evidence-registry.ts` | 管理 evidence refs 和 authority | 自行宣称 complete |
| `truth-kernel.ts` | closure / proof gap / not-proven | 选择 norm profile |
| `verdict-aggregator.ts` | obligation 状态归约 terminal verdict | 调用 host agent |
| `report.ts` | 人类可读输出 | 作为判定来源 |

## 5. Detachable harness 边界

NormProof 应该保持以下输入输出边界：

```text
Input:
- task.json
- norm profile
- evidence files
- workspace path
- optional host final answer

Output:
- verdict.json
- ledger.json
- report.md
- optional repair-plan.json
```

不应该依赖：

```text
某个 agent 内部 planner
某个 provider 的 response 格式
某个 IDE 的上下文机制
Pi 的内部 session tree
Claude Code 的内部状态
Codex 的内部 task model
```

这就是可拆卸 harness 的关键。

## 6. 最小可行架构

v0.7 只需要做到：

```text
norm-packs/software-completion-v0/profile.json
src/core/norm-profile.ts
src/core/norm-engine.ts
compiled-obligations.json
ledger.json includes compiled obligations
report.md includes norm profile section
```

不要扩大到：

```text
多语言插件系统
多领域 Norm Pack
LLM 领域选择器
自动 repair executor
远程服务
图形界面
```

先让核心闭环成立。
