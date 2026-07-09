# v1 到 v2 迁移规划

## 1. 当前 v1 能力

v1 已具备：

1. sidecar proof kernel
2. `verdict.json` / `ledger.json` truth surfaces
3. sidecar file command
4. self-development workflow command
5. prepare / intake / admit / reevaluate modes
6. local proof preview
7. agent work packet
8. admission set
9. controlled proof re-evaluation
10. internal runbook and dogfood record

## 2. v1 的问题

1. 用户需要手动转交 JSON。
2. NormProof 不主动控制 agent 运行。
3. post-work observation 仍是人工显式输入。
4. repair 信息不能自动回传 agent。
5. preview 与 final proof 需要用户理解多个中间文件。

## 3. v2 复用策略

### 3.1 保留 Proof Kernel

不重写 proof runtime。v2 应复用现有 proof evaluation、ledger builder、artifact validation。

### 3.2 保留 v1 命令为内部 API

以下能力可以保留，但不作为主用户入口：

1. prepare_agent_work
2. intake_agent_result
3. admit_evidence
4. reevaluate_proof

v2 supervisor 可以内部调用或复用其 builder/parser/contract。

### 3.3 升级 observation

v1 的 post-work observation 手动输入，应升级为 v2 的 workspace observation adapter。

### 3.4 升级 repair

v1 的 proof gaps / repair summary 应升级为 agent-facing JSON repair packet。

### 3.5 升级 local preview

v1 local proof preview 是显式输入模式。v2 应在 supervisor 内部从 checkpoint evidence 自动构造 preview/final gate input。

## 4. 兼容性策略

1. 不删除 v1 examples。
2. 不破坏 existing public scripts。
3. 新增 v2 CLI entry 时保持旧命令可测试。
4. v1 文档标记为 legacy bridge。
5. v2 文档标记为 active supervisor。

## 5. 目录建议

建议新增：

```text
src/adapters/cli-supervisor/
src/contracts/v2/
src/runtime/checkpoint/
src/runtime/agent-gate/
src/policy/v2-repair/
test/adapters/cli-supervisor/
test/runtime/checkpoint/
test/contracts/v2/
docs/architecture/v2/
```

或在现有 project-development-feedback 分组下逐步迁移，但要避免目录过度膨胀。

## 6. 迁移阶段

### Stage A：文档与 contract draft

只加文档、schema draft、测试锁。

### Stage B：supervisor skeleton

新增 `np attach` 或 package script wrapper，不接 proof。

### Stage C：checkpoint + observation

加入 workspace revision 和 changed files capture。

### Stage D：verification evidence

加入白名单 command capture。

### Stage E：gate integration

把 evidence pointers 接入 proof runtime。

### Stage F：repair injection

把 proof gaps 转回 agent。

### Stage G：dogfood self-development

使用 v2 开发 NormProof 本身。

## 7. 不迁移的内容

1. 不把 v1 metadata 直接当 proof。
2. 不让 v1 preview output 写 final ledger。
3. 不把 old self-development command 变成 agent runner。
4. 不继续扩大手动 JSON workflow。

## 8. 成功标准

v1 到 v2 迁移成功，当：

1. 用户日常使用入口从多条长命令变为 `np attach <agent-cli>`。
2. v1 prepare/intake/admit/preview 变成内部能力或兼容命令。
3. NormProof 能自动创建 checkpoint。
4. NormProof 能自动观察 workspace。
5. NormProof 能自动生成 repair packet。
6. NormProof 能把 repair packet 反馈给 agent。
7. final proof 仍然由 verdict/ledger 决定。
