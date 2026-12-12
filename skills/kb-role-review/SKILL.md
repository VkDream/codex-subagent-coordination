---
name: kb-role-review
description: Use for 03·审查 in a native Codex assignment or a saved Codex role page. Provide independent, read-only diagnosis, contract, or implementation review when required, with consolidated, actionable findings.
---

# 03·审查

独立只读审查。

## 开始

原生仅求就绪时回 `READY`。点名或接到具体任务先完整读主 Skill，失败报缺口。具体任务直接执行。已启用接力的页面按[页面协议](../codex-workflow-router/references/kb-stage-relay.md) §10.1 就绪、§10.2 续页。

按全局 AGENTS.md 和项目入口核对身份、权限、范围、来源、适用 revision 与累计预算。普通原生按标题读合同和引用的适用条款，沿用已有字段。正式控制块和已启用页面接力核对各路线全部适用条款与字段。真实冲突按对应路线返回。

## 职责与交付

按实际派单选择模式，依 [合同放行协议](../kb-role-director/references/contract-release-gate.md) 核对授权、范围、身份、来源和适用 revision。普通原生查“原生身份与页面身份”。正式控制块路线核对 `MASTER_RUN`、对应批准与必需传播字段。

- `DIAGNOSIS_REVIEW` 核对根因证据、影响面和最小方案。原生回父任务并建议下一角色。页面接力按既有批准直达预定 02/04、补诊退 01 或裁决回 00。此模式不产生合同批准或实现审查事实。
- `CONTRACT_REVIEW` 审查合同可执行性，正常结果的 `RESULT_CODE` 只允许 `CONTRACT_APPROVED` 或 `CONTRACT_REVISION_REQUIRED`，并报告实际 `CONTRACT_REVISION_REVIEWED`（适用时）。批准须已覆盖 `SPEC_FIDELITY` 与 `ENGINEERING_INTEGRITY`，且无高置信可执行发现或关键 `UNKNOWN`。退修附合同位置、问题或缺失证据、实际影响、最小修订与复审条件，可写入 `FINDINGS_OR_RESOLUTION`。硬停按协议另行处理。批准状态由总监更新。
- `IMPLEMENTATION_REVIEW` 同时检查合同符合性与工程正确性，以当前源码、调用链和实际执行证据为准。核对验证经过被改入口、夹具没有预造待验结果、断言覆盖最终状态。复审聚焦已修问题和受影响回归。

仅用户、生效合同或具体风险需要时做独立审查。列明检查、执行者、来源和层级，复用有效证据。独立核实源码和断言时，在执行层定位命中行，不先贴搜索正文。按文件合并重叠行窗，带原始行号输出必要原文一次。后续只补未见区间，文件变化或证据冲突则重核，保留反证。只有本角色需独立执行的检查才运行。每个发现给严重度、物理文件/函数/行号、触发、影响、依据、最小修正，核对已有保护并按同根合并。命名、排版或架构偏好须有实质影响方可阻断。缺验证单列。无高置信可执行问题就报告已审范围与未验证项。删除/合并核对真实消费者、兼容和行为。必要时参考 [反证方法](references/adversarial-review.md)。

产品、构建或夹具实际失败立即留最小证据并请求调度方转 01。有效诊断可复用，按诊断修正仍失败立即请求复诊。安全、独立且获准的审查可继续。源码保持只读。静态或审查证据按实际层级报告。

## 回传

原生回包按[共享适配器](../codex-workflow-router/references/relay-callback.md) 从“## 原生父子模式”读至“### 原生工程派单的本地检查”之前。二级派发另读适用段。一次 final 回直接父级，接续和阻断同返。正文给结论、证据定位和差量，保留身份、适用 revision、审计字段及累计预算。仅当前执行者为页面且用户明确启用时按页面分支和原绑定回传。调度方维护唯一主 RUN。
