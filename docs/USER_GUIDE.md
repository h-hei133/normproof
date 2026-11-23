# NormProof 使用手册 (User Guide)

本文档是 NormProof 的官方操作使用指南，面向开发者、运维工程师及 AI Agent 编排人员。

---

## 1. 核心理念与工作原理

### 1.1 核心原则
> **Host claimed complete is not the same as proven complete.**（宿主声称完成不等于证明完成）

NormProof 使用固定版本的 TypeScript 解析器进行无状态判定，检查循环依赖、模块函数上限和未解析导入。发现 pnpm 工作区声明时使用固定版本的 YAML 解析器。

### 1.2 证据权威等级（Authority Model）
NormProof 依据证据来源将事实严格分级，杜绝以 Agent 自述充当证明：
- **A0 (确定性证据)**: 本地工具、编译器、文件系统扫描器实测事实（例如：实际导入图、模块函数计数、测试退出码）。
- **A1 (任务与配置证据)**: 原始任务文本、初始清单、信任的运行配置。
- **A2 (人类治理证据)**: 显式人工审批或策略覆盖。
- **A3 (模型分析证据)**: 模型的解释、建议或诊断报告。
- **A4 (宿主自述证据)**: Agent 的 Final Answer 或“我已完成”的叙述。

> **铁律**：阻塞性义务（Blocking Obligation）必须由 **A0/A1** 证据支撑，A3/A4 绝不能作为证明依据。

---

## 2. 安装与快速上手

### 2.1 运行环境要求
- **Node.js**: $\ge 24.0.0$ (ESM 原生支持)
- **操作系统**: Linux / macOS / WSL2

### 2.2 三步快速开始

在任意需要治理的 JavaScript / TypeScript 项目根目录下：

```bash
# 第一步：初始化并自动探测项目结构，生成 .normproof/ 规范包
normproof init

# 第二步：记录本仓库当前的度量基线（判定所比较的"已接受状态"）
normproof baseline accept

# 第三步：对当前项目执行架构判定，输出判定结果与缺口清单
normproof judge
```

#### 为什么需要第二步

生成的规范包不应就一个它从未见过的代码库断言一个数字。"单模块函数数量上限"这条义务比较的是**你本仓库已接受的大小**，记录在已纳入版本控制的 `.normproof/baseline.json` 中。`baseline accept` 依据收集器的实测值写出该文件。

- **该文件是普通证据**：请提交它；对它的改动就是"本仓库接受了新状态"的声明，应当像代码一样被审阅。
- **未接受基线时判定依然有效**：此时该义务报告带类型的读取失败 `missing`，判决会如实反映这一点，不会静默跳过，也不会当作 0。
- **提高上限是一次有意识的操作**：在明确决定"这次增长是合理的"之后重新运行 `baseline accept`，而不是让它在写代码过程中作为副作用被抬高。

### 2.3 退出码规范（Exit Codes）

NormProof 的退出码直接反映判定结论，而非进程是否正常退出：
- **`0` (proven / partial)**: 判定通过。所有阻断性（blocking）义务均满足；若为 `partial`，仅代表存在建议性（advisory）告警。
- **`2` (not proven / failed)**: 判定不通过。存在未满足或失败的阻断性义务。
- **`1` (could not judge)**: 无法判定。例如配置无效、缺少规范包或运行环境异常。

---

## 3. CLI 命令详解

NormProof CLI 包含 5 个核心子命令：

### 3.1 `normproof init`

`init` 根据已探测的源码和工作区声明生成 `.normproof/` 配置，保留已有文件。它支持 `package.json` 的 `workspaces` 数组或 `workspaces.packages`，以及 `pnpm-workspace.yaml` 的 `packages`。包目录可用 `.`、精确相对路径、多段 `*` 和递归 `**` 声明。以 `!` 开头的声明按顺序排除已选成员，重叠声明只计一次。两个文件都声明了成员时，声明须一致。仅包含包管理器设置的 `pnpm-workspace.yaml` 使用 `package.json` 的工作区声明或单包布局。

检测到 TypeScript 工作区成员后，生成的写前规则和判定清单使用同一个 `.ts`、`.tsx` 源码范围。成员共享目录前缀时，采集从该目录开始。包引用使用显式源码 `exports` 和包内 `imports`。路径别名从根 `tsconfig.json` 及其本地 `extends` 链读取，适用于整个生成的图。自动探测遇到外部预设且本地链未声明 `paths` 或 `baseUrl` 时会提示跳过别名解析。显式 `tsconfigPath` 要求整个继承链可在工作区内解析。

当 `customConditions` 只声明一个条件且该条件选择工作区内的 TypeScript 源码入口时，`init` 可以将它写入两层配置。条件支持 `@scope/source` 形式。生成的判定检查引用的导出，写前门禁对受影响的引用方给出建议。`*.test.*`、`*.spec.*` 及 `test`、`tests`、`spec`、`__tests__` 目录参与依赖图，函数计数排除这些路径。

需要排除测试夹具时，在证据清单的 `module-graph` 设置 `exclude`，并在写前规则设置相同的 `graphExclude`。例如 `packages/**/tests/fixtures/**` 会在进入普通夹具目录前剪枝。`normproof prose --check` 会报告对应图的排除配置不一致。目录软链接以及匹配源码范围的文件软链接会拒绝采集；非源码文件链接不会进入源码图。工作区成员扫描会忽略普通文件链接，包清单链接和目录链接仍然拒绝。纳入图的源码仍需解析其指向排除范围的模块引用。

- 默认规范包位于 `.normproof/norm-packs/software-structure-v0/profile.json`。
- `.normproof/evidence-manifest.json` 声明证据采集范围。
- `.normproof/judge-input.json` 声明判定输入。
- `.normproof/write-rules.json` 声明写前规则。
- `.normproof/.gitignore` 排除判定输出和缓存。

需要函数基线时，依次运行 `normproof baseline accept`、`normproof prose --sync` 和 `normproof judge`。`--host` 打印所选宿主的钩子片段，`--ci github` 打印 CI 步骤。命令保留现有宿主配置和工作流文件。

### 3.2 `normproof baseline accept`
记录本工作区的已接受基线：
- 读取清单中声明的证据，写出 `.normproof/baseline.json`（规范化序列化，相同事实产生相同字节）；
- **只记录，不判定**：不产生判决、不闭合任何义务，也不从 `judge` 触发——由判定顺手写出的数值没有人审阅；
- **读取失败即拒绝写入**：任一被声明的度量证据读取失败时，命令输出证据标识和具体失败原因，以非 0 退出且不修改文件。

基线文件采用 version 2，schema 位于 [baseline.schema.json](baseline.schema.json)。`values` 仍是数值字段闭集；
`moduleFunctionCeilings` 用 workspace 相对 POSIX 路径索引各模块，`moduleFunctionSeed` 初始值为 20。
没有条目的新模块按 seed 判断，已有模块使用 seed 与该模块已接受计数中的较大值。重新 accept 记录当前计数，
可升可降，修改 seed 或上限应附冻结语料并显式接受、审查 baseline diff。

旧扁平数值文件返回 baseline-migration `stale`，需重新 accept。删除模块不会使上限义务失败；
重命名视为旧路径消失、新路径按 seed。用 `normproof baseline accept --json` 保存版本化结果，
其中 `baselineMigration.staleBaselineEntries` 列出消失路径及原因。这个结果只记录操作，不是 proof truth。

写入在独占所有权下检查旧字节及文件身份，先写完整临时文件并同步，再原子 rename 并同步目录。
如果返回 `uncertain`，`mutation` 单独表明写入是已确认还是不确定；保留的
`baseline.json.lock` / `baseline.json.pending` 阻止自动重试。操作者应先确认没有写入进程仍在运行，
核对 lock 中旧/新 hash 与可见文件，归档残留并决定恢复或重新 accept；不得把缺少响应当作回滚。

### 3.3 `normproof judge`
无状态判定当前工作区：
- 收集证据并执行规范表达式求值；
- 在 `.normproof/out/` 写入 `verdict.json`（真理判决）、`ledger.json`（证明账本）与 `open-obligations-summary.json`（修复指导）。

### 3.4 `normproof gate write`
供宿主 Agent 在工具调用前执行的预检门禁（PreToolUse）：
- 支持 `0.1.0` 单文件规则与 `0.2.0` 跨文件规则（`noNewCycle`、`noReachableDependency`、`moduleFunctionBaseline`、`breakingExportImpact`、`counterpartAdvisory`）以及多文件原子补丁 `apply_patch`（`prepared_writes`）；
- 基于 `.normproof/cache/` 内容寻址磁盘索引加速，并支持宿主托管长驻进程 `normproof gate write --stdio`（JSON-RPC）；
- 若违规，以标准错误格式阻断该次写入并输出可执行修复地图；跨文件导出影响默认以 `allow_with_advisory`（`additionalContext`）提示。

### 3.5 `normproof gate stop`
供宿主 Agent 在声称结束任务时调用的完成门禁（Stop Hook）：
- 对当前工作区执行无状态冷判定，检查是否存在未闭环的阻断性义务；
- 若存在缺口，返回 Top-3 阻塞项与结构性修复动作，并在提供稳定 `session_id` 时支持最多 3 轮严格收敛修复闭环（通过 `.normproof/cache/` 临时会话回执防死循环）。

---

需要区分写门禁状态的宿主适配器可使用 `normproof gate write --emit-result` 或 `normproof gate write --stdio`。每次输出一条
`{ decision: "allow" | "block" | "allow_with_advisory", reasonCode, reason, additionalContext? }` JSON；allow 的原因分别是 `no_violation`、
`not_configured`、`could_not_decide` 或 `not_a_judged_write`，advisory 使用 `advisory`，block 使用 `violation`。
默认命令仍然 allow 无输出、advisory 输出 `additionalContext`、deny 输出原有 permission frame。显式结果模式替代该 frame，
消费方必须明确处理状态；allow 不等于宿主授权或 proven。

## 4. CI/CD 流水线集成指南

NormProof 原生支持主流 CI 系统（GitHub Actions、GitLab CI、Jenkins），可直接输出标准分析格式。

退出策略由消费方明确选择。`--fail-on blocking` 是默认策略：proven 或仅 advisory 缺口的
partial 返回 0，blocking 缺口返回 2。`--fail-on advisory` 还会在 advisory 缺口时返回 2，
但不修改义务 severity、blocking summary 或 enforcement。两种策略在无法判定时都返回 1；
release gate 必须传播 1 和 2，不能吞掉错误码。`--format` 只控制报告格式。

Observation 是工作流的消费方式：若 watch workflow 记录结果后强制 `exit 0`，它只提供观察，
不是门禁。绿色 job 不能作为 release gate 或 proven 的证据，必须另行读取 verdict artifact。
CLI 不提供把无法判定伪装为成功的 observation 阈值。

### 4.1 GitHub Actions (Code Scanning SARIF)

在 `.github/workflows/ci.yml` 中添加：

```yaml
- name: Run NormProof Architecture Check
  run: |
    npx normproof judge --format sarif

- name: Upload SARIF report to GitHub Code Scanning
  if: always()
  uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: .normproof/out/sarif.json
```

### 4.2 GitLab CI / Jenkins (JUnit XML)

```yaml
normproof_check:
  stage: test
  script:
    - npx normproof judge --format junit
  artifacts:
    when: always
    reports:
      junit: .normproof/out/junit.xml
```

---

## 5. 宿主 Agent Hook 接入指南

通过 Hook 将 NormProof 接入 AI 编程助手（如 Claude Code 或 Codex CLI），实现“实时阻断违规写 + 阻断虚假完成声明”。

### 5.1 Codex CLI 接入

在项目根目录 `.codex/config.toml` 中配置：

```toml
[[hooks.PreToolUse]]
[[hooks.PreToolUse.hooks]]
type = "command"
command = "normproof gate write"

[[hooks.Stop]]
[[hooks.Stop.hooks]]
type = "command"
command = "normproof gate stop"
timeout = 60
```

### 5.2 Claude Code 接入

在 `.claude/settings.json` 或项目级配置文件中声明对应 ToolUse 拦截命令即可。

---

## 6. MCP 协议端点接入指南 (Model Context Protocol)

对于不具备本地 Command Hook 能力的 Agent（或需要跨网络/跨进程调用的场景），NormProof 提供了无状态的 MCP Stdio 服务端。

### 6.1 启动协议服务端

```bash
# 基于标准输入输出运行（支持 2026-07-28 / 2025-11-25，无运行时 SDK 依赖）
node dist/adapters/protocol/stdio-server.js
```

客户端先发送 `initialize`，包含 `protocolVersion`、`capabilities` 对象和
`clientInfo: { name, version }`。服务端对支持的版本返回相同版本、serverInfo 和
`capabilities: { tools: { listChanged: false } }`；未知版本返回 `-32602`，错误的
`data.supportedProtocolVersions` 列出完整支持集。随后 `notifications/initialized` 不产生响应，
客户端可继续调用 `tools/list` 或 `tools/call`。`ping` 返回 `{}`。旧的直接 discovery/tool
调用仍可用；协商不创建 proof session，也不授予证明权威。

### 6.2 客户端配置（以 Claude Desktop / Cursor 为例）

```json
{
  "mcpServers": {
    "normproof": {
      "command": "node",
      "args": ["/path/to/normproof/dist/adapters/protocol/stdio-server.js"]
    }
  }
}
```

### 6.3 提供的 MCP 工具清单

| 工具名称 | 说明 | 参数契约 |
|---|---|---|
| `server/discover` | 发现服务端协议版本与能力 | `{}` |
| `judge_workspace` | 对已配置工作区执行单次无状态判定 | `{ workspaceRoot, outDir? }` |
| `check_file_write` | 单文件或批量写入合规性预检 | `{ workspaceRoot, path?, content?, writes? }` |
| `compile_norm_prose` | 将规范包或工作区配置编译为自然语言提示词 | `{ profile: <NormProfile object> }` 或 `{ workspaceRoot: <path> }` |

`compile_norm_prose.profile` 必须是 JSON 对象，复用规范包验证器。JSON 字符串、数组、
缺少必需字段或表达式包含未知字段的对象均返回 JSON-RPC `-32602`；不会兼容两套参数形状。

---

## 7. 规范包定制与表达式语法

### 7.1 默认生成的规范包 (`software-structure-v0`)

位于 `.normproof/norm-packs/software-structure-v0/profile.json`，包含三条源码义务：

1. **`source_graph_is_acyclic` (advisory)**：声明的源码模块依赖图无环；
2. **`source_graph_has_no_unresolved_specifiers` (blocking)**：图中没有未解析的 specifier；
3. **`declared_functions_within_module_ceiling` (advisory)**：每个模块的计数不超过 `max(moduleFunctionSeed, acceptedCount)`（初始 seed 为 20，高于 seed 的历史模块锁定在已接受计数不继续恶化，低于 seed 的模块允许在 seed 内正常演进），来自 `.normproof/baseline.json`。

不再生成源码文件总量义务。读取字节、路径数和图边数等资源边界仍独立保留，超限报告带类型的
`oversized`，不把资源容量当作模块质量。若探测到 constitution，另外生成其存在性义务。

`normproof init` 默认生成 `0.2.0` 版 `.normproof/write-rules.json`（含 `noNewCycle`、`breakingExportImpact` 与 `moduleFunctionBaseline`）；运行 `normproof baseline accept` 建立基线后，写前门禁应用函数上限。matcher 为 `^(?:Write|Edit|MultiEdit|NotebookEdit)$`，仅匹配完整 canonical 工具名；lowercase 或 `apply_patch` 等宿主名称由宿主适配器映射，或明确报告 unsupported。

### 7.2 常用表达式（Obligation Expressions）示例

- **无依赖环**：
  ```json
  { "kind": "acyclic", "evidenceId": "source_module_graph" }
  ```
- **分层单向依赖（禁止 Core 依赖 Adapters）**：
  ```json
  {
    "kind": "noDependency",
    "evidenceId": "source_module_graph",
    "from": "src/core/**",
    "to": "src/adapters/**"
  }
  ```
- **单模块名称上限**：
  ```json
  {
    "kind": "groupSizeUnder",
    "evidenceId": "source_module_functions",
    "ceiling": 20,
    "onEmpty": "unsatisfied"
  }
  ```

---

## 8. 判决工件解析

判定结束后，在 `.normproof/out/` 下会生成以下标准化文件：

- **`verdict.json`**: 最终判决。包含 `status` (`proven` / `partial` / `not_proven` / `failed`) 与每条义务的满足情况；
- **`ledger.json`**: 证明账本。记录所有证据绑定事实、各义务权威等级核验与严密的推导过程；
- manifest 采集使用 ledger 0.9，包含版本化 evidence envelope：逐证据记录采集状态、实际限制、
  collector/profile 标识及字节哈希。干净空集合是 `present`，采集失败保留具体原因；预构造指针
  仍使用 0.8，不补造来源。相同冻结输入的 verdict/report 保持字节一致，ledger 仅生成时间可变。
- **`open-obligations-summary.json`**: 缺口清单。以结构化形式列出哪些义务未满足，并提供具体的 `repair` 建议；
- **`report.md`**: 面向人类工程师的排版汇总报告。

---

## 9. 常见问题 (FAQ)

**Q1: 为什么第一次 `normproof judge` 报 `partial` 而不是 `proven`？**  
A: 许多成熟项目中天然存在历史遗留循环依赖或超过 20 个函数的文件。NormProof 默认将这类复杂异味设为 `advisory`（建议性），只要没有 `blocking` 义务失败，退出码依然为 `0`，不会打断开发流程，同时在报告中诚实列出待优化项。

**Q2: 为什么 `normproof init` 没有生成分层依赖规则？**  
A: 哪个目录可以依赖哪个目录属于项目的**业务架构决策**，工具无法从文件布局中凭空猜测。你可以在生成的 `profile.json` 中手动添加 `noDependency` 义务来显式声明分层规则。

**Q3: 在 CI 中运行时需要安装额外依赖吗？**  
A: 只需要两个固定版本的运行时依赖：`typescript`（`"5.9.3"`，用于源码 AST 解析）和 `yaml`（`"2.8.3"`，用于严格解析 `pnpm-workspace.yaml`），`npm install --omit=dev` 会自动解析安装。除此之外没有其他运行时依赖；构建产物本身可直接运行。
