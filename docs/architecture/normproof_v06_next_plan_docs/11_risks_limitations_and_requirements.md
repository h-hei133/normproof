# 11. 风险、限制与硬性要求

## 1. 创新点边界

NormProof 的创新点不是：

```text
让模型更强
让 Agent 更会写代码
做一个比 Pi / Codex / Claude Code 更完整的 agent
做一个全领域万能平台
```

NormProof 的创新点是：

```text
定义并执行一种可信完成规范：
Agent 只有在任务相关 evidence 关闭必要 obligations 后，才能宣称完成。
```

v0.7 之后进一步变成：

```text
Norm Profile -> Proof Obligations -> Evidence Binding -> Truth Kernel -> Verdict
```

## 2. 硬性要求

### 要求 1：Host-agnostic

NormProof 不能依赖某个 host agent 的内部实现。

必须保持：

```text
CLI / file / JSON I/O
```

禁止：

```text
Truth Kernel 读取 Pi 内部状态
Verdict 依赖 provider status
Obligation closure 依赖 host self-report
```

### 要求 2：Terminal truth 不可让渡

以下内容不能单独宣称成功：

```text
host final answer
provider output
tool output success string
artifact existence
patch apply success
report text
LLM reviewer opinion
```

它们只能作为 evidence candidate 或 derived observation。

### 要求 3：Missing proof 必须 not-proven

没有证据时不能补故事。

必须输出：

```text
status: not_proven
proofGap: missing_evidence / insufficient_evidence / untrusted_evidence
nextEvidenceNeeded: [...]
```

### 要求 4：Norm 能力必须进入 runtime 产物

规范能力至少要进入：

```text
task.json
norm profile
compiled obligations
ledger.json
verdict.json
repair-plan.json
report.md
fixtures
```

只写 docs 不算完成。

### 要求 5：兼容性优先

v0.1-v0.6 已经形成项目资产。

v0.7 不能破坏：

```text
read-only completion proof
before/after proof
controlled mutation proof
repeatable run harness
manifest verification
ledger output
```

### 要求 6：规范渐进强制

新规范先 shadow，再 advisory，再 blocking。

不要一开始全部阻断。

### 要求 7：Detachable first

即使未来挂载 Pi，也要先保证 core 可以独立运行。

## 3. 主要风险与对策

### 风险 1：v0.7 变成大重构

表现：

```text
同时重写 Truth Kernel、CLI、report、adapter、测试结构。
```

对策：

```text
只新增 Norm Engine 和 profile loader；
Truth Kernel 只做最小适配；
旧 fixtures 必须继续通过。
```

### 风险 2：Norm Profile 设计过度复杂

表现：

```text
设计表达式语言、复杂 rule engine、领域插件系统。
```

对策：

```text
v0.7 只支持少量 requiredWhen 内置条件。
```

### 风险 3：LLM judge 越权

表现：

```text
LLM 判断某 claim 已满足，然后 blocking obligation satisfied。
```

对策：

```text
LLM 可以解释、抽取、建议；
不能单独关闭 blocking obligation。
```

### 风险 4：规范过重导致用户绕过

表现：

```text
小任务也要求大量文档和验证，用户觉得麻烦。
```

对策：

```text
shadow/advisory/blocking 模式；
只激活与任务相关的 obligations；
低风险任务使用轻量 profile。
```

### 风险 5：token 成本失控

表现：

```text
host prompt 塞入完整 norm profile、完整 ledger、完整 evidence output。
```

对策：

```text
open obligations summary；
evidence by reference；
按需读取；
deterministic verifier 优先。
```

### 风险 6：过早多领域扩展

表现：

```text
软件、数据、论文、数学、物理、视频、生物同时做。
```

对策：

```text
先软件；
再数据分析 review-only；
再论文写作 review-only；
其他领域只做 drafts。
```

### 风险 7：adapter 吞掉核心时间

表现：

```text
花大量时间适配 Pi session / tool feedback，Norm Engine 迟迟未完成。
```

对策：

```text
v0.11 之前只做 mock adapter；
核心产物稳定后再接 Pi。
```

## 4. 非目标清单

近阶段非目标：

```text
1. 完整 agent runtime
2. 多 agent 协作
3. GUI / SaaS 平台
4. 向量数据库记忆
5. 复杂领域知识库
6. 生物 / 医学高风险自动化
7. 论文写作方向
8. 完整 Pi-style harness 复刻
9. 端到端自动 repair apply
```

注意：论文方面当前不考虑；项目先完成工程闭环。

## 5. Scope Control Rules

### Rule 1：每个版本只解决一个核心问题

```text
v0.7 obligations 从哪里来
v0.8 evidence 如何绑定
v0.9 proof gap 如何 repair
v0.10 norm 如何渐进强制
v0.11 如何 detachable
```

### Rule 2：每个 Norm Pack v0 最多 5-10 条 obligations

否则会爆炸。

### Rule 3：新增 obligation 必须有 fixture

没有 fixture 的 obligation 不进入 blocking。

### Rule 4：新增 report 内容必须可追溯到 ledger

report 不允许独立生成结论。

### Rule 5：新增 adapter 不得修改 core verdict

adapter 只转换输入输出。

### Rule 6：所有失败必须分类

不能只有：

```text
failed
```

必须有：

```text
missing_evidence
failed_verification
unauthorized_mutation
untrusted_evidence
human_review_required
```

### Rule 7：所有 not_proven 必须给下一步

not_proven 不是终点，必须说明：

```text
缺什么 evidence
谁负责补
如何补
补完后跑什么 check
```

## 6. 最小成功标准

如果 v0.7-v0.10 完成，NormProof 应该具备：

```text
1. Completion manifest
2. Norm profile
3. Compiled proof obligations
4. Evidence binding
5. Terminal verdict aggregation
6. Proof gap repair plan
7. Shadow/advisory/blocking modes
8. Low-token open obligation summary
```

这就足以进入 detachable adapter 和真实任务 benchmark。
