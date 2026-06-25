<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 04. Pi 与其他 host 的挂载策略

## 1. 先明确：Pi 是 host，不是你的竞争对象

Pi 官方定位是 minimal agent harness，强调 adapt Pi to your workflows，并支持 extensions、skills、prompt templates、themes、packages。它还支持 interactive、print/JSON、RPC、SDK 等模式；Pi 文档列出 programmatic usage，包括 SDK、RPC Mode、JSON Event Stream Mode。

这意味着 Pi 非常适合作为你的 host：

```text
Pi 提供可扩展执行环境。
你的 harness 提供 completion truth layer。
```

不要把目标设成“追上 Pi 的完整 harness”。目标应该是：

```text
Pi-style execution/session/tool harness
+
你的 terminal truth / proof obligation / norm verdict layer
```

## 2. 三种 Pi 接入方式

### Level 1：Pi sidecar wrapper

最稳妥的第一步。

```text
用户继续使用 pi。
你用外部命令读取 session export、diff、test output、artifacts。
NormProof 生成 shadow report。
```

示例命令：

```bash
normproof init --host pi --workspace .
normproof observe --from-pi-session .pi/sessions/current.json
normproof check --task .normproof/runs/task-001
normproof finalize --mode shadow
```

优点：

```text
不需要修改 Pi。
不依赖未稳定 extension API。
能立即验证你的 proof / token / norm pack 设计。
```

缺点：

```text
不能实时阻断写入。
只能事后发现 false success。
```

### Level 2：Pi extension adapter

中期目标。

```text
在 Pi extension 中监听 write/edit/bash/result 事件。
write 前调用 pre_write_review。
bash/test 后调用 post_tool_observe。
final answer 前调用 pre_result_guard。
```

适合实现：

```text
reviewed apply
changed-artifact accounting
post-apply verification
not-proven discipline
```

优点：可以开始影响 runtime 行为。

### Level 3：Pi package / native integration

成熟期目标。

```text
normproof-core 作为 npm package 发布。
software/data/paper norm packs 作为 Pi packages 安装。
Pi skills 提供 procedural guidance。
NormProof extension 提供 evidence/verdict enforcement。
```

推荐包结构：

```text
@your-scope/pi-normproof-core
@your-scope/pi-normproof-software
@your-scope/pi-normproof-data-analysis
@your-scope/pi-normproof-paper-writing
```

## 3. 不要早期 fork Pi

fork 的风险：

```text
你会被 Pi 的快速演进拖着走。
维护成本高。
你的创新点会和 host 代码耦合。
论文贡献会变成“改了 Pi”。
```

更好的策略：

```text
先 sidecar；
再 extension；
最后 package；
必要时才 fork 特定实验分支。
```

## 4. 对 Codex / Claude Code / Cursor 的策略

这些产品未必给你完整 runtime hook，所以第一版做：

```text
diff + artifact + test output + final answer 的 post-hoc reviewer。
```

命令形态：

```bash
normproof review   --task task.yaml   --diff patch.diff   --artifacts ./out   --test-output test.log   --host claude-code
```

如果 host 支持 hook，再升级为 advisory/blocking。不要一开始要求所有 host 都提供完整事件流。

## 5. OpenAI Agents SDK adapter

OpenAI Agents SDK 适合作为更“可控”的 host。官方文档明确把 SDK 用于应用拥有 orchestration、tool execution、approvals、state 的场景；Python SDK 也列出 sandbox agents、guardrails、sessions、human in the loop、tracing。

adapter 思路：

```text
Agent run start → task.created
Tool invocation → tool.call.requested/completed
Sandbox state → session.resumed / artifact.created
Guardrail interruption → human_required obligation evidence
Tracing span → trace event ref
Final result → host.claimed.complete
```

你的 harness 不需要替代 OpenAI Agents SDK 的 tracing；只需要把 trace 转成 evidence/provenance refs。

## 6. MCP adapter

MCP 是工具连接协议。不要让所有 MCP tool definitions 直接进入 prompt。参考 Anthropic 的 code execution with MCP 思路：

```text
把 MCP tools 暴露为 filesystem/code API。
agent 按需读取工具定义。
大数据在执行环境中过滤、聚合，只把摘要和 evidence_ref 给模型。
```

NormProof 的角色：

```text
MCP tool output → deterministic evidence candidate
MCP call provenance → evidence provenance
MCP result hash → replay / audit ref
```

## 7. A2A adapter

A2A 是 agent-to-agent 互操作协议。你的 harness 可以把远程 agent 的输出视为：

```text
untrusted or advisory evidence by default
```

除非远程 agent 返回：

```text
verifier result
signed artifact
human-approved evidence
replayable trace
```

否则 A2A agent 的“我完成了”不能关闭 blocking obligation。

## 8. Agent Skills adapter

Skills 可以承载 procedural knowledge，但不应该直接拥有 terminal verdict。

推荐分工：

```text
Skill: 如何处理 PDF / Excel / API / research report。
Norm Pack: 处理结果必须满足哪些 obligations。
Verifier: 如何检查 obligations。
Truth Kernel: 是否允许 complete。
```

例如一个 data-analysis skill 可以教 agent 如何写 notebook、生成 claim map；data-analysis norm pack 则要求：

```text
input_data_declared
missing_value_policy_declared
claims_trace_to_data
analysis_steps_reproducible
```

## 9. Host capability matrix

| Host | 初期接入方式 | 可阻断写入 | 可收集 trace | 推荐模式 |
|---|---:|---:|---:|---|
| 你的自研 runtime | native | 是 | 是 | blocking |
| Pi | sidecar → extension | 中期可做 | 是 | shadow/advisory |
| OpenAI Agents SDK | native adapter | 是 | 是 | advisory/blocking |
| Claude Code | post-hoc / env wrapper | 不稳定 | 部分 | shadow |
| Codex | post-hoc / CLI wrapper | 视 API | 部分 | shadow |
| Cursor | diff/artifact reviewer | 不稳定 | 部分 | shadow |

## 10. Host adapter 的验收标准

一个 host adapter 合格，不是因为它“能跑”，而是因为它能回答：

```text
1. 任务开始时，NormProof 是否拿到了 Task IR？
2. 写入前后，NormProof 是否拿到了 patch/diff/files？
3. 工具执行后，NormProof 是否拿到了 exit code/output ref？
4. artifact 生成后，NormProof 是否拿到了 artifact refs？
5. final result 前，NormProof 是否有机会输出 not-proven？
6. session compact/resume 后，open obligations 是否仍然存在？
```

少于这些，就只能算 shadow adapter。

## Source notes

- Pi official site: https://pi.dev/
- Pi docs: https://pi.dev/docs/latest
- Pi AgentHarness docs: https://github.com/earendil-works/pi/blob/main/packages/agent/docs/agent-harness.md
- OpenAI Agents SDK: https://developers.openai.com/api/docs/guides/agents
- OpenAI Agents SDK Python docs: https://openai.github.io/openai-agents-python/
- Anthropic code execution with MCP: https://www.anthropic.com/engineering/code-execution-with-mcp
- A2A official docs: https://a2a-protocol.org/latest/
- Agent Skills specification: https://github.com/agentskills/agentskills
