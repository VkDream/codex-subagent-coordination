# 个性化子智能体配置

这里提供 27 份个人工作流参考角色：23 个专业角色和 4 个通用角色。模型、推理强度及 service_tier 是 TOML 预设，不保证目标客户端或账号可用；先核对当前工具支持和配置，不要整份覆盖现有设置。

00·总监由主任务承担。kb-01 至 kb-05 仅在父任务授权且运行时支持时，可派发下表所列的 18 个专项叶节点；所有叶节点不得继续派发。全树执行上限为 8 个，不含主任务，由主任务统一分配名额；当前合同或运行时更低时服从更低限制。

| 文件 | 类别 | 职责 | 模型 | 推理 | 子智能体 |
|---|---|---|---|---|---|
| [architecture-diagrammer.toml](architecture-diagrammer.toml) | 专业 | 依据源码和配置创建或维护可编辑架构图，标明来源、未知和验证层级 | gpt-6.1-sol | ultra | 叶节点 |
| [build-release-investigator.toml](build-release-investigator.toml) | 专业 | 构建与产物调查：定位MSBuild/NuGet/C++工具链、CI、打包与部署环境差异，优先读取既有日志 | gpt-6.1-sol | ultra | 叶节点 |
| [code-simplifier.toml](code-simplifier.toml) | 专业 | 核实消费者后精简冗余代码，保持行为并补必要注释 | gpt-6.1-sol | ultra | 叶节点 |
| [default.toml](default.toml) | 通用 | 处理清楚、独立、范围明确的通用子任务 | gpt-6-luna | max | 叶节点 |
| [doc-writer.toml](doc-writer.toml) | 专业 | 依据给定事实制作文档、汇报或表格，缺失数据标 UNKNOWN | gpt-6-luna | max | 叶节点 |
| [docs-researcher.toml](docs-researcher.toml) | 专业 | 官方文档核验：确认库、API、SDK和CLI的参数、版本差异、弃用及迁移要求，不实施代码改动 | gpt-6-luna | max | 叶节点 |
| [explorer.toml](explorer.toml) | 通用 | 限定范围的只读探索和证据复核 | gpt-6-luna | max | 叶节点 |
| [fe-designer.toml](fe-designer.toml) | 专业 | 前端页面、组件、交互、响应式与可访问性 | gpt-6.1-sol | ultra | 叶节点 |
| [github-researcher.toml](github-researcher.toml) | 专业 | GitHub仓库取证：定向检索源码、Issue、PR、Release及仓库数据，核对版本和证据；只读、不运行Git | gpt-6-luna | max | 叶节点 |
| [image-analyst.toml](image-analyst.toml) | 专业 | 图像只读取证：截图、设备照片、条码和表格 | gpt-6-luna | max | 叶节点 |
| [kb-01-diagnosis.toml](kb-01-diagnosis.toml) | 专业 | 01 诊断：只读定位根因并给出最小修复方案 | gpt-6.1-sol | ultra | 可派白名单助手 |
| [kb-02-development.toml](kb-02-development.toml) | 专业 | 02 开发：完成授权范围内的最小实现与聚焦自检 | gpt-6.1-sol | ultra | 可派白名单助手 |
| [kb-03-review.toml](kb-03-review.toml) | 专业 | 03 审查：独立只读核对诊断、合同或实现 | gpt-6-astra | ultra | 可派白名单助手 |
| [kb-04-remediation.toml](kb-04-remediation.toml) | 专业 | 04 修复：按已确认诊断做最小修正和聚焦复验 | gpt-6.1-sol | ultra | 可派白名单助手 |
| [kb-05-validation.toml](kb-05-validation.toml) | 专业 | 05 验证：运行合同授权的验收检查，不改源码 | gpt-6-luna | max | 可派白名单助手 |
| [log-forensics.toml](log-forensics.toml) | 专业 | 日志时间线、异常签名和候选因果链取证 | gpt-6.1-sol | ultra | 叶节点 |
| [luna-worker.toml](luna-worker.toml) | 通用 | 清楚、重复、适合并行的 Codex 子任务 | gpt-6-luna | max | 叶节点 |
| [mini-coder.toml](mini-coder.toml) | 专业 | 有界的小范围脚本、代码修正和聚焦验证 | gpt-6-luna | max | 叶节点 |
| [native-interop-specialist.toml](native-interop-specialist.toml) | 专业 | 托管与本机互操作取证：核对ABI、P/Invoke、DLL加载、回调、线程和资源所有权，只读返回专业证据 | gpt-6.1-sol | ultra | 叶节点 |
| [night-guard.toml](night-guard.toml) | 专业 | 按明确观察窗口只读检查状态并报告变化 | gpt-6-luna | max | 叶节点 |
| [researcher.toml](researcher.toml) | 专业 | 专题技术调研：核验多源事实、比较方案、解释证据冲突，输出有来源的结论与未知项 | gpt-6-luna | max | 叶节点 |
| [run-trace-auditor.toml](run-trace-auditor.toml) | 专业 | 核对合同、RUN、变更与验证记录的证据闭合 | gpt-6.1-sol | ultra | 叶节点 |
| [spc-data-analyst.toml](spc-data-analyst.toml) | 专业 | SPC/质量数据质量、分布、趋势、Pareto 与控制图分析 | gpt-6-luna | max | 叶节点 |
| [ui-runtime-investigator.toml](ui-runtime-investigator.toml) | 专业 | 界面运行取证：在获准页面复现显示和交互问题，采集DOM、截图、console、network和状态差异 | gpt-6.1-sol | ultra | 叶节点 |
| [worker.toml](worker.toml) | 通用 | 边界清楚、可并行且写入范围互不重叠的任务 | gpt-6-luna | max | 叶节点 |
| [wpf-designer.toml](wpf-designer.toml) | 专业 | 按现有工程栈设计和实现 WPF 界面 | gpt-6.1-sol | ultra | 叶节点 |
| [x-topic-scout.toml](x-topic-scout.toml) | 专业 | 核验技术选题并提供带来源的草稿，不发布 | gpt-6-luna | max | 叶节点 |

白名单叶节点为 doc-writer、fe-designer、image-analyst、log-forensics、mini-coder、night-guard、run-trace-auditor、spc-data-analyst、wpf-designer、x-topic-scout、architecture-diagrammer、code-simplifier、researcher、github-researcher、docs-researcher、native-interop-specialist、build-release-investigator、ui-runtime-investigator。01—05 不彼此派发，也不使用 default、worker、explorer、luna-worker 或新建用户页面绕过白名单。

角色预设分组如下：kb-01、kb-02、kb-04、fe-designer、log-forensics、run-trace-auditor、wpf-designer、architecture-diagrammer、code-simplifier、native-interop-specialist、build-release-investigator 和 ui-runtime-investigator 为 GPT-6.1 Sol / ultra；kb-03 为 GPT-6 Astra / ultra；其余专业角色及 4 个通用角色为 GPT-6 Luna / max。所有 TOML 的 service_tier 预设为 default。

模型、推理强度和服务层预设不等于运行证据。配置文件存在或 enabled 状态不能证明角色已加载；分别核对实际运行态。未暴露实际模型、推理强度或服务层时标为 UNKNOWN，不从主任务配置推断。固定 default 预设下，服务层未暴露且无相反证据时可继续并记录 SERVICE_TIER_ACTUAL=UNKNOWN；明确冲突、角色不可用或遭拒绝时报告 SUBAGENT_TIER_BLOCKED，不静默换模型、降低推理或回退 Fast。

架构图角色需要另行可用的 Archify Skill；它不属于本包列出的七个主 Skill，需单独安装并确认可用。代码精简工作遵循 code-simplifier.toml 中的角色指令。
