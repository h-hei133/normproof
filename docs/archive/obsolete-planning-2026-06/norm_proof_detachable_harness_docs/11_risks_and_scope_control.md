<!--
Generated for the user's Norm-Proof / detachable harness planning task.
Date: 2026-06-08, timezone: Asia/Tokyo.
Note: Web facts were checked against current official documentation and recent papers when this package was generated.
-->

# 11. 风险与范围控制

## 1. 最大风险：可拆卸 harness 变成另一个大 agent

警戒信号：

```text
你开始重做 Pi 的 session tree。
你开始重做 Claude Code 的 coding UX。
你开始重做 OpenAI Agents SDK 的 orchestration。
你开始实现所有领域的工具。
```

纠正：

```text
你只做 completion truth layer。
通用 host 负责执行。
你的 harness 负责 obligations、evidence、verdict、repair guidance。
```

## 2. 规范过重风险

如果所有规范都 blocking，系统会无法完成实际任务。

策略：

```text
shadow → advisory → warning → blocking
```

只有满足以下条件才能升级 blocking：

```text
false positive 低
repair path 清晰
verifier 稳定
人工 override 少
不会显著拖慢常规任务
```

## 3. Token 爆炸风险

触发原因：

```text
把完整 Norm Pack 放进 prompt。
把完整 trace 放进 prompt。
把完整工具定义放进 prompt。
把完整 diff/test log/notebook/report 放进 prompt。
每轮重排稳定前缀，导致缓存失效。
```

控制：

```text
open obligations only
evidence summary cards
stable prefix
dynamic tail
verifier outside model
strict token budget
```

## 4. LLM judge 越权风险

规则：

```text
LLM 可以抽取 claim、解释风险、提出 repair、分类任务。
LLM 不能单独关闭 blocking obligation。
LLM 不能单独宣称 terminal success。
LLM 不能把 not_proven 改成 proven。
```

## 5. Host 耦合风险

不要让 core 依赖 Pi 或你自研 runtime。

接口边界：

```text
core 只接收 HarnessEvent。
adapter 负责 host-specific 解析。
verifier 通过 registry 插拔。
Norm Pack 通过 manifest 加载。
```

## 6. 论文贡献稀释风险

如果论文写成：

```text
我们做了一个带 spec、trace、test、review 的 agent runtime。
```

贡献会弱。

应该写成：

```text
我们提出 Norm-Proof Completion：一种 proof-obligation-based completion semantics。
```

主线：

```text
False success is the problem.
Proof obligations are the mechanism.
Terminal evidence is the authority.
Obligation-driven runtime is the algorithm.
Norm completion rate is the evaluation.
```

## 7. 领域扩张风险

第一阶段只做：

```text
software-development
data-analysis
paper-writing
```

不要同时做：

```text
生物实验自动化
医学建议
物理高风险实验
视频全自动制作
3D 建模全流程
```

后续扩展顺序：

```text
software
→ data
→ paper/research writing
→ formal math
→ physics/simulation
→ visual design
→ video production
→ 3D modeling
→ biology/medical review-only
```

## 8. Safety / compliance 风险

高风险领域的第一版只做 review-only 或 evidence audit，不做自动执行。

例如生物/医学：

```text
允许：论文 claim-evidence 审查、报告结构审查、安全边界提示。
不建议早期：实验方案自动执行、操作条件优化、危险材料处理建议。
```

## 9. Feedback-to-Norm 污染风险

不要自动把用户一次反馈变成永久规则。

流程必须是：

```text
feedback → proposal → simulate on past traces → human approve → version bump
```

并保留：

```text
reason
scope
expiry
owner
rollback plan
```

## 10. 缓存依赖风险

缓存是 best-effort，不可作为 correctness 基础。

你的系统不能因为 cache miss 就失败，也不能因为 cache hit 就更可信。

缓存只影响：

```text
cost
latency
throughput
```

不影响：

```text
evidence authority
completion verdict
not-proven semantics
```

## 11. 你应该坚持的硬规则

```text
1. Host claimed complete 不等于 complete。
2. Artifact exists 不等于 artifact proven。
3. Tool success 不等于 task success。
4. Test pass 不等于 norm pass。
5. LLM review 不等于 terminal evidence。
6. Missing proof 必须 not-proven。
7. Blocking obligation 只能由足够权威的 evidence 关闭。
8. Compact / resume 不能丢 open obligations。
9. Human waiver 必须有 reason、scope、trace。
10. 新规范先 shadow，再升级。
```

## Source notes

- PAE: https://arxiv.org/abs/2603.03116
- OpenAI Agents SDK: https://developers.openai.com/api/docs/guides/agents
- OpenAI Prompt Caching: https://developers.openai.com/api/docs/guides/prompt-caching
- DeepSeek Context Caching: https://api-docs.deepseek.com/guides/kv_cache/
- Open Policy Agent CI/CD: https://www.openpolicyagent.org/docs/cicd
