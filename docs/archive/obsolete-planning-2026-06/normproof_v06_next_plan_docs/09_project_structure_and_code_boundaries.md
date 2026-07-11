# 09. 项目结构与代码边界

## 1. 推荐项目结构

建议从 v0.7 开始逐步调整为：

```text
normproof/
  src/
    cli/
      run-init.ts
      capture-before.ts
      capture-after.ts
      verify.ts
      check-run.ts
    core/
      task-manifest.ts
      norm-profile.ts
      norm-engine.ts
      obligation-compiler.ts
      proof-ledger.ts
      evidence-registry.ts
      truth-kernel.ts
      verdict-aggregator.ts
      repair-plan.ts
      report.ts
    evidence/
      git-evidence.ts
      verification-evidence.ts
      final-answer-evidence.ts
      changed-files-evidence.ts
    adapters/
      mock-host/
    schemas/
      task.schema.json
      norm-profile.schema.json
      obligation-ledger.schema.json
      evidence-registry.schema.json
      verdict.schema.json
      repair-plan.schema.json
  norm-packs/
    software-completion-v0/
      profile.json
      README.md
    drafts/
      data-analysis-v0/
      paper-writing-v0/
  fixtures/
    e2e/
      v01-read-only/
      v02-before-after/
      v03-controlled-mutation/
      v07-norm-engine/
      v08-evidence-binding/
      v09-repair-plan/
  docs/
```

如果你现在项目较小，不需要一次性改完。可以先增加：

```text
src/core/norm-profile.ts
src/core/norm-engine.ts
norm-packs/software-completion-v0/profile.json
```

## 2. 核心模块边界

### task-manifest.ts

职责：

```text
读取 task.json
校验字段
处理 CLI flag / task.json / legacy default 优先级
```

不能做：

```text
生成 obligations
关闭 obligations
生成 terminal verdict
```

### norm-profile.ts

职责：

```text
读取 profile.json
校验 profile schema
提供 obligation templates
```

不能做：

```text
读取 workspace
调用 git
执行测试
决定 complete
```

### norm-engine.ts / obligation-compiler.ts

职责：

```text
根据 task manifest + norm profile 编译 active obligations
处理 requiredWhen 条件
输出 compiled-obligations
```

不能做：

```text
根据 evidence 判断 satisfied
把 final answer 当 proof
生成 report 文本
```

### evidence-registry.ts

职责：

```text
扫描 evidence 文件
解析 evidence 类型
标注 authority
生成 evidence index
```

不能做：

```text
自行决定 task complete
```

### proof-ledger.ts

职责：

```text
保存 obligation 状态
evidence bindings
proof gaps
verdict derivation inputs
```

不能做：

```text
调用外部工具
修改 workspace
```

### truth-kernel.ts

职责：

```text
根据 closure rules 判定 obligation 是否 satisfied / failed / not_proven
保持 terminal truth
保持 not-proven discipline
```

不能做：

```text
选择 norm profile
过度理解领域语义
调用 host agent
```

### verdict-aggregator.ts

职责：

```text
从 obligation states 归约 terminal verdict
输出 task/norm/verification/mutation verdict sections
```

不能做：

```text
修改 obligation 状态
信任 report 文本
```

### repair-plan.ts

职责：

```text
根据 proof gaps 生成 repair-plan.json
指明 next evidence needed
指明 repair owner
```

不能做：

```text
自动 apply patch
跳过 reviewed apply
```

## 3. 推荐数据文件边界

每个 run 目录：

```text
runDir/
  task.json
  run-metadata.json
  compiled-obligations.json
  evidence-registry.json
  verdict.json
  ledger.json
  report.md
  repair-plan.json
  evidence/
    git-status-before.porcelain
    git-status-after.porcelain
    git-diff-before.patch
    git-diff-after.patch
    changed-files.txt
    verification-command.txt
    verification-output.txt
    verification-exit-code.txt
    host-final-answer.md
```

`compiled-obligations.json` 可以在 v0.7 先作为调试产物，也可以直接嵌入 ledger。

## 4. 禁止耦合关系

为了保持可拆卸，必须避免：

```text
Truth Kernel 依赖 Pi 内部对象
Norm Engine 调用 provider API
Verdict Aggregator 读取 report.md 反向决策
Adapter 修改 ledger 状态
LLM reviewer 关闭 blocking obligation
Evidence Registry 信任 host success status
```

## 5. schema-first 但不要 schema 爆炸

第一阶段只需要以下 schemas：

```text
task.schema.json
norm-profile.schema.json
obligation-ledger.schema.json
verdict.schema.json
repair-plan.schema.json
```

不要现在就为所有领域写完整 schema。

数据分析、论文写作等先放在 drafts。

## 6. 测试结构

建议按版本组织 e2e fixture：

```text
fixtures/e2e/v07-norm-engine/read-only-happy/
fixtures/e2e/v07-norm-engine/missing-verification/
fixtures/e2e/v08-evidence-binding/untrusted-final-answer/
fixtures/e2e/v09-repair-plan/failed-verification/
```

每个 fixture 包含：

```text
workspace/
run/
expected/verdict.json
expected/ledger.snapshot.json
expected/report.contains.txt
```

## 7. Snapshot 测试注意事项

不要对整个 report.md 做脆弱 snapshot。

推荐检查：

```text
verdict.terminalVerdict
ledger.obligations[].status
ledger.obligations[].source
ledger.obligations[].proofGap.type
report contains key section headings
```

## 8. 命令兼容性

保持已有命令：

```text
run:init
capture:before
capture:after
verify
verify:manifest
check-run / dev
```

新增命令要谨慎。

优先扩展现有命令输出，而不是增加大量命令。

如果需要新增，建议只有：

```text
norm:validate-profile
norm:compile
```

但 v0.7 可以不暴露，只作为内部逻辑。

## 9. 结构演进原则

```text
先内部抽象，后外部命令；
先 JSON 产物，后 report 展示；
先 deterministic verifier，后 LLM explanation；
先软件领域，后跨领域；
先 mock adapter，后 Pi sidecar。
```

## 10. 最小变更路径

如果想以最小改动完成 v0.7：

```text
1. 新增 norm-packs/software-completion-v0/profile.json
2. 新增 src/core/norm-profile.ts
3. 新增 src/core/norm-engine.ts
4. 修改 check-run：load profile -> compile obligations
5. 修改 proof-ledger：记录 source/profile/version
6. 修改 report：展示 Norm Profile section
7. 新增 v0.7 fixtures
```

不要重构整个项目。
