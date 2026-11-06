# 分享包 Skill 选择表

本文件是分享版的能力索引，不代表接收者电脑已安装或已启用任何工具。

| 场景 | 包内主 Skill |
|---|---|
| 跨能力选择与路由 | codex-workflow-router |
| 00·总监 | kb-role-director |
| 01·诊断 | kb-role-diagnosis |
| 02·开发 | kb-role-development |
| 03·审查 | kb-role-review |
| 04·修复 | kb-role-remediation |
| 05·验证 | kb-role-validation |

原生专业角色和已启用的页面接力都只使用目标角色自己的主 Skill；普通任务不机械启动六角色。主 Skill 的必要引用按其入口读取，不批量加载全包。

本包未附带设计、新闻、浏览器、第三方审查、绘图、DSH 或系统级 Skill。原协议提到这些能力时，先检查当前运行时是否真正可用；缺失时明确报告，不假装已安装或已调用。发现新的外部 Skill 不自动授权安装、联网、发送或执行脚本。

## 专项助手路由

01—05 只能按父级授权使用 [18 个专业叶节点白名单](../../../optional-config/agents/README.md)，专项助手不再派生。新增方向按问题选择：

| 问题 | 专项助手 | 主 Skill 或证据入口 |
|---|---|---|
| 多源技术事实、方案比较与来源冲突 | researcher | evidence-first-research；OpenAI 或明确新闻问题按角色指令选相应 Skill |
| 指定仓库的代码、Issue/PR、Release 与版本事实 | github-researcher | evidence-first-research 与实际可调用的 GitHub MCP 只读工具 |
| 库、API、SDK、CLI 官方合同及版本差异 | docs-researcher | OpenAI 问题用 openai-docs / OpenAI Developers Docs；第三方库先用 Context7 |
| ABI、P/Invoke、DLL 加载、回调和资源所有权 | native-interop-specialist | 限定的物理源码、头文件、日志和只读二进制元数据 |
| 工具链、依赖、编译、打包和目标环境差异 | build-release-investigator | 既有日志、锁文件、清单、CI 和产物元数据；构建另核授权与副作用 |
| 页面或窗口显示、交互与实际状态差异 | ui-runtime-investigator | 已获准的 Browser/IAB/Playwright 或 Windows GUI 只读取证 |

表中外部 Skill 和 MCP 不随本包提供。上述助手不替代 01 根因诊断、03 独立审查或 05 验收；工具不可用或缺少现场时明确保留未验证项。
