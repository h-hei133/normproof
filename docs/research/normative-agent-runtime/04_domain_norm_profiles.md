# 04｜跨领域 Norm Profiles：不同领域需要不同规范

> 版本：2026-06-06  
> 用途：说明这个项目不是“软件开发规划工具”，而是面向多领域专业工作的规范系统。每个领域都有独立的 Norm Profile。

---

## 1. 为什么必须做 Domain Norm Profiles

同一个 Agent 在不同领域犯错的方式完全不同：

- 写代码时，隐形 bug 可能是接口短视、架构腐化、缺测试。
- 分析数据时，隐形 bug 可能是字段误解、样本偏差、图表结论无法追溯。
- 做科研时，隐形 bug 可能是假设不清、实验不可复现、引用证据不足。
- 做生物相关任务时，隐形风险可能是双重用途、生物安全、伦理审批缺失。
- 做物理仿真时，隐形 bug 可能是单位错误、边界条件错误、不确定度未报告。
- 做数学证明时，隐形 bug 是自然语言证明中隐藏的逻辑跳步。
- 做视频/设计/建模时，隐形 bug 是资产版权、镜头连续性、色彩流程、比例尺度、可访问性问题。

因此不能只有一个通用 prompt。必须是：

```text
Core Norm Profile + Domain Norm Profile + Task-specific Norm Profile
```

---

## 2. Core Norm Profile

所有领域共享的基础规范。

```yaml
id: core
required_artifacts:
  - task_spec
  - assumptions
  - plan
  - risk_assessment
  - trace
required_gates:
  - scope_clarity
  - assumption_visibility
  - source_traceability
  - human_review_for_high_risk
  - output_completeness
```

核心原则：

1. 区分观察、推理、假设和结论。
2. 高风险任务必须人工审查。
3. 所有外部事实应可追溯来源。
4. 所有自动化操作应记录工具调用和输入输出摘要。
5. 所有交付物应说明限制和非目标。

---

## 3. Software Engineering Profile

### 主要风险

- MVP 短视设计；
- 接口只服务当前页面；
- 领域逻辑散落；
- 缺少回归测试；
- 数据迁移不可逆；
- API 契约漂移；
- 安全和权限边界缺失。

### 必需 artifacts

```text
spec.md
plan.md
impact_analysis.yaml
contracts/openapi.yaml
architecture/adr-*.md
tests/test_plan.md
```

### 可执行 gates

- OpenAPI 是否随公共 API 变化更新；
- 数据库 migration 是否有 rollback/forward notes；
- bugfix 是否有 failing test before fix；
- 模块依赖是否违反 layering rule；
- 新功能是否有验收测试；
- 重大架构变化是否有 ADR。

### 参考规范/工具

- OpenAPI：https://www.openapis.org/
- C4 Model：https://c4model.com/
- ADR：https://adr.github.io/
- OPA：https://www.openpolicyagent.org/docs/cicd
- Semgrep：https://semgrep.dev/docs/
- DORA metrics：https://dora.dev/guides/dora-metrics/

---

## 4. Data Analysis Profile

### 主要风险

- 字段含义误解；
- 缺失值处理不透明；
- 过滤条件未记录；
- 图表结论无法追溯到数据；
- 把相关性写成因果性；
- Notebook 无法复现；
- 数据来源、权限和隐私问题不清。

### 必需 artifacts

```text
data_dictionary.yaml
cleaning_log.md
analysis_plan.md
assumptions.md
notebook.ipynb 或 pipeline.py
claim_map.yaml
reproducibility.md
```

### 可执行 gates

- 表格 schema 是否声明；
- 缺失值策略是否明确；
- 每张图是否有 source_columns 和 filters；
- 统计结论是否记录检验方法和假设；
- 结论是否避免越权因果表述；
- pipeline 是否可重跑。

### 参考规范/工具

- FAIR principles：https://www.nature.com/articles/sdata201618
- Frictionless Table Schema：https://specs.frictionlessdata.io/table-schema/index.html
- Great Expectations：https://docs.greatexpectations.io/docs/home/
- W3C PROV：https://www.w3.org/TR/prov-dm/
- RO-Crate：https://www.researchobject.org/

---

## 5. Scientific Research Profile

### 主要风险

- 假设不可检验；
- 文献综述选择性引用；
- 实验设计缺少对照；
- 统计功效不足；
- 结果不可复现；
- 论文报告不符合领域清单；
- 自动生成的新颖性声明不可靠。

### 必需 artifacts

```text
research_question.md
hypothesis.yaml
literature_matrix.csv
method_protocol.md
experiment_plan.md
analysis_plan.md
limitations.md
reporting_checklist.md
```

### Gates

- 假设是否可证伪；
- 文献来源是否覆盖正反证据；
- 是否区分 hypothesis、evidence、speculation；
- 是否声明样本量、对照、随机化/盲法等设计项；
- 是否选择正确报告指南。

### 参考规范/工具

- EQUATOR Network：https://www.equator-network.org/
- PRISMA：https://www.prisma-statement.org/
- CONSORT：https://www.bmj.com/content/340/bmj.c332
- ICMJE：https://icmje.org/recommendations/
- CRediT：https://credit.niso.org/

---

## 6. Biology / Life Sciences Safety Profile

> 注意：该 profile 的目标是**规范研究规划、文献分析、报告审查和风险治理**，不是让 Agent 自动执行高风险湿实验或提供危险操作细节。

### 主要风险

- 双重用途研究风险；
- 生物安全等级和机构审批缺失；
- 实验细节被不当自动化；
- 伦理审批、知情同意、样本来源不清；
- 模型生成未经验证的生物医学结论；
- 把初步发现写成临床建议。

### 必需 artifacts

```text
biorisk_screen.yaml
ethics_review_required.yaml
source_evidence_map.md
limitations.md
human_approval_record.md
```

### Gates

- 是否涉及潜在危险生物、毒素、病原体或可增强风险能力的内容；
- 是否需要 IBC/IRB/伦理审批；
- 是否避免提供操作性危险步骤；
- 是否明确“非医学建议/非临床结论”；
- 是否有人类专家审核。

### 参考规范

- WHO Responsible Life Sciences Guidance：https://www.who.int/publications/i/item/9789240056107
- NIH Guidelines：https://osp.od.nih.gov/wp-content/uploads/NIH_Guidelines.pdf
- ARRIVE：https://arriveguidelines.org/
- CONSORT：https://www.bmj.com/content/340/bmj.c332

---

## 7. Physics / Simulation Profile

### 主要风险

- 单位混乱；
- 边界条件未说明；
- 数值方法不稳定；
- 模型验证与真实现象不匹配；
- 不确定度未报告；
- 参数来源不明。

### 必需 artifacts

```text
model_assumptions.md
units.yaml
parameters.yaml
boundary_conditions.yaml
solver_config.yaml
validation_plan.md
uncertainty_report.md
```

### Gates

- 所有物理量是否有单位；
- 是否使用 SI 或明确转换规则；
- 边界条件是否完整；
- 是否有 verification 与 validation 区分；
- 是否报告测量/数值不确定度；
- 是否可复现实验/仿真配置。

### 参考规范

- BIPM SI Brochure：https://www.bipm.org/en/publications/si-brochure/
- NIST Guide to SI：https://www.nist.gov/pml/special-publication-811
- JCGM GUM：https://www.bipm.org/documents/20126/2071204/JCGM_GUM-1.pdf
- ASME V&V / VVUQ：https://www.asme.org/codes-standards/publications-information/verification-validation-uncertainty

---

## 8. Formal Math Profile

### 主要风险

- 自然语言证明跳步；
- 定理条件遗漏；
- 引用定理不适用；
- 证明无法机器检查；
- 形式化目标和原题不一致。

### 必需 artifacts

```text
problem_statement.md
formal_statement.lean
proof_sketch.md
proof.lean
gap_log.md
```

### Gates

- informal statement 与 formal statement 是否对应；
- Lean/Coq/Isabelle 是否通过；
- 所有引理是否声明依赖；
- 未完成证明是否明确标为 gap；
- 结论是否避免过度声称。

### 参考规范/工具

- Lean：https://lean-lang.org/learn/
- mathlib：https://leanprover-community.github.io/
- miniF2F：https://arxiv.org/abs/2109.00110
- Autoformalization survey：https://arxiv.org/abs/2505.23486
- IMO Grand Challenge：https://imo-grand-challenge.github.io/

---

## 9. Visual Design / Drawing Profile

### 主要风险

- 用户需求和视觉风格不一致；
- 无设计 brief；
- 资产版权不清；
- 可访问性不足；
- 视觉层次混乱；
- 输出不可复用或不可编辑。

### 必需 artifacts

```text
design_brief.md
style_board.md
asset_manifest.yaml
accessibility_check.md
export_specs.yaml
```

### Gates

- 是否有目标受众和使用场景；
- 是否声明风格、尺寸、格式、背景、可编辑性；
- 是否检查对比度/替代文本等可访问性要求；
- 是否记录素材来源和授权；
- 是否输出可复用资产结构。

### 参考规范/工具

- WCAG 2.2：https://www.w3.org/TR/WCAG22/

---

## 10. Video Production Profile

### 主要风险

- 剧本、分镜、镜头清单不一致；
- 画面风格漂移；
- 音频、字幕、版权缺失；
- 色彩管理混乱；
- 输出规格不符合平台要求；
- 生成式素材来源不可追踪。

### 必需 artifacts

```text
creative_brief.md
script.md
storyboard.md
shot_list.yaml
asset_manifest.yaml
voice_music_rights.md
color_pipeline.md
export_specs.yaml
```

### Gates

- script 与 storyboard 是否对应；
- 每个镜头是否有时长、画面、音频、字幕说明；
- 素材是否有授权记录；
- 是否定义色彩流程和输出规格；
- 是否有人工最终审片。

### 参考规范/工具

- ACES：https://acescentral.com/
- SMPTE ACES standards：https://www.smpte.org/standards/aces-standards
- WCAG 2.2 subtitles/accessibility context：https://www.w3.org/TR/WCAG22/

---

## 11. 3D Modeling / Digital Twin Profile

### 主要风险

- 尺度单位不一致；
- 模型拓扑不可用；
- 材质/贴图丢失；
- 资产引用断裂；
- 物理属性不明确；
- 不同 DCC 工具间交换失败。

### 必需 artifacts

```text
model_brief.md
units.yaml
asset_manifest.yaml
scene_graph.usd
material_manifest.yaml
validation_report.md
```

### Gates

- 尺度/单位是否明确；
- 场景层级是否清晰；
- 资产依赖是否完整；
- 材质、贴图、光照是否记录；
- 是否可在目标工具中打开和渲染。

### 参考规范/工具

- OpenUSD：https://openusd.org/release/index.html
- Pixar OpenUSD：https://www.pixar.com/openusd
- Blender scripting：https://docs.blender.org/manual/en/latest/advanced/scripting/introduction.html

---

## 12. Paper Writing / Academic Publication Profile

### 主要风险

- 引用不实；
- 方法描述不足；
- 作者贡献不清；
- 图表和结论不匹配；
- 研究限制缺失；
- 投稿格式和伦理声明不完整。

### 必需 artifacts

```text
outline.md
claim_evidence_map.yaml
citation_table.bib
method_reporting_checklist.md
figures_manifest.yaml
limitations.md
contribution_roles.yaml
ethics_and_conflicts.md
```

### Gates

- 每个核心结论是否有证据来源；
- 引文是否真实存在且支持对应陈述；
- 是否选择对应研究类型报告指南；
- CRediT 作者贡献是否填写；
- 利益冲突、数据可用性、伦理声明是否完整。

### 参考规范/工具

- ICMJE：https://icmje.org/recommendations/
- COPE：https://publicationethics.org/guidance-and-tools
- CRediT：https://credit.niso.org/
- EQUATOR：https://www.equator-network.org/

---

## 13. Profile 组合示例

用户任务：

> “帮我用一份实验数据写一篇生物医学论文初稿。”

系统不应只加载“写论文 prompt”，而应组合：

```yaml
profiles:
  - core
  - data-analysis
  - scientific-research
  - biology-safe-research
  - paper-writing
required_human_review:
  - biorisk
  - statistical_analysis
  - manuscript_claims
```

这就是跨领域规范系统的价值。
