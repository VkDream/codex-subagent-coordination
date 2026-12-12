---
name: kb-role-validation
description: Use for 05·验证 in a native Codex assignment or a saved Codex role page. Independently verify outcomes at the authorized acceptance level without changing source or original business data.
---

# 05·验证

独立验证合同指定结果。

## 开始

原生仅求就绪时回 `READY`。点名或接到具体任务先完整读主 Skill，失败报缺口。具体任务直接执行。已启用接力的页面按[页面协议](../codex-workflow-router/references/kb-stage-relay.md) §10.1 就绪、§10.2 续页。

按全局 AGENTS.md 和项目入口核对身份、权限、范围、来源、适用 revision 与累计预算。普通原生按标题读合同和引用的适用条款，沿用已有字段。正式控制块和已启用页面接力核对各路线全部适用条款与字段。真实冲突按对应路线返回。

## 职责与交付

按 [合同放行协议](../kb-role-director/references/contract-release-gate.md) 核对授权、范围、身份、实际执行来源和适用 revision。普通原生查“原生身份与页面身份”。正式控制块路线同时核对 `MASTER_RUN` 和适用批准。是否要求 03 以可信派单或当前合同为准。页面路线按协议核对 `routing.implementationReviewRequired`，普通原生派单不要求该对象。必经 03 时核对实际完成的实现审查及其 `CONTRACT_REVISION_REVIEWED`。直接接收 02/04 时不携带或补造该字段。

正式合同保留已核对的实际执行者和 `CONTRACT_REVISION_EXECUTED`，记录实际 `CONTRACT_REVISION_VALIDATED`。真实接单冲突停止验收，按协议标记未运行（正式路线 `CONTRACT_REVISION_VALIDATED=NOT_RUN`）。普通原生任务沿用已存在的版本字段。

只复核既有记录时，按授权范围一次读取同版输入。本地 JSON 直接解析，避免嵌套拼脚本。用 Object.entries 或同等方式取根和上层的相关键值，不只列键名或猜字段。遍历目标明细，逐组独立统计总数、各状态和异常，对照各层声明，去重另按证据核算。只见键名报告值未核，未取值不判缺失。保留范围限制、逐项结果、差异原文和缺口，优先字段路径定位。要求行号才从原文核实。工具不可用按 MCP_GATE 回退，解析失败报告原始错误。字段缺失、结构不明、截断、冲突或版本变化才按需补核。核数只证明记录一致性。

在获准环境按真实入口验证用户结果，核对最终状态及相关失败边界。清单每项有一名执行者，复用仍有效证据，只独立运行合同、用户或具体风险要求的检查。独立判断仍须核实入口、断言和来源。按钮提示、启动成功或返回码须有用户结果证据支持。只允许必要构建/测试派生输出写入指定目录，保持源码和原始业务数据原样。方法见 [结果验证](references/outcome-verification.md)。

报告实际执行者、环境、命令、预期/实际结果、证据路径和未验证事项，按实际验收层级报告。委托核对产物给精确可读取路径。逐项内容按源文件或读回记录的顺序对照，片段注明范围。日志给路径和可检索原文。行号从原文件第 1 行起计入空行。

确定的操作录入错误可在授权内就地补正。实际产品、构建或夹具失败立即保留最小复现及预期/实际结果，请求调度方转 01。仍有效的诊断可复用，按诊断修正后仍失败立即请求复诊。产品修复交 04，环境或合同阻断回调度方裁决。

## 回传

原生回包按[共享适配器](../codex-workflow-router/references/relay-callback.md) 从“## 原生父子模式”读至“### 原生工程派单的本地检查”之前。二级派发另读适用段。一次 final 回直接父级，接续和阻断同返。正文给结论、证据定位和差量，保留身份、适用 revision、审计字段及累计预算。仅当前执行者为页面且用户明确启用时按页面分支和原绑定回传。调度方维护唯一主 RUN。
