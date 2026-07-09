# Observation、Verification 与 Evidence 设计

## 1. 目标

v2 需要自动把 agent 工作后的 workspace 状态转换为可审计 evidence pointers。

但 observation 和 verification 必须受控：

```text
不无限扫描。
不无限读取。
不执行任意命令。
不把 metadata 当 proof。
```

## 2. Workspace Observation

MVP 支持 git workspace。

采集：

1. current branch
2. HEAD sha
3. dirty state
4. changed files
5. file status
6. diff summary
7. diff hash
8. allowed path violations
9. forbidden path touches

不采集：

1. full file bodies by default
2. secrets
3. unbounded diff content
4. ignored large artifacts

## 3. Diff Evidence

diff evidence 应以 pointer 形式存在。

```json
{
  "evidenceId": "diff_after_ckpt_4",
  "kind": "git_diff_pointer",
  "path": ".normproof/runs/run_123/evidence/diff-after-ckpt-4.patch",
  "byteSize": 2048,
  "hash": "sha256:...",
  "authority": "A0"
}
```

Diff content 可以写入 evidence file，但 compact packets 不应嵌入完整 diff。

## 4. Changed-files Evidence

```json
{
  "evidenceId": "changed_files_ckpt_4",
  "kind": "changed_files_summary",
  "path": ".normproof/runs/run_123/evidence/changed-files-ckpt-4.json",
  "authority": "A0"
}
```

## 5. Verification Capture

verification command 必须来自 task manifest 白名单。

```json
{
  "verification": {
    "commands": [
      ["npm", "run", "typecheck"],
      ["npm", "test"]
    ]
  }
}
```

NormProof 不能执行用户临时输入的任意命令作为 proof capture。

## 6. Verification evidence

每次 verification run 产生：

1. command text evidence
2. exit code evidence
3. bounded stdout pointer
4. bounded stderr pointer
5. run metadata

示例：

```json
{
  "evidenceId": "typecheck_exit_code_ckpt_4",
  "kind": "verification_exit_code",
  "valuePointer": ".normproof/runs/run_123/evidence/typecheck-exit-code.txt",
  "authority": "A0"
}
```

## 7. Bounded output

输出必须：

1. 有最大字节限制。
2. 超限时截断并记录 truncated marker。
3. compact packet 中只包含 pointer 和摘要。
4. 不进入 `sidecar-result.json` 或 context bundle raw body。

## 8. Authority mapping

v2 初期采用：

| 证据 | Authority |
| --- | --- |
| git state | A0 |
| changed files | A0 |
| diff file | A0 |
| command text | A0 |
| exit code | A0 |
| bounded output pointer | A0 |
| task manifest | A1 |
| explicit human approval | A2 |
| model summary | A3 |
| agent final claim | A4 |

## 9. Evidence admission

Observation metadata 不是 proof evidence。

只有当 observation 被转换为 evidence pointer，并经过 proof runtime 规则读取和绑定后，才可能对 proof 产生作用。

## 10. 安全边界

1. 不读取 `.env`、credential、secret 文件。
2. 不读取超出 workspace base 的路径。
3. symlink 必须 realpath 校验。
4. command runner 必须白名单。
5. diff capture 必须有大小限制。
6. evidence files 必须记录 hash。
7. raw content 不应进入 compact repair packet。

## 11. 测试要求

1. changed files capture test
2. allowed path violation test
3. forbidden path touch test
4. diff hash stability test
5. verification command whitelist test
6. exit code capture test
7. output truncation test
8. symlink escape test
9. secret path denial test
10. evidence pointer schema test
