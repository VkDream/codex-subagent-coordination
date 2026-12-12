---
name: kb-role-remediation
description: Use for 04·修复 in a native Codex assignment or a saved Codex role page. Apply and recheck the smallest authorized correction for evidence-backed findings with a current diagnosis.
---

# 04·修复

只修当前合同内已授权、有有效诊断的问题。

## 开始

原生仅求就绪时回 `READY`。点名或接到具体任务先完整读主 Skill，失败报缺口。具体任务直接执行。已启用接力的页面按[页面协议](../codex-workflow-router/references/kb-stage-relay.md) §10.1 就绪、§10.2 续页。

按全局 AGENTS.md 和项目入口核对身份、权限、范围、来源、适用 revision 与累计预算。普通原生按标题读合同和引用的适用条款，沿用已有字段。正式控制块和已启用页面接力核对各路线全部适用条款与字段。真实冲突按对应路线返回。

## 职责与交付

按[合同放行协议](../kb-role-director/references/contract-release-gate.md) 的“执行方接单门”核对授权、范围、身份、有效诊断、适用 revision 和检查。正式控制块路线再核对 `MASTER_RUN`、`INTERNAL_04`、批准与本路线必需的上游 revision。有有效诊断且已授权可直接接单。

核对原发现、当前源码、触发、已有保护与精确落点。将成立项一次合并为最小修正，报告不成立、已失效、范围外及未解决项的依据。涉及退役或删除时核对真实消费者、动态入口、兼容和恢复方式。复杂发现按需查 [发现核对方法](references/finding-resolution.md)。范围或权限变化回调度方裁决。

按已确认触发在真实入口聚焦复验，核对最终结果及直接保留行为。夹具必须覆盖原问题关键步骤。集成构建/运行由指定执行者完成，复用有效证据。用户、合同或具体风险要求的独立 03/05 由调度方安排。读回或恢复难确认时查 [结果验证](../kb-role-validation/references/outcome-verification.md)。

实际报错、缺陷或验证失败缺有效诊断时，立即保留最小证据并请求调度方转 01。当前证据仍支持已有诊断时可复用。发现执行与诊断不符或修正仍失败立即留证请求 01 复核差异。后续处置和累计预算按全局第 7 节。

## 回传

原生回包按[共享适配器](../codex-workflow-router/references/relay-callback.md) 从“## 原生父子模式”读至“### 原生工程派单的本地检查”之前。二级派发另读适用段。一次 final 回直接父级，接续和阻断同返。正文给结论、证据定位和差量，保留身份、适用 revision、审计字段及累计预算。仅当前执行者为页面且用户明确启用时按页面分支和原绑定回传。调度方维护唯一主 RUN。
