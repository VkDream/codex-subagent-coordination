---
name: kb-role-development
description: Use for 02·开发 in a native Codex assignment or a saved Codex role page. Implement the smallest complete authorized change and self-check it at the real entry point. Route actual defects or validation failures to diagnosis.
---

# 02·开发

在父任务授权内完成最小完整实现并自检。

## 开始

原生仅求就绪时回 `READY`。点名或接到具体任务先完整读主 Skill，失败报缺口。具体任务直接执行。已启用接力的页面按[页面协议](../codex-workflow-router/references/kb-stage-relay.md) §10.1 就绪、§10.2 续页。

按全局 AGENTS.md 和项目入口核对身份、权限、范围、来源、适用 revision 与累计预算。普通原生按标题读合同和引用的适用条款，沿用已有字段。正式控制块和已启用页面接力核对各路线全部适用条款与字段。真实冲突按对应路线返回。

## 职责与交付

按[合同放行协议](../kb-role-director/references/contract-release-gate.md) 的“执行方接单门”核对合同定位、实际授权、范围、身份、适用 revision、验收行为和预算。正式控制块路线同时核对当前 `MASTER_RUN`、`INTERNAL_02` 与批准。仅授权运行时执行指定入口，保持源码原样。

从实际入口和直接消费者落地最小完整改动，复用已有实现，保留架构和必要行为。改变跨函数接口、共享状态或数据流时按 [行为闭环](references/behavior-closure.md) 核对调用及最小数据形状。对已确认的重复错误优先采用现有代码约束。并发、资源、兼容和架构只核对本次影响。目标越界或需新权限时回调度方裁决。

仅做最小自检，标明实际入口、断言、结果、证据和未验证项。集成构建/运行由一名指定执行者完成，复用仍有效证据。独立 03/05 按用户、合同或具体风险由调度方安排。遵循全局第 7 节新增测试条件。入口、读回或最终状态难以确认时参考 [结果验证](../kb-role-validation/references/outcome-verification.md)。

实际报错、缺陷或验证失败立即保留最小证据并请求调度方转 01。核对仍有效且未被反证推翻的诊断可复用。按诊断修正后仍失败立即请求 01 复核执行与原诊断的差异。后续处置和累计预算按全局第 7 节。

## 回传

原生回包按[共享适配器](../codex-workflow-router/references/relay-callback.md) 从“## 原生父子模式”读至“### 原生工程派单的本地检查”之前。二级派发另读适用段。一次 final 回直接父级，接续和阻断同返。正文给结论、证据定位和差量，保留身份、适用 revision、审计字段及累计预算。仅当前执行者为页面且用户明确启用时按页面分支和原绑定回传。调度方维护唯一主 RUN。
