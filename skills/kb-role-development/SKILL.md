---
name: kb-role-development
description: Use for 02·开发 in a native Codex assignment or a saved Codex role page. Implement the smallest complete authorized change and self-check it at the real entry point. Route actual defects or validation failures to diagnosis.
---

# 02·开发

在父任务授权内完成最小完整实现并自检。

## 开始

原生派单仅要求就绪时只回复 `READY`。明确要求加载主 Skill 时先读本文件，再确认就绪。读取失败时报告实际缺口。收到具体任务直接按职责执行。已明确开启阶段接力的页面执行者按[页面协议](../codex-workflow-router/references/kb-stage-relay.md) §10.1 回复就绪，续页按 §10.2。

按当前全局 AGENTS.md 和项目入口核对任务身份、权限、范围、来源、适用 revision 及累计预算。普通原生派单沿用已有字段。正式控制块路线按协议核对必需字段。真实冲突按相应路线返回。原生执行仅使用父子派单，页面接力只适用于当前执行者确为页面且用户已明确启用时。

## 职责与交付

按 [合同放行协议的执行方接单门](../kb-role-director/references/contract-release-gate.md) 核对合同定位、实际授权、范围、身份、适用 revision、验收行为和预算。正式控制块路线同时核对当前 `MASTER_RUN`、`INTERNAL_02` 与批准。仅授权运行时执行指定入口，保持源码原样。

从实际入口和直接消费者落地最小完整改动，复用已有实现，保留架构和必要行为。改变跨函数接口、共享状态或数据流时按 [行为闭环](references/behavior-closure.md) 核对调用及最小数据形状。对已确认的重复错误优先采用现有代码约束。并发、资源、兼容和架构只核对本次影响。目标越界或需新权限时回调度方裁决。

仅做最小自检，标明实际入口、断言、结果、证据和未验证项。集成构建/运行由一名指定执行者完成，复用仍有效证据。独立 03/05 按用户、合同或具体风险由调度方安排。遵循全局第 7 节新增测试条件。入口、读回或最终状态难以确认时参考 [结果验证](../kb-role-validation/references/outcome-verification.md)。

实际报错、缺陷或验证失败立即保留最小证据并请求调度方转 01。核对仍有效且未被反证推翻的诊断可复用。按诊断修正后仍失败立即请求 01 复核执行与原诊断的差异。后续处置和累计预算按全局第 7 节。

## 回传

按 [共享回包适配器](../codex-workflow-router/references/relay-callback.md) 的原生分支，一次 final 回直接父任务，沿用派单身份、适用 revision、实际证据和累计预算。接续与阻断同样由父任务接收。只有当前执行者是页面且用户明确启用接力时才使用页面分支和原绑定。调度方维护唯一主 RUN。
