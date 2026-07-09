# 风险、非目标与架构决策记录

## 1. 关键风险

### 1.1 PTY 兼容性风险

不同 CLI agent 的终端行为不同。有些是 line-based，有些是复杂 TUI。

缓解：

1. 先支持 line-based CLI。
2. 使用 `/np` 命名空间。
3. 保留 control-prefix mode。
4. 保留 companion mode 作为降级。

### 1.2 agent 不遵守 repair packet

agent 可能忽略 JSON repair packet 或继续 claim complete。

缓解：

1. NormProof 不接受 agent claim 作为 proof。
2. final proof 必须通过 gate。
3. repair packet 注入时加入 completion rule。
4. Gate 只看 evidence，不看 agent 自信程度。

### 1.3 stale repair packet

agent 在 repair packet 生成后继续修改 workspace。

缓解：

1. repair packet 绑定 checkpointId。
2. repair packet 绑定 workspaceRevision。
3. 注入前检查 stale。
4. stale 时重新 checkpoint 和 gate。

### 1.4 命令执行风险

verification capture 可能变成任意 shell runner。

缓解：

1. 只执行 manifest 白名单命令。
2. 默认 no shell expansion。
3. 记录 command text 和 exit code。
4. 有 timeout。
5. 有 output bound。

### 1.5 文件读取风险

workspace observation 可能读取 secrets 或大文件。

缓解：

1. 默认不读 full file body。
2. 只写 pointer。
3. deny secret path patterns。
4. symlink realpath check。
5. max bytes policy。

### 1.6 产品范围膨胀

插件、MCP、桌面、CI、PR bot 都很诱人。

缓解：

1. v2 MVP 只做 CLI-first。
2. 其他集成复用 JSON protocol。
3. 不把可选集成放进核心 release gate。

## 2. 非目标

v2 MVP 不做：

1. 桌面 agent 深度集成。
2. MCP server 主入口。
3. 编辑器插件。
4. PR bot。
5. 全领域 norm coverage。
6. 自动修改 norm packs。
7. 任意命令执行。
8. 无限文件扫描。
9. LLM proof decision。
10. 自动 human approval。

## 3. 架构决策记录

### ADR-001：主入口选择 `np attach <agent-cli>`

原因：

1. 保留 CLI agent 原生手感。
2. 建立控制通道。
3. 可以创建 checkpoint。
4. 可以做 repair injection。

不选择 `np dev "prompt"` 作为主入口，因为它像批处理，不符合用户习惯。

### ADR-002：使用 `/np` 命名空间

原因：

1. 避免和 agent CLI 自带 slash command 冲突。
2. 语义清晰。
3. 方便扩展。

### ADR-003：agent-facing JSON-first

原因：

1. agent 更容易稳定消费 JSON。
2. 不需要额外 LLM 包装。
3. 结构化 repair 更可测试。
4. 人类 UI 可以显示摘要。

### ADR-004：checkpoint 替代实时判断

原因：

1. 实时状态不稳定。
2. checkpoint 可绑定 workspace revision。
3. stale detection 更可靠。
4. proof accounting 更清晰。

### ADR-005：v2 初期只做 CLI agent

原因：

1. CLI 有可控 stdin/stdout/process/workspace。
2. 桌面 agent hook 不稳定。
3. 先验证产品核心价值。

### ADR-006：先聚焦软件、数据库、项目开发

原因：

1. 与 NormProof 自我开发目标一致。
2. 证据边界明确。
3. verification 和 diff 都可确定性捕获。
4. 有利于 dogfood。

### ADR-007：truth surfaces 不变

原因：

1. 保护 NormProof 核心价值。
2. 防止 metadata 膨胀为 proof。
3. 保持可审计边界。

最终 truth surfaces 仍然是：

```text
verdict.json
ledger.json
```

## 4. Release 前必须回答的问题

1. `np attach` 是否真的比 v1 长命令流程更顺手？
2. `/np` 命令是否会破坏 agent 原生 CLI？
3. checkpoint 是否能稳定定位 proof 边界？
4. repair packet 是否能被 agent 有效消费？
5. stale detection 是否可靠？
6. verification capture 是否安全？
7. self-development dogfood 是否真实跑通？
8. 用户是否不再需要手动搬运主要 JSON？
9. final proof 是否仍然只看 verdict/ledger？
10. 项目是否避免了范围膨胀？
