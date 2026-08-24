# 回到起点：原始构想与三臂证据的重新对照（Origin Recheck）

> docs/deep-research · 第二轮深度研究补充 · 分支 `research/deep-research` · 2026-08-24
>
> 触发：操作员对"supervisor 没有价值、只剩 Judge 和 Norm Pack"的结论提出异议，要求重读 `innovation.md` 与 `problem.md`。重读后的结论：**方向重估文档（13 号）的退役裁决过宽了——它把 supervisor 的价值等同于"会话内强制"，而项目最初的核心命题从来不是这个。** 本文修正该裁决。

## 1. 原始构想的两句话

`problem.md`（903 字节，项目的动机原文）：

> 我的目标其实是让一个不懂技术栈或者项目流程的小白利用 agent 产品进行项目开发的时候，开发出来的项目能够符合一个干净、清晰的项目结构……小白不一定能够在 prompt 中描述一个规范的架构，这就导致 agent 产品根据小白的要求完成出来的项目是臃肿、杂乱的。

`innovation.md`（2.5KB，理论构想）：

> 规范化并不是完全限制模型的发挥，而应该是帮助模型更好地树立项目的干净且规范的架构。
> 我初步的想法是规范 Agent 内部 prompt，但是这种方式有着很明显的缺点和不足：第一，加大了上下文压力……第二，通过 prompt 来规范 Agent 多少有点不确定性，可能漏看或者注意力不在上面。

以及 `AGENTS.md` 第一原则：

> **Host claimed complete is not the same as proven complete.**

## 2. 三臂证据与原始构想的逐条对照

| 原始命题 | 三臂证据 | 判定 |
| --- | --- | --- |
| **"prompt 规范有不确定性，可能漏看或注意力不在上面"**（innovation.md 第 7 行） | **被部分推翻**：B 臂散文 5/5 零触发且被当设计指令执行——至少对这个规范文本、这个模型、这类任务，注意力没有失守 | 构想的前提在此样本上不成立；但 n=1 任务族，不能外推为普遍规律 |
| **"上下文压力"**（innovation.md 第 7 行） | 未直接测（B 臂散文只加了 6 行）；但 B 臂模块数 3 倍说明模型读进去了 | 中性 |
| **"帮助模型树立干净架构，而非限制发挥"**（innovation.md 第 3 行） | B 臂正是这个形态：散文给出方向性指令，agent 自主组织出 40 模块的结构 | **构想的这一支在三臂里首次获得正面证据** |
| **"怎么判断 agent 有没有按要求完成开发"**（problem.md 全篇） | C 臂完成门拦了 10 次、指名义务、带 why；C6 的环被拦截后终态无环——**这是 problem.md 原始问题被机器回答的唯一样本** | **完成判定层有价值，且这次实验恰好拍到了它工作的瞬间** |

## 3. 被误判的部分：supervisor 的真正价值不在"会话内强制"

13 号文档把 supervisor 的价值锚定在"会话内多轮自动修复"，并因三臂否定了 gate 增益而将其整体判退。重读 innovation/problem 后确认这是**裁决过宽**，理由有三：

### 3.1 problem.md 的核心问题是"完成的判定"，不是"完成的强制"

problem.md 问的是："怎么样才算是不符合要求，怎么样才算是没有完成用户的所有要求。" 这是个**判定问题**。C 臂审计日志里的这条记录就是它的答案实例：

```
- source_graph_is_acyclic: dependency cycle: src/services/library-service.ts -> ...
- declared_functions_within_module_ceiling: ...
```

完成门指出**哪里不合规、为什么**，agent 返回修复后终态无环。这个循环——判定→反馈→修复→再判定——**正是 problem.md 要的东西在工作**。它不需要 PTY、不需要租约、不需要多轮状态机的全部 11 个 stop 原因；但它需要**判定内核 + 义务清单 + 反馈渲染**这三样，而这三样住在 supervisor 的 checkpoint 集群里。

### 3.2 repair-control 里有一个被整体埋葬的思想：实质性进展指纹

SupervisorReassess 的报告把 repair-control 判为整体退役，但留了一个例外口子——`deriveSubstantiveProgressFingerprint` / `deriveGateEquivalenceFingerprint`（identity.ts:145,153）。这两个函数解决的问题恰恰来自 innovation.md 对 prompt 方式的第二条批评："看似规范了实则没起到作用"。**指纹让'agent 声称修好了但实际在原地打转'变成可检测的**。在 judge+CI 形态下它依然有用：CI 重跑时对比两次运行的指纹即可发现"假修复"。这不是多轮状态机的一部分，是一个可独立存在的判定原语。

### 3.3 "小白用户"场景需要的恰是 supervisor 拆出来的东西

problem.md 的用户是无 operator 的小白。对小白而言：
- **judge 的三态裁决 + 缺口清单** = "你的项目哪里不符合规范"
- **完成门的拦截+修复指引** = "先别急着说做完了，这里还有问题"（C6 环拦截是实证）
- **密封发布（proof-publication）** = "这是最终状态的证明账本，可回放核验"

这三样合起来才是对 problem.md 的完整回答。它们物理上住在 supervisor 集群里，但逻辑上属于**判定与反馈管线**，不属于要退役的传输层。

## 4. 修正后的裁决表（替代 13 号 §4 的过宽版本）

| 集群 | 13 号裁决 | **修正裁决** | 修正理由 |
| --- | --- | --- | --- |
| session-lifecycle / local-control / attach 系列（PTY、租约、socket） | 退役 | **退役（维持）** | 纯传输，无判定语义，与原始构想无关 |
| operator-handoff | 退役 | **退役（维持）** | D2 明文：problem.md 用户无 operator |
| agent-delivery / packet-delivery | 退役 | **退役（维持）** | 子进程 stdin 写入，属传输 |
| completion-claim 协议 | 退役 | **改造吸收**：其"完成声明 vs 实际状态"的对账思想并入完成门（AGENTS.md 第一原则的实现载体） | problem.md 核心问题的协议形态 |
| proof-preview | 退役 | **退役（维持）**，但**渲染能力并入 renderCompletionGateReason 改造** | 双账本 diff 无用，缺口渲染思路有用 |
| **repair-control** | 整体退役 | **拆解**：提取指纹原语 + "判定→反馈→修复→再判定"循环骨架保留为**judge 复验循环**（CI 或本地多次 judge），11 个 stop 原因中 `no_progress`/`repeated_gate_decision` 的语义由指纹承担，其余随状态机退役 | 循环骨架服务 problem.md；状态机服务已死的 transport |
| proof-publication-store | 保留核心 | **保留（维持）** | 密封账本是判定可信度的载体 |

## 5. 修正后的三层图景

```
                    norm pack（单源规范资产）
                   /            |            \
          散文编译器         judge 判定        gate 反馈
        （给模型的方向）   （完成的判定）    （过程中的提醒）
              │                │                 │
              ▼                ▼                 ▼
        B 臂机制产品化    problem.md 的答案     可选加速器
                        （含复验循环：
                         判定→反馈→修复
                         →指纹比对→再判定）
```

**supervisor 没有消失——它退化成了 judge 层的一个循环模式。** v2 里它是常驻进程包着这些语义；现在这些语义被 judge 无状态调用。D2 说"supervisor 是角色不是进程"，三臂之后这句话终于完全成立：角色保留（判定、反馈、复验），进程退役。

## 6. 对操作员问题的直接回答

**"supervisor 没有价值吗？"** —— 不是。有价值的是它的**判定-反馈-复验循环**和三个可提取的原语；没有价值的是它的**进程形态**（PTY 会话、租约、socket、11 种停止原因的状态机外壳）。13 号文档把两者一起埋了，本文把它们分开。

**"只剩 Judge 和 Norm Pack 了吗？"** —— 表面上是的，但 Judge 不只是"跑一次退出码"：它内含 problem.md 要求的完成判定循环（判定→缺口→反馈→修复→复验→密封）。这个循环就是缩到一个进程内的 supervisor。**项目没有偏离初衷——初衷的两句话（规范化 + 完成判定）分别由 norm pack 和 judge 循环承载，而且第一次有了实验证据支持。**

**与最初想法的差异在哪？** 差异只在交付渠道的认知：innovation.md 设想的"用非 prompt 方式保证规范"（gate 强制）被证明不如"精心设计的 prompt 规范文本"（B 臂）有效——但两者都还在产品里，只是主次对调了。而 problem.md 的完成判定问题，三臂之前从未被正面测量过，这次 C6 的环拦截是第一个正面样本。

## 7. 待办修正

1. 13-direction-reassessment.md §4 裁决表按本文 §4 修正（repair-control 拆解而非整体退役；completion-claim 思想并入完成门）。
2. Block 9 执行时以修正表为准。
