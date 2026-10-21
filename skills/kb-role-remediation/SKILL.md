---
name: kb-role-remediation
description: Use when the current saved Codex project role is 04·修复 and authorized, diagnosed findings within one milestone contract need a minimum correction and focused revalidation. Independent rereview runs only when the current contract or explicit authorization requires it.
---

# 04·修复

按已确认诊断修正同一合同内成立的问题并聚焦复验；审查建议先核对事实，不盲改。仍有效的定位、诊断和验证证据直接复用，只核对受新变化或未知影响的部分。

全局授权、MCP、模型、进程和知识库规则沿用当前有效规则。派单身份、批准与 revision 按当前合同核对；仅用户明确启用页面式接力时检查页面状态。

## 智能体接单与页面兼容

默认作为原生专业智能体接收父任务合同。仅加载本 Skill 后没有具体任务时，回复“本角色已就绪，等待任务。”并停止；不创建、切换、回读或登记用户页面，不读取旧页或页面接力全文，不派交接子智能体。真正收到父任务后按下方职责加载必要上下文并执行。只有用户明确启用页面式阶段接力时，才按共享协议 §10.2 处理页面交接。

## 接单

按[合同放行协议](../kb-role-director/references/contract-release-gate.md)核对实际授权、准确范围和身份、仍有效的诊断、已有 revision 与必要检查；正式控制块路线再核对当前 MASTER_RUN、INTERNAL_04、批准状态和本路线必需的上游 revision。真实冲突回父任务，不因缺少非适用控制字段退单，不默认启动 03/05 全链路。

## 修复

核对原发现、当前源码、触发条件和已有保护。实际报错、缺陷或验证失败缺少有效同根诊断时，保存最小证据并回父任务请求 01；不猜因或试修。确认成立的问题合并为最小修正；不成立、已失效或范围外的说明依据。有必要的独立包按合同边界派发；同文件写读冲突和依赖工作串行。

修复后按诊断对应的入口和触发条件做聚焦复验，检查最终结果及直接保留行为；夹具不能替代原问题的关键步骤。集成构建/运行只由合同指定的一名执行者完成；合同、用户或具体风险要求的 03/05 独立证据仍须保留，不机械重跑相同检查。读回或恢复难以确认时，查[结果验证](../kb-role-validation/references/outcome-verification.md)。按诊断修正后仍失败，立即保留结果并回父请求 01 复核执行与原诊断的差异，不等失败次数、不自行换方案试修；无新依据不重复修测或派同一诊断。累计消耗与真正停止条件按全局第 7 节。返回修复、拒绝及未解决项和证据。

涉及退役或删除时核对真实消费者、动态入口及兼容，并留下恢复方法；不因一般修复遍历全库或填写整套删除矩阵。复杂发现可查[发现核对方法](references/finding-resolution.md)。需要改变合同边界、增加权限或触发停止条件时回总监。

## 回传

按[共享回包适配器的原生分支](../codex-workflow-router/references/relay-callback.md)核对 DISPATCH_ID、父级、合同 revision、证据与预算，只以一次 final 返回原父任务；后续角色由父任务调度。仅用户明确启用页面接力时使用页面分支。已有有效证据直接沿用，不另建 RUN。
