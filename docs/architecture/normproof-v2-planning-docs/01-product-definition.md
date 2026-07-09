# NormProof v2 产品定义

## 1. 核心问题

NormProof 最终到底是什么？

它不应该被简单定义为：

- 插件
- MCP
- tool
- CLI
- 包裹 agent CLI 的脚本

这些都是可能的接入方式，但不是产品本体。

## 2. 产品本体

NormProof v2 的产品本体应分为四层：

```text
Proof Kernel
  ↓
Machine JSON Protocol
  ↓
CLI Agent Supervisor
  ↓
Optional Integrations
```

## 3. 第一层：Proof Kernel

Proof Kernel 是 NormProof 的核心内核，负责：

1. compiled obligations
2. evidence binding
3. proof gaps
4. verdict aggregation
5. ledger construction
6. artifact validation
7. final proof truth

Proof Kernel 不负责：

1. 执行 agent
2. 执行任意命令
3. 扫描任意文件
4. 决定 UI 交互
5. 生成自然语言营销式解释

Proof Kernel 的核心原则保持不变：

```text
Host claim is not proof.
verdict.json + ledger.json are proof truth surfaces.
```

## 4. 第二层：Machine JSON Protocol

Machine JSON Protocol 是 v2 的可复用接口层。它定义：

1. task packet
2. agent turn packet
3. checkpoint packet
4. observation packet
5. verification packet
6. gate result
7. repair packet
8. stale packet
9. final proof summary

这个协议服务于：

- CLI supervisor
- future MCP server
- future GitHub integration
- future desktop companion
- tests and fixtures

## 5. 第三层：CLI Agent Supervisor

这是 v2 MVP 的主产品形态。

用户使用：

```bash
np attach <agent-cli>
```

NormProof 启动 agent CLI，并作为 PTY proxy 包裹它。

CLI Agent Supervisor 负责：

1. 启动 agent CLI。
2. 保留 agent 原生交互体验。
3. 拦截 `/np` 控制命令。
4. 观察 workspace。
5. 创建 checkpoint。
6. 运行白名单验证。
7. 调用 proof kernel。
8. 生成 repair packet。
9. 把 repair packet 注入 agent。
10. 最终产出 proof artifacts。

## 6. 第四层：Optional Integrations

Optional Integrations 是未来接入方式，不是 v2 MVP 的核心。

包括：

1. MCP server
2. GitHub Action
3. PR check bot
4. desktop companion
5. editor plugin
6. HTTP daemon
7. local background watcher

这些可以复用 Machine JSON Protocol，但不应反向污染 Proof Kernel。

## 7. 产品定位语句

英文：

```text
NormProof is a CLI-first proof sidecar and agent supervisor for norm-governed development workflows.
```

中文：

```text
NormProof 是一个面向 agent 开发流程的 CLI-first 证明边车与编排层。
它包裹终端 agent，在每轮开发后创建 checkpoint，自动观察证据，运行 proof gate，并把结构化 repair packet 反馈给 agent。
```

## 8. 与插件 / MCP / tool 的关系

### 8.1 不是先做插件

插件依赖具体平台，早期会分散精力。v2 应先保证 CLI 场景跑通。

### 8.2 不是先做 MCP

MCP 是未来很好的接入方式，但如果先做 MCP，会让 NormProof 变成 agent 可选调用的 advisory tool，而不是强 gate。

### 8.3 不是普通 tool

如果 NormProof 只是 agent 可以调用的工具，agent 可以选择不调用。v2 的目标是建立控制通道，而不是只提供咨询函数。

### 8.4 是 CLI supervisor

CLI supervisor 能主动控制 checkpoint、observation、verification、gate 和 repair injection，是 v2 最低可行的强控制路径。

## 9. 用户体验原则

1. 人类不应该主要读 JSON。
2. agent 可以直接消费 JSON。
3. 用户不应该学习大量内部命令。
4. 用户应继续像使用普通 CLI agent 一样输入 prompt。
5. NormProof 应在后台把每轮 agent work 转换成可审计 checkpoint。
6. `/np` 控制命令只用于查询、触发和确认。

## 10. 产品边界

NormProof v2 不是：

1. 自主 agent。
2. 代码生成器。
3. 通用任务执行器。
4. 任意 shell runner。
5. 替代 CI 的系统。
6. 替代人工审批的系统。

NormProof v2 是：

1. proof sidecar。
2. agent supervisor。
3. checkpoint gate。
4. evidence accountant。
5. repair loop driver。
