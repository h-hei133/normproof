# `np attach <agent-cli>` 设计

## 1. 目标

`np attach <agent-cli>` 是 NormProof v2 的主用户入口。

它的目标不是替代 agent CLI，而是包裹 agent CLI：

```text
用户输入
  ↓
NormProof PTY proxy
  ↓
agent CLI 原生界面
```

用户仍然像平常一样使用 agent CLI。NormProof 在外层增加 checkpoint、observation、gate 和 repair loop。

## 2. 基本使用

```bash
np attach codex
```

或：

```bash
np attach --profile project-development-v2 --workspace . codex
```

交互中：

```text
> 实现 X

agent 工作...

> /np status
> /np checkpoint
> /np gate
> /np send-repair
> /np finalize
```

## 3. PTY proxy 架构

### 3.1 输入路径

```text
stdin
  ↓
NormProof input router
  ↓                      ↓
/np command handler      agent stdin
```

如果输入以 `/np` 开头，则 NormProof 拦截。

否则原样转发给 agent CLI。

### 3.2 输出路径

```text
agent stdout/stderr
  ↓
NormProof output multiplexer
  ↓
terminal
```

NormProof 不应大规模解析 agent 输出作为 proof。agent 输出只可作为：

1. transcript metadata
2. completion claim digest
3. turn boundary signal candidate

不能把 agent output 当 A0 proof。

## 4. `/np` 命名空间

为了避免和 agent CLI 自带 slash command 冲突，NormProof 使用 `/np` 前缀。

MVP 命令：

| 命令 | 作用 |
| --- | --- |
| `/np status` | 查看当前 run、latest checkpoint、gate status。 |
| `/np checkpoint` | 手动创建 checkpoint。 |
| `/np gate` | 对 latest checkpoint 运行 gate。 |
| `/np repair` | 显示 latest repair packet 摘要。 |
| `/np send-repair` | 将 latest repair packet 注入 agent。 |
| `/np evidence` | 显示 evidence pointers 摘要。 |
| `/np verify` | 运行 manifest 中允许的 verification commands。 |
| `/np finalize` | 生成 final checkpoint 并运行最终 proof。 |
| `/np pause` | 暂停 automatic checkpoint/gate。 |
| `/np resume` | 恢复 automatic checkpoint/gate。 |
| `/np approve <id>` | 记录 human approval / A2 decision。 |

## 5. attach 模式

### 5.1 proxy mode

NormProof 作为 PTY proxy 拦截 `/np` 命令。

适合 line-based CLI agent。

### 5.2 control-prefix mode

当 agent CLI 自己占用 slash command 或使用复杂 TUI 时，可以使用控制前缀或快捷键进入 NormProof command mode。

示例：

```text
Ctrl-] 进入 NormProof command mode
np> status
np> checkpoint
np> exit-control
```

### 5.3 companion mode

如果 agent CLI 的 TUI 无法安全拦截，NormProof 只做旁路 watcher 和 status pane。

MVP 可先不做 companion mode，但架构中保留扩展点。

## 6. 自动 checkpoint 策略

`np attach` 可支持三档：

```text
manual: 只响应 /np checkpoint
turn: agent turn 结束后自动 checkpoint
strict: turn 结束后自动 checkpoint + gate + repair packet
```

MVP 默认：

```text
turn
```

用户可配置：

```bash
np attach --checkpoint-mode manual codex
np attach --checkpoint-mode strict codex
```

## 7. repair packet 注入

`/np send-repair` 会将 agent-facing JSON repair packet 写入 agent stdin。

注入格式：

```text
NormProof repair packet follows. Treat it as authoritative task feedback. Do not claim completion until the NormProof gate passes.

```json
{ ...repair packet... }
```
```

注意：外层说明可以是固定模板，不需要 LLM。

## 8. 状态文件

`np attach` 应在 `.normproof/runs/<run-id>/` 下维护：

```text
task.json
session.json
checkpoints/*.json
observations/*.json
verification/*.json
repair/*.json
artifacts/verdict.json
artifacts/ledger.json
```

## 9. 错误处理

### 9.1 agent CLI 启动失败

返回 `attach_failed`，不创建 active run，写 diagnostic log。

### 9.2 PTY 不支持

降级为 companion mode 或退出并提示。

### 9.3 `/np` 命令冲突

提供 control-prefix mode。

### 9.4 agent 持续工作不返回 turn boundary

用户可手动 `/np checkpoint`，或启用 file stable window candidate checkpoint。

## 10. MVP 验收标准

1. 能启动一个简单 echo-like agent fixture。
2. 能转发普通输入和输出。
3. 能拦截 `/np status`。
4. 能创建 checkpoint。
5. 能运行 gate stub。
6. 能注入 repair packet。
7. 不破坏普通 CLI 输入输出。
8. 测试覆盖 proxy、command router、session state、failure mode。
