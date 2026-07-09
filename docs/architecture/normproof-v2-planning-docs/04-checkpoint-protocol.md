# Checkpoint Protocol 设计

## 1. 定义

Checkpoint 是 NormProof v2 的最小证明事务边界。

它不是实时监听每一个文件变化，而是在明确边界冻结 workspace 状态，用于 observation、verification、gate 和 repair。

## 2. 为什么不用实时判断

agent 工作时文件状态会持续变化。实时判断容易出现：

```text
NormProof 判断状态 A
agent 已经改到状态 B
repair packet 对状态 A 有效，但对状态 B 过时
```

因此 v2 使用：

```text
checkpoint freeze + workspaceRevision binding + stale detection
```

## 3. Checkpoint 类型

### 3.1 before checkpoint

agent 一轮工作开始前创建。

记录：

- runId
- checkpointId
- task manifest hash
- workspaceRevision
- dirty state
- allowed mutation paths
- required evidence
- verification requirements

### 3.2 turn-end checkpoint

agent 完成一轮工作后创建。

触发：

- agent process exit
- agent turn completed event
- terminal prompt returned
- user `/np checkpoint`

记录：

- changed files
- diff pointer
- workspaceRevision
- completion claim digest
- transcript pointer
- candidate evidence pointers

### 3.3 verification checkpoint

verification command 完成后创建。

记录：

- command id
- command text
- exit code
- stdout/stderr bounded output pointer
- duration
- environment metadata
- produced evidence ids

### 3.4 repair checkpoint

agent 按 repair packet 完成修复后创建。

记录：

- repair packet id
- repairForCheckpoint
- changed files after repair
- new evidence pointers
- unresolved repair items

### 3.5 final checkpoint

用户或 agent 准备 finalize 时创建。

记录：

- final completion claim
- all evidence pointer ids
- final proof run id
- verdict path
- ledger path

## 4. Checkpoint schema 草案

```json
{
  "contract": "NormProofCheckpoint",
  "version": "2.0-draft",
  "runId": "run_123",
  "checkpointId": "ckpt_4",
  "parentCheckpointId": "ckpt_3",
  "checkpointKind": "turn_end",
  "workspaceRevision": {
    "kind": "git_tree_hash",
    "value": "abc123"
  },
  "createdAt": "2026-07-09T00:00:00.000Z",
  "taskManifestHash": "...",
  "changedFilesSummary": {
    "added": [],
    "modified": ["docs/example.md"],
    "deleted": []
  },
  "evidencePointerIds": ["diff_pointer", "changed_files_pointer"],
  "stalePolicy": {
    "staleIfWorkspaceRevisionChanges": true
  }
}
```

## 5. Workspace revision

每个 checkpoint 必须绑定 workspace revision。

优先级：

1. git tree hash
2. git commit sha + dirty diff hash
3. filesystem snapshot hash for non-git workspace

MVP 可先支持：

```text
git commit sha + dirty diff hash
```

## 6. Stale detection

repair packet 必须包含：

```json
{
  "repairForCheckpoint": "ckpt_4",
  "workspaceRevision": "abc123"
}
```

消费 repair 前检查当前 workspace revision。

如果不同：

```text
status: stale
nextAction: reobserve_and_regate
```

## 7. Checkpoint 触发规则

### 自动触发

1. agent turn completed
2. verification command completed
3. repair packet consumed and agent returns

### 手动触发

1. `/np checkpoint`
2. `/np gate`
3. `/np finalize`

### 辅助触发

1. file stable window
2. explicit task phase marker

辅助触发只能产生 candidate checkpoint，不应直接 final proof。

## 8. Checkpoint 与 proof truth

Checkpoint 不是 proof truth。

Checkpoint 是 proof input / proof accounting 的边界记录。

最终 truth 仍然是：

```text
verdict.json
ledger.json
```

## 9. 有效 checkpoint 标准

一个有效 checkpoint 必须有：

1. runId
2. checkpointId
3. checkpointKind
4. workspaceRevision
5. createdAt
6. parentCheckpointId 或 root marker
7. changed files summary
8. evidence pointer ids
9. stale policy
10. no raw unbounded content

## 10. 测试要求

1. schema validation test
2. parent chain test
3. workspace revision stability test
4. stale detection test
5. raw content rejection test
6. checkpoint replay test
7. git dirty state test
8. non-git fallback test, optional post-MVP
