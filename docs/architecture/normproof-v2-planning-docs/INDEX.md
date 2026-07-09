# NormProof v2 规划文档索引

本文档包用于规划 NormProof 从当前 v1.0-internal 自我开发 proof workflow bridge，演进为 v2 方向的 CLI-first agent 编排层、checkpoint gate 与 proof sidecar。

## 阅读顺序

1. `00-v2-master-plan.md`  
   总览文档。说明 v2 的产品方向、完成标准、核心能力、非目标、最终用户体验。

2. `01-product-definition.md`  
   明确 NormProof 最终到底是什么：不是单纯插件、MCP、tool 或长命令集合，而是 proof kernel + CLI agent supervisor + JSON protocol + 可选集成。

3. `02-version-roadmap-v1-0-to-v1-100.md`  
   版本节奏文档。解释 v2 方向如何使用 `v1.0` 到 `v1.100` 的中版本推进；`v1.x.y` 小版本用于修补和完善对应中版本。

4. `03-cli-supervisor-attach-design.md`  
   详细设计 `np attach <agent-cli>`：PTY proxy、原生 CLI 保留、`/np` 命名空间、控制命令、输入/输出转发、失效模式。

5. `04-checkpoint-protocol.md`  
   详细定义 checkpoint：before、turn-end、verification、repair、final；如何绑定 workspace revision；如何处理 stale repair packet。

6. `05-agent-json-protocol.md`  
   定义 agent-facing JSON 协议，包括 task packet、checkpoint packet、gate result、repair packet、completion claim、final proof summary。

7. `06-observation-verification-evidence.md`  
   定义 workspace observation、git/diff capture、白名单 verification command capture、bounded output、evidence pointer、authority boundary。

8. `07-gate-repair-loop.md`  
   定义 NormProof 如何从 proof gaps 生成 repair packet，如何注入给 agent，如何多轮修复，如何避免 metadata 被误当成 proof。

9. `08-domain-profiles.md`  
   定义 v2 初期只聚焦软件开发、数据库开发、项目开发三个领域，不先扩到所有领域。

10. `09-implementation-phases-and-tests.md`  
    分阶段实现计划、测试锁、dogfood 场景、验收标准。

11. `10-v1-to-v2-migration.md`  
    说明如何复用 v1 既有能力，哪些 v1 命令保留为内部 API，哪些能力需要升级为 active supervisor。

12. `11-risks-non-goals-decision-log.md`  
    风险、非目标和关键架构决策记录。

## 文档包的核心判断

NormProof v2 的首要产品形态应是：

```text
CLI-first proof sidecar and agent supervisor for norm-governed development workflows.
```

中文定义：

```text
NormProof 是一个面向 agent 开发流程的 CLI-first 证明边车与编排层。
它包裹终端 agent，在每轮开发后创建 checkpoint，自动观察证据，运行 proof gate，并把结构化 repair packet 反馈给 agent。
```

## 不作为 v2 MVP 的内容

- 不优先做桌面 agent 集成。
- 不优先做 MCP server。
- 不优先做编辑器插件。
- 不优先做全领域 norm runtime。
- 不把长命令和手动 JSON 搬运作为主用户体验。
- 不增加 LLM 作为 proof truth 判断层。

## v2 MVP 的关键入口

```bash
np attach <agent-cli>
```

MVP 目标不是替代 agent CLI，而是在 agent CLI 外层增加：

- checkpoint
- workspace observation
- verification capture
- proof gate
- JSON repair packet
- stale detection
- final verdict / ledger
