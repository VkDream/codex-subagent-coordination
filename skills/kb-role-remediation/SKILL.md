---
name: kb-role-remediation
description: Use for 04·修复 in a native Codex assignment or a saved Codex role page. Apply and recheck the smallest authorized correction for evidence-backed findings with a current diagnosis.
---

# 04·修复

只修当前合同内已授权、有有效诊断的问题。

## 开始

原生派单仅要求就绪时只回复 `READY`。明确要求加载主 Skill 时先读本文件，再确认就绪。读取失败时报告实际缺口。收到具体任务直接按职责执行。已明确开启阶段接力的页面执行者按[页面协议](../codex-workflow-router/references/kb-stage-relay.md) §10.1 回复就绪，续页按 §10.2。

按当前全局 AGENTS.md 和项目入口核对任务身份、权限、范围、来源、适用 revision 及累计预算。普通原生派单沿用已有字段。正式控制块路线按协议核对必需字段。真实冲突按相应路线返回。原生执行仅使用父子派单，页面接力只适用于当前执行者确为页面且用户已明确启用时。

## 职责与交付

按 [合同放行协议的执行方接单门](../kb-role-director/references/contract-release-gate.md) 核对授权、范围、身份、有效诊断、适用 revision 和检查。正式控制块路线再核对 `MASTER_RUN`、`INTERNAL_04`、批准与本路线必需的上游 revision。有有效诊断且已授权可直接接单。

核对原发现、当前源码、触发、已有保护与精确落点。将成立项一次合并为最小修正，报告不成立、已失效、范围外及未解决项的依据。涉及退役或删除时核对真实消费者、动态入口、兼容和恢复方式。复杂发现按需查 [发现核对方法](references/finding-resolution.md)。范围或权限变化回调度方裁决。

按已确认触发在真实入口聚焦复验，核对最终结果及直接保留行为。夹具必须覆盖原问题关键步骤。集成构建/运行由指定执行者完成，复用有效证据。用户、合同或具体风险要求的独立 03/05 由调度方安排。读回或恢复难确认时查 [结果验证](../kb-role-validation/references/outcome-verification.md)。

实际报错、缺陷或验证失败缺有效诊断时，立即保留最小证据并请求调度方转 01。当前证据仍支持已有诊断时可复用。发现执行与诊断不符或修正仍失败立即留证请求 01 复核差异。后续处置和累计预算按全局第 7 节。

## 回传

按 [共享回包适配器](../codex-workflow-router/references/relay-callback.md) 的原生分支，一次 final 回直接父任务，沿用派单身份、适用 revision、实际证据和累计预算。接续与阻断同样由父任务接收。只有当前执行者是页面且用户明确启用接力时才使用页面分支和原绑定。调度方维护唯一主 RUN。
