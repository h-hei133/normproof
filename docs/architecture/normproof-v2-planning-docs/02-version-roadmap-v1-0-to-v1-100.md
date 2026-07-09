# v2 开发版本节奏：v1.0 到 v1.100

## 1. 命名说明

本规划中的“v2”指产品方向：NormProof 从 v1.0-internal proof workflow bridge 演进为 CLI-first agent supervisor。

内部工程里程碑采用 `v1.0` 到 `v1.100` 的节奏推进。

规则：

```text
v1.N = 一个中版本，负责一个明确能力或能力组。
v1.N.x = 小版本，只修补或完善 v1.N 的不足和缺陷，不扩大范围。
```

示例：

```text
v1.20 = checkpoint protocol 的中版本。
v1.20.1 = 修复 checkpoint id 稳定性问题。
v1.20.2 = 补充 checkpoint stale detection 测试。
v1.20.3 = 文档修正，不新增 observation 能力。
```

## 2. 版本节奏原则

1. 每个中版本只能推进一个主要方向。
2. 小版本不能偷渡新中版本目标。
3. 任何版本都不能把 metadata 当 proof evidence。
4. 任何版本都不能绕过 `verdict.json` 与 `ledger.json`。
5. 任何命令执行都必须受 manifest policy 控制。
6. 任何 observation 都必须有限制、可审计、可重放。
7. 每个中版本必须有测试锁和文档锁。

## 3. 总体阶段

| 范围 | 阶段 | 目标 |
| --- | --- | --- |
| v1.0-v1.4 | 规划与文档锁 | 锁定产品定义、版本节奏、非目标。 |
| v1.5-v1.9 | v1 基线整理 | 识别 v1 可复用能力和需要下沉的内部 API。 |
| v1.10-v1.19 | CLI supervisor 基础 | `np attach`、PTY proxy、`/np` 命令。 |
| v1.20-v1.29 | checkpoint protocol | checkpoint 类型、revision binding、stale detection。 |
| v1.30-v1.39 | observation layer | workspace/git/diff/allowed path observation。 |
| v1.40-v1.49 | verification capture | 白名单 command runner 与 evidence capture。 |
| v1.50-v1.59 | gate + repair loop | proof gaps 到 JSON repair packet。 |
| v1.60-v1.69 | agent injection | repair packet 注入 agent CLI。 |
| v1.70-v1.79 | domain profiles | software/project/database development profiles。 |
| v1.80-v1.89 | self-development dogfood | 真实自我开发多轮闭环。 |
| v1.90-v1.99 | release hardening | 安全、稳定、兼容、UX 打磨。 |
| v1.100 | release closure | v2 内部发布闭环。 |

## 4. v1.0 到 v1.100 中版本规划表

| 中版本 | 阶段 | 中版本目标 | 小版本规则 |
| --- | --- | --- | --- |
| v1.0 | 规划与文档锁 | 锁定 v2 产品定义、CLI-first 方向、版本节奏、非目标。 | v1.0.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.1 | 规划与文档锁 | 锁定 v2 产品定义、CLI-first 方向、版本节奏、非目标。 | v1.1.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.2 | 规划与文档锁 | 锁定 v2 产品定义、CLI-first 方向、版本节奏、非目标。 | v1.2.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.3 | 规划与文档锁 | 锁定 v2 产品定义、CLI-first 方向、版本节奏、非目标。 | v1.3.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.4 | 规划与文档锁 | 锁定 v2 产品定义、CLI-first 方向、版本节奏、非目标。 | v1.4.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.5 | v1 基线整理 | 清理 v1 self-development bridge 与 v2 可复用接口边界。 | v1.5.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.6 | v1 基线整理 | 清理 v1 self-development bridge 与 v2 可复用接口边界。 | v1.6.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.7 | v1 基线整理 | 清理 v1 self-development bridge 与 v2 可复用接口边界。 | v1.7.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.8 | v1 基线整理 | 清理 v1 self-development bridge 与 v2 可复用接口边界。 | v1.8.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.9 | v1 基线整理 | 清理 v1 self-development bridge 与 v2 可复用接口边界。 | v1.9.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.10 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.10.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.11 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.11.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.12 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.12.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.13 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.13.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.14 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.14.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.15 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.15.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.16 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.16.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.17 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.17.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.18 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.18.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.19 | CLI supervisor 基础 | 实现 np attach、PTY proxy、/np 命令、session 状态。 | v1.19.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.20 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.20.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.21 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.21.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.22 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.22.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.23 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.23.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.24 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.24.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.25 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.25.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.26 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.26.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.27 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.27.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.28 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.28.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.29 | checkpoint protocol | 实现 before/turn-end/verification/repair/final checkpoint 与 stale detection。 | v1.29.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.30 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.30.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.31 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.31.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.32 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.32.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.33 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.33.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.34 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.34.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.35 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.35.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.36 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.36.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.37 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.37.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.38 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.38.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.39 | observation layer | 实现 workspace/git/diff/allowed-path observation。 | v1.39.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.40 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.40.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.41 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.41.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.42 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.42.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.43 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.43.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.44 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.44.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.45 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.45.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.46 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.46.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.47 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.47.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.48 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.48.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.49 | verification capture | 实现白名单 command runner、exit code、bounded output pointer。 | v1.49.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.50 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.50.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.51 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.51.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.52 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.52.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.53 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.53.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.54 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.54.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.55 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.55.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.56 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.56.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.57 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.57.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.58 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.58.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.59 | gate + repair loop | 将 proof gaps 转换为 agent-facing JSON repair packet。 | v1.59.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.60 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.60.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.61 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.61.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.62 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.62.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.63 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.63.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.64 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.64.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.65 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.65.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.66 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.66.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.67 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.67.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.68 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.68.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.69 | agent injection | 把 repair packet 注入 agent CLI，支持手动和自动发送。 | v1.69.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.70 | domain profiles | 完善 software/project/database development profiles。 | v1.70.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.71 | domain profiles | 完善 software/project/database development profiles。 | v1.71.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.72 | domain profiles | 完善 software/project/database development profiles。 | v1.72.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.73 | domain profiles | 完善 software/project/database development profiles。 | v1.73.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.74 | domain profiles | 完善 software/project/database development profiles。 | v1.74.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.75 | domain profiles | 完善 software/project/database development profiles。 | v1.75.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.76 | domain profiles | 完善 software/project/database development profiles。 | v1.76.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.77 | domain profiles | 完善 software/project/database development profiles。 | v1.77.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.78 | domain profiles | 完善 software/project/database development profiles。 | v1.78.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.79 | domain profiles | 完善 software/project/database development profiles。 | v1.79.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.80 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.80.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.81 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.81.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.82 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.82.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.83 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.83.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.84 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.84.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.85 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.85.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.86 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.86.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.87 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.87.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.88 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.88.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.89 | self-development dogfood | 用 NormProof 自我开发跑通真实多轮 checkpoint repair loop。 | v1.89.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.90 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.90.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.91 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.91.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.92 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.92.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.93 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.93.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.94 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.94.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.95 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.95.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.96 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.96.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.97 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.97.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.98 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.98.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.99 | release hardening | 兼容性、安全、文档、测试、性能和 UX 打磨。 | v1.99.x 用于修复该中版本的问题，不改变中版本目标。 |
| v1.100 | v2 release closure | 完成 v2 内部发布闭环和 release marker。 | v1.100.x 用于修复该中版本的问题，不改变中版本目标。 |

## 5. 小版本规则细化

每个 `v1.N.x` 可以做：

1. 修复 bug。
2. 补测试。
3. 修文档。
4. 收紧 schema。
5. 增加错误信息。
6. 优化日志。
7. 修兼容性问题。

每个 `v1.N.x` 不可以做：

1. 新增下一个中版本的功能。
2. 扩大文件读取权限。
3. 扩大命令执行权限。
4. 写 proof artifacts。
5. patch ledger。
6. 让 metadata close obligations。
7. 添加未批准的依赖。

## 6. Release closure 标准

到 `v1.100` 时，必须具备：

1. `np attach <agent-cli>` 能真实使用。
2. `/np` 命令可用。
3. checkpoint protocol 稳定。
4. workspace observation 可用。
5. verification capture 可用。
6. JSON repair packet 可被 agent 消费。
7. stale detection 可用。
8. final proof 输出 `verdict.json` 和 `ledger.json`。
9. 自我开发 dogfood run 至少完成一次。
10. v2 release marker、runbook、architecture docs、tests 全部齐全。
