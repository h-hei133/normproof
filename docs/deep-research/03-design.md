# 概要设计与详细设计（Design, As-Built）

> 深度研究 · docs/deep-research · 基线提交 `369fb1c`
>
> 记录系统**实际建成**的设计（as-built，非 as-planned），概要与详细合一。证据来自 2026-08-22 代码测绘（EvaluatorMapper2/LimboMapper2）与直接核验。

## A. 概要设计

### A.1 分层与依赖方向

```
contracts ──► core ──► engine ──► runtime ──► adapters
   │                        ▲                        ▲
   └────── utils（域中立）──┘        manifest/policy ─┘
```

实测依赖纪律零违例（assurance §3.6）：core→adapters/runtime、engine→adapters/runtime、policy→adapters、contracts→runtime/adapters 全部为 0。守卫由 `test/guard/dependency-direction.test.ts` 与 repository-engineering-v0 包双重断言。

### A.2 产品表面：一个命令、四个子命令、一条判定路径

```
normproof init / judge / gate write / gate stop
                     │
                     ▼
        runSidecarCli（sidecar-file/cli.ts）
                     │
     ┌───────────────┴────────────────┐
     ▼                                ▼
collectEvidence                runSidecarCheck → runCheckFlow
(evidence-collector.ts)              │
     │                    compileNormProfile & evaluateCompiledRun
     ▼                                │                    │
 module-graph 等 4 类源               ▼                    ▼
                          deriveVerdict      generateOpenObligationsSummary
                          (verdict-aggregator)      │
                                                   ▼
                                        decideCompletionGate / write-gate decision
```

四编译入口（tsconfig.build.json）：`cli/normproof.ts`、`sidecar-file/cli.ts`、`completion-gate/hook.ts`、`write-gate/hook.ts`。**dist/ 即可达性 oracle**：88/305 模块可达，217 个不可达模块（52,979 行）构成 Block 9 的裁决对象。

### A.3 关键设计决策（as-built 状态）

| 决策 | 内容 | 实施状态 |
| --- | --- | --- |
| D2 Supervisor=角色 | checkpoint 语义保留、传输退役 | **半执行**：语义全部不可达（repair-control 25 模块 ship 0） |
| D8 契约优先于宿主 | 共享 hook wire 格式 | 已实施；deny 用 permissionDecision 而非 continue:false |
| D9 自有封闭语法 | 固定谓词集在 contracts | 已实施：13 kind |
| D10 量词语义 | 显式域 + onEmpty 强制声明 + 禁止对量词取非 | 已实施（parse 时拒绝） |
| D11 动态 import 是边 | import() 计入图；未解析说明符记录并断言为空 | 已实施 |

## B. 详细设计

### B.1 规范语言语法（obligation-expression.ts，702 行）

13 种表达式 kind：

| Kind | 语义 | 备注 |
| --- | --- | --- |
| always / present / failed | 恒真 / 存在 / 读失败（可按 cause 匹配） | failed 支持 6 种 typed cause |
| compare | 六操作符比较 | value: literal/count/byteSize/authority/task；authority 按等级序而非字典序 |
| every / none | 集合全称/否定量词 | bounded glob |
| everyHasCounterpart | 跨集合 join | transform from/to |
| noDependency / acyclic | 图方向 / 无环 | reachable 开启 BFS 传递闭包 |
| everyReferenceResolves | 记录引用解析反连接 | 字段全声明（recordsPath/statusField/…）；onEmpty 必填；offendingMembers 结构化归因 |
| all / any / not | 组合 | not 禁止包裹 everyReferenceResolves（parse 拒绝） |

边界上限：深度 8、操作数 32、集合成员 1024、图边 8192、遍历步数 20,000、环回显 12。

### B.2 收集器（evidence-collector.ts，532 行）：4 种源

| Source kind | 上限 | 失败原因 |
| --- | --- | --- |
| file | maxFileBytes | denied/missing/unreadable/oversized |
| file-set | 1024 路径 + contains 过滤 | denied/oversized/unreadable |
| module-graph | 1024 模块 / 8192 边 / 单文件字节 | denied/oversized/unreadable |
| record-projection | 1024 记录 | denied/missing/unreadable/oversized/invalid |

module-graph.ts（311 行）：扫描静态 import/export-from + 动态 import()；maskSource 状态机屏蔽注释与字符串后仅保留引号位置映射；别名/越界/缺失目标记 `unresolved: from -> specifier`；输出全局码点排序。

### B.3 写入门热路径（facts.ts 143 行 + hook.ts 140 行）

调用链：`runWriteGateHook → parseWriteGateHookPayload → runWriteGate → loadWriteRules(.normproof/write-rules.json) → collectWriteGateFacts(1 stat + ≤1 readdir) → decideWriteGate(runtime/write-gate/decision.ts) → renderWriteGateReason → stdout`。

规则 4 类：forbiddenImport / directoryCeiling / pathBoundary / filenameTokens。上限：WRITE_RULES_MAX=64、目录项 4096、理由字节 2000。设计要点：**只判拟议写本身（路径+其声明 imports），不收集工作区**——成本与仓库大小解耦。

### B.4 完成门与共享判定

`runCompletionGateHook → parseCompletionGateHookPayload → runCompletionGate → readJsonFile(judge-input.json) → runSidecarCli（同 judge）→ decideCompletionGate → buildCompletionGateHookOutput`。与 judge 共享整条评估链与 `deriveVerdict`/`generateOpenObligationsSummary`——**无第二裁决路径**（legacy 回退已删）。

### B.5 编译闭包残留（10 个 closureId）

| Closure 文件 | 行数 | 符号数 | 使用者 |
| --- | --- | --- | --- |
| presence.ts | 43 | evidence_presence_only | repo-eng ×6、data-analysis ×3、paper-writing ×3 |
| final-answer.ts | 90 | final_answer_exists、mentions_verification | software-completion、两个孤儿包 |
| mutation.ts | 198 | 5 个变更策略闭包 | software-completion |
| verification.ts | 386 | verification_passed、manifest_verification_executed | software-completion、两个孤儿包 |
| registry.ts | 20 | CLOSURE_EVALUATORS 表 | — |

norm-engine.ts 323 行。迁移剩余闭包的阻塞点不是表达力而是事实源：verification_passed 需要"验证命令实际执行且通过"的事实（A0 运行时事实），当前语法无法从静态清单推出。

### B.6 规范包矩阵（2026-08-22 实测）

| Pack | 义务 | 表达式 | 闭包 | blocking/advisory | registry 注册 |
| --- | --- | --- | --- | --- | --- |
| repository-engineering-v0 | 18 | 12 | 6（presence×6） | 16/2 | ✅ |
| software-completion-v0 | 9 | 0 | 9 | 9/0 | ✅ |
| data-analysis-review-v0 | 6 | 6 | 0 | 6/0 | ✅ |
| paper-writing-review-v0 | 7 | 7 | 0 | 7/0 | ✅ |
| data-analysis-v0（孤儿） | 5 | 0 | 5 | 5/0 | ❌ |
| paper-writing-v0（孤儿） | 5 | 0 | 5 | 5/0 | ❌ |

### B.7 实验测量基建（test/experiment/）

- measure.ts：四类架构计数器，阈值移植 PyExamine（godModuleFunctions=20、unstableInstability=0.8、unstableMinDependencies=5、hubConnectionShare=0.5、hubMinConnections=5、hubBalancedRatio 0.2–5、scatteredMinModules=3、scatteredMinNameLength=3）；INFRASTRUCTURE_NAMES=[util,common,base,core] 豁免 hub；独立性 guard（不 import src/）持续断言。
- tasks.ts：CALIBRATION_TASK = 3 场景 × 3 增量（catalogue 图书馆系统 / worksheet 电子表格 / 第三场景），增量式规范协议 + MODULARITY_INSTRUCTION（要求自行组织模块但不许单文件）+ 不指定布局。
- prepare-calibration.ts / report.ts / measure.test.ts：夹具正负测试 + 阈值边界测试齐备。

### B.8 权威模型落地

- RunInputs 冻结（runId/taskText/taskAllowsMutation/evidences 四字段）；证据指针 metadata-only；原始内容只经显式有界读取器加载。
- authority 由 collector 从 source kind 确立（file/file-set 均 A0）；义务可 `authority(x) <= "A1"` 比较；无任何"设置权威"的词法。
- 残留缺口（norm-language 需求 19 记录在案）：`buildCompiledEvidenceList` 仍按证据名推断 A4 用于 verdict 摘要展示（义务路径已不消费它）。

## C. 设计层面的发现（详细设计审查结论）

1. **引擎-领域耦合一处**：evaluate.ts:18-20,768-774 在 emitClaimBindings 分支强转 `records as unknown as ClaimMapContract["claims"]` 并直接 import core/claim-binding。D10 第五点（pack 声明词汇）在该分支被绕过——claim-map 形状仍由引擎知晓。
2. **norm-engine 内两处硬编码义务身份**：obligationIdForVerdict 写死 `verification_passed_if_required → verification_passed` 映射（:200-203,275）；verificationCommandMatch 在主循环无条件执行（:267）。这是 closureId 兼容路径的胶水，随闭包迁移应一并消除。
3. **final-answer.ts:20 中英文验证词表硬编码**（["test","typecheck","build","验证","测试"]）——领域判断（什么算提及验证）住在引擎里，按 D9 应属 pack 可声明面。
4. **advisory/feedback-to-norm-proposal-builder.ts 写死旧 pack 名映射**（:30-36）。
5. **豁免表位置错误**：hub 检测的基础设施名豁免（util/common/base/core）是 Python 习语，且硬编码在测量器里；产品侧将来建 hub/delegation 义务时，豁免必须成为 pack 可声明字段（见 requirements N8）。

以上五条合并为改进方向文档的输入（05 文档 §3）。
