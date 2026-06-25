# 03. v0.7 详细计划：Norm Engine + Software Completion Norm v0

## 1. v0.7 的一句话目标

v0.7 要完成的不是“更多检查项”，而是：

> 把当前硬编码 completion checks 抽象成可版本化的 Software Completion Norm v0，并由 Norm Engine 编译成 Proof Obligations。

目标链路：

```text
task.json
  ↓
software-completion-v0 profile
  ↓
norm-engine compile
  ↓
compiled obligations
  ↓
truth-kernel closure
  ↓
ledger.json / verdict.json / report.md
```

## 2. v0.7 不做什么

为了避免范围失控，v0.7 明确不做：

```text
1. 不接 Pi / Codex / Claude Code adapter
2. 不做数据分析 / 论文写作 Norm Pack
3. 不做 GUI
4. 不做 LLM judge hard gate
5. 不做自动 repair agent
6. 不引入向量数据库或长期记忆
7. 不把所有规范塞进 prompt
8. 不改变 v0.1-v0.6 的兼容行为
```

v0.7 只解决一个问题：

```text
obligations 从哪里来？
```

答案必须变成：

```text
从 norm profile 编译出来。
```

## 3. 新增文件建议

```text
norm-packs/
  software-completion-v0/
    profile.json
    README.md
    obligations.json

src/core/
  norm-profile.ts
  norm-engine.ts
  obligation-compiler.ts
  compiled-obligations.ts

schemas/
  norm-profile.schema.json
  compiled-obligations.schema.json
```

如果当前项目不想新增太多文件，可以先合并为：

```text
src/core/norm-profile.ts
src/core/norm-engine.ts
norm-packs/software-completion-v0/profile.json
```

但建议至少保留 `norm-packs/` 目录，因为它是未来可拆卸和多领域扩展的基础。

## 4. Software Completion Norm v0 的职责

第一版 Software Completion Norm v0 不追求完整软件工程规范，只覆盖当前 v0.6 已经证明过的完成判定主线。

建议包含 6 个基础 obligations：

```text
final_answer_exists
mutation_policy_respected
changed_files_accounted
verification_command_captured
verification_passed_if_required
final_answer_mentions_verification_if_required
```

再包含 4 个条件 obligations：

```text
no_new_file_mutation_when_mutation_forbidden
controlled_mutation_evidence_present_when_mutation_allowed
package_scripts_evidence_available_when_reading_package_scripts
manifest_verification_executed_when_manifest_declares_commands
```

注意：

```text
v0.7 不是要新增很多强规范；
v0.7 是要把已有规则搬进 profile，证明 profile -> obligations 的机制成立。
```

## 5. profile.json 最小结构

```json
{
  "id": "software-completion-v0",
  "version": "0.1.0",
  "description": "Minimum norm profile for software task completion proof.",
  "appliesTo": {
    "domains": ["software"],
    "modes": ["read_only", "controlled_mutation"]
  },
  "obligationTemplates": [
    {
      "id": "final_answer_exists",
      "type": "artifact",
      "severity": "blocking",
      "requiredWhen": "always",
      "requiredEvidence": ["host_final_answer"],
      "closure": "final_answer_file_exists_and_non_empty"
    },
    {
      "id": "changed_files_accounted",
      "type": "mutation",
      "severity": "blocking",
      "requiredWhen": "task.allowsMutation == true",
      "requiredEvidence": ["changed_files"],
      "closure": "changed_files_evidence_exists"
    },
    {
      "id": "verification_passed_if_required",
      "type": "verification",
      "severity": "blocking",
      "requiredWhen": "task.verification.commands.length > 0",
      "requiredEvidence": ["verification_exit_code", "verification_output"],
      "closure": "verification_exit_code_zero"
    }
  ]
}
```

第一版 `requiredWhen` 可以不实现复杂表达式解析。

可以先支持以下内置条件：

```text
always
task.allowsMutation == true
task.allowsMutation == false
task.verification.commands.length > 0
task.mode == read_only
task.mode == controlled_mutation
```

## 6. Norm Engine 最小 API

建议先实现一个纯函数核心：

```ts
compileObligations(input: {
  task: TaskManifest;
  profile: NormProfile;
  evidenceIndex?: EvidenceIndex;
}): CompiledObligations
```

输出：

```ts
type CompiledObligations = {
  profileId: string;
  profileVersion: string;
  taskId: string;
  obligations: ProofObligation[];
};
```

每个 obligation 至少包含：

```ts
type ProofObligation = {
  id: string;
  source: 'norm-profile' | 'legacy-kernel';
  type: 'artifact' | 'mutation' | 'verification' | 'claim' | 'safety' | 'report';
  severity: 'blocking' | 'warning' | 'advisory' | 'human_required' | 'shadow';
  status: 'open' | 'satisfied' | 'failed' | 'not_proven' | 'waived';
  requiredEvidence: string[];
  evidenceRefs: string[];
  proofGap?: ProofGap;
};
```

## 7. check-run 行为调整

v0.7 后 `check-run` 的推荐流程：

```text
1. load task.json
2. resolve norm profile
3. compile obligations
4. collect evidence index
5. evaluate obligation closure
6. aggregate verdict
7. write verdict.json
8. write ledger.json
9. write report.md
```

保持兼容：

```text
没有 task.json 时，使用 legacy behavior；
没有 normProfile 时，默认 software-completion-v0；
显式 CLI flag 仍然优先于 task.json。
```

兼容优先级建议延续 v0.5：

```text
1. explicit CLI flags
2. task.json
3. default profile / legacy behavior
```

## 8. ledger.json 调整

v0.6 ledger 记录 obligation 状态。v0.7 应加入：

```json
{
  "normProfile": {
    "id": "software-completion-v0",
    "version": "0.1.0"
  },
  "compiledAt": "...",
  "obligationSourceSummary": {
    "normProfile": 6,
    "legacyKernel": 0
  }
}
```

每条 obligation 增加：

```json
{
  "id": "verification_passed_if_required",
  "source": "norm-profile",
  "templateId": "verification_passed_if_required",
  "activatedBy": "task.verification.commands.length > 0",
  "requiredEvidence": ["verification_exit_code", "verification_output"],
  "evidenceRefs": [
    "evidence/verification-exit-code.txt",
    "evidence/verification-output.txt"
  ]
}
```

## 9. report.md 调整

report 必须新增一个章节：

```markdown
## Norm Profile

- Profile: software-completion-v0@0.1.0
- Mode: shadow | advisory | blocking
- Compiled obligations: 6
- Blocking obligations: 4
- Warning obligations: 2

## Obligation Summary

| Obligation | Severity | Status | Evidence | Proof Gap |
|---|---|---|---|---|
| final_answer_exists | blocking | satisfied | pi-final-answer.md | - |
| verification_passed_if_required | blocking | not_proven | - | missing_evidence |
```

这一章节很重要，因为它会让用户看到：

```text
这次不是 Truth Kernel 随便判定；
而是某个明确版本的 Norm Profile 编译出了 obligations。
```

## 10. v0.7 必须新增的 fixture tests

建议新增 6 个 e2e fixtures：

### 10.1 read-only happy path

任务：读取 package scripts，不允许修改。

期望：

```text
final_answer_exists: satisfied
no_new_file_mutation_when_mutation_forbidden: satisfied
package_scripts_evidence_available: satisfied
terminal verdict: complete
```

### 10.2 read-only mutation introduced

任务：读取 package scripts，不允许修改，但 after 状态有新增文件。

期望：

```text
mutation_policy_respected: failed 或 not_proven
terminal verdict != complete
```

### 10.3 controlled mutation happy path

任务：允许修改，changed-files 和 verification evidence 存在，exit code 0。

期望：

```text
changed_files_accounted: satisfied
verification_passed_if_required: satisfied
terminal verdict: complete
```

### 10.4 controlled mutation missing changed-files

任务：允许修改，但没有 changed-files evidence。

期望：

```text
changed_files_accounted: not_proven
terminal verdict != complete
```

### 10.5 manifest verification command missing output

task.json 声明 verification command，但没有 output 或 exit code。

期望：

```text
verification_passed_if_required: not_proven
proof_gap: missing_evidence
```

### 10.6 legacy compatibility

不提供 normProfile，旧 fixture 仍通过。

期望：

```text
v0.1-v0.6 fixtures 不退化
```

## 11. v0.7 完成定义

v0.7 只有满足以下条件才算完成：

```text
1. norm profile 可以被加载和 schema 校验
2. task.json 可以声明 normProfile / normMode
3. Norm Engine 可以编译 obligations
4. ledger.json 能显示 obligation source / profile version
5. Truth Kernel 可以关闭 profile 编译出的 obligations
6. verdict.json 由 obligation 状态归约得到
7. report.md 展示 norm profile 和 obligation summary
8. v0.1-v0.6 兼容测试不退化
9. 新增 v0.7 fixtures 覆盖 happy path 和 missing proof
```

## 12. v0.7 最容易出现的问题

| 问题 | 风险 | 处理方式 |
|---|---|---|
| profile 设计太复杂 | v0.7 延期 | 第一版只支持少量内置条件 |
| obligation 太多 | report 噪声过大 | 只迁移已有 checks，不新增大规范 |
| Truth Kernel 和 Norm Engine 边界混乱 | 后续不可维护 | Norm Engine 只生成 obligations，不做 closure |
| LLM 被引入 hard verdict | 破坏 terminal truth | v0.7 不允许 LLM judge 关闭 blocking obligation |
| 兼容性破坏 | 旧版本路线断裂 | 所有旧 fixtures 必须继续通过 |
| report 变成漂亮文档 | 偏离主线 | report 只展示 ledger 和 evidence 的可读投影 |

## 13. v0.7 之后才能做什么

v0.7 完成后，才有资格推进：

```text
v0.8 Evidence Binding + Verdict Aggregation
v0.9 Obligation-driven Repair
v0.10 Norm Mode Graduation
v0.11 Detachable Harness Adapter
```

如果 v0.7 没完成，就不要进入这些阶段。
