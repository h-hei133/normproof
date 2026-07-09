# NormProof v2 总体规划

## 1. 背景

当前 NormProof v1.0-internal 已经完成了一个单维护者内部可用的 self-development proof workflow bridge。它能够准备 agent work packet、接收 structured agent result、进行 admission、controlled proof preview，并保持 `verdict.json` 与 `ledger.json` 作为 proof truth surfaces。

但是 v1 的实际使用方式仍然依赖人工编排：用户需要在 NormProof 与外部 agent 产品之间转交 prompt、JSON、observation metadata、preview result 和 repair 信息。这会让 NormProof 的证明价值被操作成本抵消。

v2 的核心任务是把 NormProof 从“人工 proof workflow bridge”提升为“CLI-first active agent supervisor”。

## 2. v2 产品定义

NormProof v2 应定义为：

```text
一个 CLI-first proof sidecar and agent supervisor。
```

它不是单纯的工具函数、MCP server、桌面插件或长命令集合。它的核心职责是：

1. 包裹 CLI agent。
2. 保留 agent 原生交互体验。
3. 在 agent 每轮工作后创建 checkpoint。
4. 自动观察 workspace 状态。
5. 自动捕获 verification evidence。
6. 运行 proof gate。
7. 输出 agent-facing JSON repair packet。
8. 将 repair packet 注入 agent 下一轮工作。
9. 最终产出 `verdict.json` 与 `ledger.json`。

## 3. v2 要解决的问题

v2 必须解决 v1 的五个关键问题：

### 3.1 操作别扭

v1 暴露大量内部 JSON 和命令。v2 应把这些隐藏在 supervisor 内部。用户应主要使用：

```bash
np attach <agent-cli>
```

进入后继续像使用普通 CLI agent 一样输入 prompt。

### 3.2 人工搬运数据

v2 不应要求用户手动复制 agent output 到 NormProof，再复制 NormProof output 到 agent。主要数据流应自动发生在 supervisor、workspace observer、verification capture、agent stdin/stdout proxy 之间。

### 3.3 NormProof 无法介入 agent 运行

v2 通过 `np attach` 建立控制通道。NormProof 不需要实时读取每一个字符或文件变化，而是在 agent turn boundary、manual `/np checkpoint`、verification completion 等明确边界创建 checkpoint。

### 3.4 repair 信息容易过时

v2 的 repair packet 必须绑定 checkpoint 与 workspace revision。如果 agent 在 repair packet 生成后继续修改 workspace，repair packet 必须被标记为 stale，并重新 gate。

### 3.5 和“最后 review”区别不明显

v2 的区别在于：它不是最后看一眼结果，而是在开发过程内建立 checkpoint gate 和 repair loop。每一轮 agent 工作都可以被 proof obligations 检查和驱动。

## 4. v2 的目标用户体验

理想交互：

```text
$ np attach codex

NormProof attached to codex
Workspace: .
Profile: project-development-v2

> 给 NormProof 增加 v2 checkpoint gate 设计文档

[agent works in its native CLI]

NormProof checkpoint ckpt_1 created
Status: repair_required
Missing evidence:
- typecheck_exit_code
- doc_lock_test_result

NormProof prepared repair packet.
Use /np send-repair to inject it.

> /np send-repair

[repair JSON packet injected into agent]

[agent works]

NormProof checkpoint ckpt_2 created
Status: continue_allowed

> /np finalize

NormProof final proof complete
Truth surfaces:
- verdict.json
- ledger.json
```

## 5. v2 的核心能力

### 5.1 CLI supervisor

通过 PTY proxy 启动 agent CLI，并在不破坏 agent 原生界面的前提下处理 `/np` 控制命令。

### 5.2 checkpoint protocol

规范 agent 工作的证明事务边界。checkpoint 是 NormProof 评价 workspace 状态的唯一稳定边界。

### 5.3 workspace observation

观察 changed files、diff metadata、workspace revision、dirty state、allowed mutation path violations。

### 5.4 verification capture

只运行 task manifest 中允许的白名单命令，捕获 command text、exit code、bounded output pointer、duration、environment metadata。

### 5.5 JSON repair packet

NormProof 输出 agent-facing JSON，而不是先用 LLM 包装成自然语言。agent 直接消费结构化 repair 信息。

### 5.6 gate and repair loop

每轮 checkpoint 后运行 gate。若缺证据，产生 repair packet；若满足要求，允许 continue；若违反边界，blocked；若运行异常，failed。

### 5.7 final proof truth

最终仍然只由 `verdict.json` 和 `ledger.json` 表示 proof truth。checkpoint、repair packet、context summary、preview result 都不是 proof truth。

## 6. v2 非目标

v2 MVP 不做：

1. 桌面 agent 深度集成。
2. MCP server 作为主产品入口。
3. 编辑器插件作为主入口。
4. 任意命令执行。
5. 任意文件扫描或无限 raw content 读取。
6. LLM 决定 proof truth。
7. 自动修改 norm pack。
8. 自动 patch ledger。
9. 把 metadata 当 proof evidence。
10. 泛领域一次性覆盖。

## 7. v2 领域范围

v2 初期聚焦：

1. 软件开发。
2. 数据库开发。
3. 项目开发。

只有 NormProof 能够通过这些领域实现可靠自我开发后，才扩展到其他领域。

## 8. v2 完成标准

v2 可以认为完成，当它满足：

1. `np attach <agent-cli>` 可用。
2. 用户能在 agent 原生 CLI session 中正常输入 prompt。
3. NormProof 能拦截 `/np` 命名空间命令。
4. NormProof 能创建 before、turn-end、verification、repair、final checkpoint。
5. NormProof 能自动观察 changed files 和 diff metadata。
6. NormProof 能运行白名单 verification commands。
7. NormProof 能生成 evidence pointers。
8. NormProof 能运行 proof gate。
9. NormProof 能输出 JSON repair packet。
10. NormProof 能将 repair packet 注入 agent。
11. NormProof 能检测 stale repair packet。
12. NormProof 能完成至少一个真实自我开发 dogfood run。
13. 最终 proof truth 仍然是 `verdict.json` 与 `ledger.json`。
14. 用户无需手动转交主要 JSON。
15. 关键行为有 contract tests、runtime tests、adapter tests、dogfood tests 和 doc locks。
