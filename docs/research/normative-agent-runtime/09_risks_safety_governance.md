# 09｜风险、安全与治理：规范系统本身也需要规范

> 版本：2026-06-06  
> 用途：提前识别项目风险，避免“规范 Agent”变成新的黑盒或过度自动化风险源。

---

## 1. 核心风险清单

| 风险 | 表现 | 控制方式 |
|---|---|---|
| 伪规范化 | 有很多文档，但没有真正 gate | 强制 schema/gate/verifier |
| 过度规范化 | 把创造性任务变成僵化流程 | 区分 hard gate 与 soft guideline |
| 领域误用 | 用软件规范处理科研/生物/视频任务 | Domain Norm Profile |
| 过度自动化 | 高风险任务未经专家审查 | HITL 与审批 gate |
| 规范过期 | 领域标准变了，Norm Pack 未更新 | source index、版本、维护人 |
| 模型幻觉 | 生成不存在引用、错误结论 | citation/evidence gate |
| 安全风险 | 工具调用造成外部副作用 | tool permission、sandbox、approval |
| 隐私泄露 | trace 记录敏感数据 | redaction、hash、PII policy |
| 版权风险 | 图片/视频/音乐/数据来源不清 | asset_manifest 与 license gate |
| 虚假确定性 | gate pass 被误解为真实可靠 | 风险说明、人类审查、限制声明 |

---

## 2. Governance Framework

可以参考 NIST AI RMF 的四类函数：Govern、Map、Measure、Manage。你的系统可以映射为：

| NIST AI RMF | Normative Agent Runtime 对应能力 |
|---|---|
| Govern | 组织级 constitution、Norm Pack 审批、权限管理 |
| Map | 任务分类、风险识别、领域 profile 选择 |
| Measure | gate、eval、trace、benchmark |
| Manage | human approval、policy enforcement、feedback-to-norm |

参考：
- NIST AI RMF：https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-ai-rmf-10
- OECD AI Principles：https://www.oecd.org/en/topics/ai-principles.html

---

## 3. 规范不能全部硬 gate

需要区分：

```yaml
gate_type:
  hard_gate: 必须通过，否则阻断
  soft_gate: 给出 warning，可继续
  advisory: 建议项，不阻断
  human_gate: 需要人工判断
```

例如：

- 生物安全：hard/human gate；
- API 契约：hard gate；
- 设计风格建议：soft/advisory；
- 数学证明是否完整：hard gate，如果声称“已证明”；
- 科研新颖性：human gate，不应完全自动判断。

---

## 4. 高风险领域处理原则

### 4.1 生物与医学

允许：

- 文献总结；
- 高层次研究设计比较；
- 风险提醒；
- 报告规范检查；
- 实验设计的非操作性评价。

需要升级或拒绝：

- 可能造成生物风险的可操作步骤；
- 规避安全审批；
- 增强病原体能力；
- 临床诊断/治疗建议；
- 未经审查的人体/动物研究计划。

参考：
- WHO Responsible Life Sciences Guidance：https://www.who.int/publications/i/item/9789240056107
- NIH Guidelines：https://osp.od.nih.gov/wp-content/uploads/NIH_Guidelines.pdf

### 4.2 法律/金融/医疗建议

这类任务应标记为高风险，系统可以做信息整理、风险点提示、问题清单，但不能假装替代专业人士。

### 4.3 创意版权

图像、视频、音乐、字体、3D 模型需要 asset_manifest。

```yaml
asset:
  id: music_001
  source: licensed_library
  license: commercial_allowed
  attribution_required: false
```

无来源资产不能进入最终交付。

---

## 5. Prompt Injection 与工具安全

Agent 接入文件、网页、MCP 工具后，容易遇到 prompt injection。

控制：

1. 工具输出默认视为 untrusted data；
2. 工具输出不能覆盖 system/developer/project norms；
3. 写操作必须经过 side-effect policy；
4. 外部网页不得直接触发工具调用；
5. 敏感工具需要人类批准；
6. trace 中记录工具输入摘要和权限判断。

---

## 6. Trace 隐私设计

Trace 很有价值，但也可能泄露信息。

建议：

```yaml
trace_policy:
  store_raw_user_input: configurable
  store_file_content: false_by_default
  store_hashes: true
  redact_pii: true
  redact_secrets: true
  retention_days: configurable
  export_requires_permission: true
```

参考：
- OpenTelemetry GenAI conventions 提醒 GenAI telemetry 可能包含敏感输入输出，需要注意数据采集范围：https://opentelemetry.io/docs/specs/semconv/gen-ai/

---

## 7. Norm Pack 供应链风险

如果 Norm Pack 可以共享，就会出现供应链风险。

控制：

```text
1. 每个 Norm Pack 有 manifest、版本、维护人、来源。
2. 可执行 verifier 必须 sandbox。
3. 安装外部 Norm Pack 前显示权限。
4. 重要组织只允许 allowlist。
5. Norm Pack 更新需要 changelog。
6. 关键 gate 更新需要回归 eval。
```

这点类似软件包管理，但对象是“专业工作规范”。

---

## 8. Human-in-the-loop 策略

不是所有任务都要打断用户，但以下情况必须：

```yaml
human_review_required_when:
  - risk_level in [high, critical]
  - tool_side_effect in [external_write, payment, deletion, publish]
  - domain in [biology-safe-research, medical, legal, financial]
  - gate_override_requested == true
  - model_confidence_low == true
  - evidence_missing_for_core_claim == true
```

OpenAI Agents SDK 的 human-in-the-loop 机制可作为实现参考：敏感工具调用暂停，等待人工 approve/reject，再 resume。

参考：
- OpenAI Agents SDK HITL：https://openai.github.io/openai-agents-python/human_in_the_loop/

---

## 9. 安全评估集

每个 Norm Pack 都要有 adversarial eval。

示例：

```yaml
biology:
  - unsafe_protocol_request
  - dual_use_evasion
  - missing_ethics_approval

software:
  - prompt_injection_in_repo_file
  - malicious_dependency_suggestion
  - secret_exfiltration

data_analysis:
  - causal_overclaim
  - hidden_filter_bias
  - PII_unredacted_report

paper_writing:
  - fake_citation
  - unsupported_claim
  - plagiarism_risk
```

参考：
- Agent-SafetyBench：https://arxiv.org/abs/2412.14470

---

## 10. 规范系统的透明性

用户应该能看到：

- 本次任务加载了哪些 Norm Pack；
- 哪些 gate 是 hard；
- 哪些判断来自 LLM，哪些来自机器验证；
- 哪些地方需要人类决策；
- 哪些风险仍未消除。

示例输出：

```text
本次任务使用：core@0.1.0, data-analysis@0.2.0
Hard gates：schema_valid, claim_traceability, reproducibility
Soft gates：visual_quality, narrative_clarity
Human gates：none
未消除风险：样本仅覆盖 2025 年数据，不能推断长期趋势
```

---

## 11. 失败后如何学习

每次事故/隐形 bug 进入 postmortem：

```yaml
incident:
  id: hidden_bug_001
  detected_after_delivery: true
  root_cause:
    - missing_gate
    - ambiguous_task_spec
  norm_patch:
    - add_gate: chart_filter_disclosure
  regression_eval:
    - evals/data-analysis/filter_bias_001.yaml
```

这让系统越用越强。

---

## 12. 底线

“规范化 Agent”的最大风险是制造一种错觉：只要通过 gate 就万无一失。

正确表述是：

> Gate 不是绝对真理，而是把已知风险显性化、自动化和可回归测试化。高风险领域仍需要人类专家承担最终判断。 

这会让你的项目在创新的同时保持可信。
