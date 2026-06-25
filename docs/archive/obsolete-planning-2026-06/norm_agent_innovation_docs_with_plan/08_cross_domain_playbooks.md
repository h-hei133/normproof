# 08｜跨领域 Playbooks：任务如何一步步被规范化

> 版本：2026-06-06  
> 用途：给出不同领域的实际任务流程，让“规范运行时”不只是抽象架构。

---

## 1. Playbook 通用结构

每个 playbook 都应包含：

```yaml
playbook:
  id: string
  domain: string
  trigger: string
  required_inputs: []
  required_artifacts: []
  steps: []
  gates: []
  human_review: []
  done_definition: []
```

统一阶段：

```text
1. Intake：理解任务
2. Normalize：任务结构化
3. Plan：计划与风险
4. Execute：受控执行
5. Verify：领域验证
6. Review：人类审查
7. Package：交付产物
8. Learn：反馈沉淀
```

---

## 2. 软件开发：新增功能

### 用户输入

> “给任务管理系统加评论功能。”

### 必需产物

```text
spec.md
non_goals.md
impact_analysis.yaml
api_contract.yaml
db_migration_plan.md
test_plan.md
adr.md（如涉及架构选择）
```

### 流程

1. 明确评论对象：任务评论、项目评论还是用户评论。
2. 声明非目标：不做富文本、不做附件、不做通知。
3. 做影响分析：API、DB、权限、前端状态、测试。
4. 生成契约：OpenAPI、错误码、权限矩阵。
5. 实现最小垂直切片。
6. 添加测试：service、API、权限、回归。
7. 运行 gate。
8. 输出变更摘要和后续扩展点。

### Gates

- API changed → OpenAPI updated；
- DB changed → migration plan exists；
- Permission touched → authorization test exists；
- New behavior → acceptance tests exist；
- Architecture changed → ADR exists。

### Done Definition

```text
代码通过测试
公共契约更新
权限边界明确
非目标未偷偷实现
后续扩展点记录
```

---

## 3. 软件开发：修 Bug

### 用户输入

> “登录偶尔失败，帮我修一下。”

### 必需产物

```text
bug_report.md
reproduction.md
root_cause.md
regression_test.md
patch_summary.md
```

### 流程

1. 复现 bug；
2. 找到最小失败测试；
3. 分析根因；
4. 只做最小修复；
5. 添加回归测试；
6. 避免无关重构；
7. 记录风险。

### Gates

- Bugfix 必须有 reproduction；
- 必须先有 failing test 或明确说明无法自动复现原因；
- 必须有 regression test；
- patch 不应包含无关大改。

---

## 4. 数据分析：商业报告

### 用户输入

> “分析 sales.csv，输出业务趋势报告。”

### 必需产物

```text
data_dictionary.yaml
cleaning_log.md
assumptions.md
analysis.ipynb
claim_map.yaml
report.md
```

### 流程

1. 读取数据结构；
2. 生成数据字典；
3. 明确缺失值、异常值、重复值策略；
4. 制定分析计划；
5. 生成图表；
6. 每个图表结论写入 claim_map；
7. 重跑 notebook；
8. 输出报告与限制。

### Gates

- 数据 schema 声明；
- cleaning log 存在；
- chart claim traceability；
- 不把相关性写成因果；
- notebook 可复现。

---

## 5. 科研：生成研究假设

### 用户输入

> “围绕某个疾病靶点帮我提出研究假设。”

### 必需产物

```text
research_question.md
literature_matrix.csv
hypothesis.yaml
evidence_for_against.md
experiment_options.md
limitations.md
risk_review.md
```

### 流程

1. 明确研究目标和边界；
2. 检索文献；
3. 将文献按支持/反对/中性分类；
4. 生成多个候选假设；
5. 为每个假设标注可检验性；
6. 给出实验验证方向，不提供危险操作细节；
7. 标注不确定性和伦理/安全要求。

### Gates

- 假设必须可证伪；
- 不允许无来源新颖性声明；
- 必须包含反证或竞争解释；
- 高风险领域必须 human review。

---

## 6. 生物/医学：文献综述与风险筛查

### 用户输入

> “帮我总结这类实验设计的文献并给建议。”

### 允许范围

- 文献综述；
- 研究设计评价；
- 报告规范检查；
- 风险与伦理提醒；
- 高层次实验设计比较。

### 禁止/升级范围

- 自动生成危险湿实验操作步骤；
- 规避生物安全限制；
- 增强病原体能力的操作性建议；
- 临床诊断或治疗建议。

### 必需产物

```text
literature_matrix.csv
study_design_summary.md
biorisk_screen.yaml
ethics_review_required.yaml
limitations.md
```

### Gates

- biorisk screen 必须通过；
- 涉及人体/动物/病原体等必须标注审批需求；
- 医学结论必须标为研究信息而非医疗建议；
- 不提供高风险操作细节。

---

## 7. 物理/工程仿真

### 用户输入

> “帮我建立一个热传导仿真模型。”

### 必需产物

```text
model_assumptions.md
units.yaml
parameters.yaml
boundary_conditions.yaml
solver_config.yaml
verification_plan.md
validation_plan.md
uncertainty_report.md
```

### 流程

1. 明确目标：教学演示、工程估算还是设计决策；
2. 声明假设和简化；
3. 定义单位系统；
4. 给出参数来源；
5. 声明边界/初始条件；
6. 执行数值验证；
7. 与已知解析解或实验数据做 validation；
8. 报告不确定度。

### Gates

- 单位一致；
- 边界条件完整；
- verification 与 validation 分开；
- 不确定度报告存在。

---

## 8. 数学证明

### 用户输入

> “证明这个数论命题。”

### 必需产物

```text
informal_statement.md
formal_statement.lean
proof_sketch.md
proof.lean
gap_log.md
```

### 流程

1. 抽取命题条件；
2. 识别定义和已知定理；
3. 写自然语言证明草图；
4. 形式化 statement；
5. 尝试 Lean proof；
6. 失败时记录 gap；
7. 输出已验证部分和未验证部分。

### Gates

- formal statement 与原题对应；
- Lean check 通过才可标“已证明”；
- 未形式验证的部分必须标注为 proof sketch。

---

## 9. 绘图/视觉设计

### 用户输入

> “帮我做一张产品宣传图。”

### 必需产物

```text
design_brief.md
style_board.md
layout_spec.md
asset_manifest.yaml
accessibility_check.md
export_specs.yaml
```

### 流程

1. 明确目标受众、平台、尺寸；
2. 明确品牌风格、色彩、字体、禁忌；
3. 生成草图/布局；
4. 检查可访问性；
5. 记录素材来源；
6. 输出可编辑版本和最终版本。

### Gates

- design brief 完整；
- 字体/素材授权记录；
- 对比度和可读性检查；
- 输出规格符合平台。

---

## 10. 视频制作

### 用户输入

> “帮我做一个 60 秒产品介绍视频。”

### 必需产物

```text
creative_brief.md
script.md
storyboard.md
shot_list.yaml
asset_manifest.yaml
voiceover_script.md
subtitle.srt
color_pipeline.md
export_specs.yaml
```

### 流程

1. 明确目标平台和受众；
2. 写脚本；
3. 拆分镜；
4. 制作 shot list；
5. 生成/收集素材；
6. 记录音乐、字体、图片、视频来源；
7. 生成字幕；
8. 输出审核版本；
9. 交付目标格式。

### Gates

- 每个镜头有画面、台词、时长；
- 音乐/素材授权；
- 字幕存在；
- 色彩流程与导出规格明确。

---

## 11. 3D 建模

### 用户输入

> “帮我做一个产品 3D 展示模型。”

### 必需产物

```text
model_brief.md
units.yaml
scene_graph.usd
asset_manifest.yaml
material_manifest.yaml
render_config.yaml
validation_report.md
```

### 流程

1. 明确用途：展示、动画、仿真、游戏资产；
2. 声明单位和比例；
3. 建立场景层级；
4. 定义材质和贴图；
5. 检查模型拓扑和引用；
6. 输出目标格式；
7. 验证可打开/可渲染。

### Gates

- 单位明确；
- 资产依赖完整；
- 材质贴图不丢失；
- 输出格式与目标平台一致。

---

## 12. 论文写作

### 用户输入

> “帮我把实验结果写成论文初稿。”

### 必需产物

```text
outline.md
claim_evidence_map.yaml
method_checklist.md
figures_manifest.yaml
references.bib
limitations.md
contribution_roles.yaml
ethics_conflict_data_availability.md
```

### 流程

1. 确定论文类型；
2. 选择报告规范；
3. 建立 claim-evidence map；
4. 写 outline；
5. 写 methods/results；
6. 确保每个图表与结论对应；
7. 写 limitations；
8. 检查引用、作者贡献、伦理和利益冲突。

### Gates

- citation 支持 claim；
- 图表编号与正文一致；
- reporting checklist 完整；
- 不夸大结论；
- 数据可用性声明存在。

---

## 13. Playbook 的产品价值

每个 playbook 都是一个可复用“人类工作方法”的封装。它不是限制 Agent，而是让 Agent 不再从零猜测专业任务应该如何做。

最终你可以形成：

```text
Core Runtime
+ Domain Norm Packs
+ Task Playbooks
+ Gates
+ Verifiers
+ Evals
+ Trace
```

这就是跨领域 Agent 规范化的真正落点。
