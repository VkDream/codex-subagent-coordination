# 共享回包生成与发送前校验

本适配器分别处理默认原生父子回包和用户明确启用的页面接力；先选择模式再使用对应分支，不改变真实授权、批准、单次回包与防重复要求。01–05 只在准备回包时加载。

## 原生父子模式（默认）

未明确启用页面接力时使用原生模式，不调用页面脚本，无需页面 UUID、RELAY_ID、活动页或 send_message_to_thread。普通子任务回包读到下一小节前即可。根任务与需要派发专项助手的父级另核下节适用项。

- 普通派单写目标、DISPATCH_ID、范围与授权、必要证据和检查、交付要求。直接父级与角色可用运行时确认，项目、里程碑、revision、批准和累计消耗沿用真实适用值，缺少非适用字段不退单。正式合同仍核对项目、里程碑、主 RUN、执行者、批准、结果分支和当前 revision。专项助手只能接更窄的授权。
- 角色只通过一次 final 返回直接父级。普通纯改写或资料齐全的直接判断已完成、派单明确限定输出格式且无需工程合同或交接胶囊时，正文只交指定内容，父级从原派单核对身份。以 DISPATCH_ID= 开头的派单首行即身份行，逐字作为 final 首行。第二行起写正文，不抄说明。工程回包保留角色、适用 revision、实际改动/证据/验证层级、未验证/阻断、累计修正次数与剩余预算、MCP_ROUTE、MCP_EVIDENCE、MCP_FALLBACK、PROCESS_OWNERSHIP、PROCESS_CLEANUP。每项用 键=值 写一次，允许同行，勿放在引用块或代码围栏中。未启动受管进程时后两项分别填 NONE 与 NOT_NEEDED。相同依据只写一次，每项保留结论和文件行号、记录键或命令结果。共用字段合写，勿复述派单或整段日志。关键原文、反证、限定格式、正式胶囊和检查点不裁剪。身份按原派单的具名字段核对，不从斜杠或位置猜填。没有实际 MCP 调用回执时填 MCP_EVIDENCE=NONE，工具清单只说明可见性。若正式回包仅归属已给材料、无需查询任何工具，三项依次填 NONE:NO_RELEVANT_MCP、NONE、NONE，不另造原因码。适用的执行/审查/验证 revision 和批准链沿用真实证据。可以建议 NEXT_ROLE，由父任务决定派发；不向同级角色或用户页面发送业务消息。
- 父任务核对实际工具来源、DISPATCH_ID、预期角色/项目/revision、权限、证据与预算，再统一收口。消费过、被取代、重复或错来源回包不能推进。实际失败需立即转 01 时可先向直接父级发一次最小调度通知（派单号、证据、所需动作），不计为 final。无通知通道则及时以 final 交回。最终结果不再复制发送。
- 硬停也只返回当前精确父级，保留真实原因和 UNKNOWN。父级无法确定时在当前回包说明未知，不猜页面、不广播。
- 长上下文接续先交检查点并停稳。守卫首行保持原样，第二行只能写 CONTINUATION_CHECKPOINT，第三行起须有非空检查点正文。父级保存目标、合同、已完成/未完成、文件/证据、权限、累计失败/剩余预算及资源清理状态，由父级确认旧实例已经停写，再以新 DISPATCH_ID 和 CONTINUES_DISPATCH_ID 派同角色实例，优先最小上下文、不复制完整历史。合同、主 RUN、授权和预算不重置；未暴露生命周期工具时不承诺旧实例已删除或名额已释放。
- 父级分别核对实例模型、推理、服务层和权限。运行值未暴露记 UNKNOWN，服务层未知且无冲突可继续。明确模型/档位不符、Fast、固定角色不可用或被拒绝时报 SUBAGENT_TIER_BLOCKED 并停该分支。原生角色继承父权限，区分派单只读与沙箱强制只读。强制隔离需要先核实入口，不能先执行受保护工作再验权限。

### 原生工程派单的本地检查

仅由根任务串行运行，命令相对本 Skill 的 scripts 目录，Python 3.11+。不要求用户操作，不新增聊天或主 RUN。纯就绪、限定正文格式的普通非工程请求不套身份模板。禁止落盘或本机无此入口时保留原有人工核对并记录未自动验证。

1. 派发前执行 python -B native_guard.py reserve ID ROLE /root/任务名。将输出的 dispatch_prefix 解码后原样放在派单开头，再接任务正文。每一层都要传完整指令，不能只传编号。发送前核实首行等于 final_header，纯文本、无前后缀，后接换行和非空业务正文。已有根 turn 用 --root-turn，限额更低用 --limit，授权只读用 --readonly，需要强制隔离时用 --isolate。普通任务仅有适用版本才传 --revision。正式路线另加 --formal --project 项目 --milestone 里程碑 --revision 版本。批准、权限与业务分支仍按正式合同人工核对。
2. 根任务从直接父级本次工具回执或父日志同一 turn 的 SubAgentActivity 取实例 ID，再用 codex_app/read_thread 精确查询该实例当前轮次（turnLimit=1、itemLimit=1、includeOutputs=false），核对派单与轮次对应。按实例 ID 定位本机 sessions 下的 rollout 文件。运行 python -B native_guard.py check ID 日志路径 --thread 实例ID --turn 轮次ID 绑定后才能验收。不得从待验日志或回包自报反填预期值。二级任务由直属父级向根任务申请，根任务以 --parent 上级派单号 登记完整子路径，根任务给出名额和完整 dispatch_prefix 后再派。业务结果只回直属父级。子任务完成后由直属父级通知根任务先核收子项，再核收父项。满额时等已派任务完成，不扩限。
3. 收到 final 后执行 python -B native_guard.py accept ID 日志路径。核实来源、回包首行、运行配置与终态，只消费一次。根任务仍需核对实际产物和验证证据。新版登记的普通及正式工程回包还校验正文与五个审计键值，缺失、重复、空值均拒收并保留绑定，旧记录按原约定核收。字段内容与真实结果仍由父级核查。格式错误保留原始记录，按诊断和停稳规则用新派单复核，禁止替子任务填写或修改原回包。状态查询只取所需实例、轮次和状态，无需再次输出正文。批量核收逐单校验，成功只展示派单、状态、实测档位和名额，异常保留原始原因及定位。未完成、未知来源、错版、重复、被替代或权限不满足时不得据此推进。日志暂缺按实际状态报告，不把失败改成通过。
4. 按上节格式核收续作检查点后仍占名额。检查点、取消或退回均先确认没有在途子任务、原实例未启动或已停写，才执行 python -B native_guard.py stop ID --stopped。续作先登记新 ID 并带 --continues 旧ID，沿用原权限、合同、成果与消耗。台账在本机 {CODEX_HOME}/tmp/native-guard 下按根线程保存，不存正文。其状态只反映本流程登记的名额，不证明平台释放了线程。
5. 模型升级前后运行 python -B model_inventory.py --retired 旧模型ID。逐项核实未列出、未指定、自定义目录及跳过路径。配置和真实调用分开验收，至少抽查变更的原生角色，不为验证主动运行定时任务。

以下所有页面 UUID、RELAY_ID、脚本和发送步骤仅在用户明确启用页面式阶段接力时适用。

## 页面模式：唯一数据源与格式

使用 `{SKILLS_ROOT}/codex-workflow-router/scripts/relay-callback-guard.mjs`。它是无文件写入、无网络、无业务执行副作用的本地模块，不是宿主级工具拦截器。不要自行再写 `includes` 检查器、另一套字段别名表或手拼回包。

`prepareCallback({context, fields})` 生成并复验唯一 `{threadId, prompt}`；`validateRequest({context, request})` 检查最终发送对象与派发绑定；`parseCapsule` / `renderCapsule` 仅负责格式，不代表验证或放行。`parseLegacyCapsule` / `validateLegacyRequest` 是显式、只读的旧格式入口，不自动发送或消费 relay。

- `context` 来自当前原派发和已核对的活动合同，绝不能从待验证回包反向复制来让它通过。必须含 `PROJECT_ID`、`MILESTONE_ID`、`RELAY_ID`、当前精确 `ROLE`、`MASTER_RUN`、普通 `CONTRACT_REVISION`、`HARD_STOP_RETURN_TO_THREAD_ID` 及固定 `RETURN_TO_THREAD_ID` 或下述 `routing`；`CONTRACT_REVISION` 进入所有页面回包身份，正常完成必须为精确 `R<n>`。固定返回、分支返回和元数据补正都必须提供已确认属于当前 00 的有效硬停目标 UUID，缺失或无效不能完成正常回包。03 另含原派发的 `REVIEW_MODE=CONTRACT_REVIEW|IMPLEMENTATION_REVIEW|DIAGNOSIS_REVIEW`。
- `context.expected` 仅装应当与当前权威来源逐字相等的上游字段，不装这次尚未产生的测试结果。01 与 03 的 `DIAGNOSIS_REVIEW` 绑定上述普通 `CONTRACT_REVISION`，不制造执行/实现审查/批准字段；返修链已有字段放入 expected 原样保留。02/04 完成需 `EXECUTOR_KIND_ACTUAL`、`CONTRACT_REVISION_EXECUTED`、`APPROVAL_UPDATE_ID`、`APPROVAL_STATUS`；03 合同前审仅需 `CONTRACT_REVISION_REVIEWED`，实现审查需保留执行四字段并加 `REVIEWED`；05 保留执行链并加 `VALIDATED`，是否保留 `REVIEWED` 严格按下述 `implementationReviewRequired` 分支。所有适用的阶段 revision 均须等于可信 `context.CONTRACT_REVISION`。预期值从当前合同获得，阶段实际值仍由执行证据独立提供。当前合同要求的 `APPROVED_RELAY_ID`、`USER_AUTHORIZATION_UPDATE_ID` 等额外绑定也放入 expected，不因不在最小列表而省略。
- 仅元数据补正派发须显式带 `CALLBACK_MODE=METADATA_CORRECTION`；执行方放入 context，并在 expected 中绑定原 `SOURCE_EXECUTION_RELAY_ID` 和原数值型 `FIX_CYCLES`，实际 fields 独立提供两者。源 relay 不得等于当前新 relay，补正本轮 `ACTUAL_CHANGES=NONE`、`VALIDATION_RESULT=NOT_RUN`；原业务修改、验收结果与层级通过源 relay / `SOURCE_EVIDENCE` 精确指针引用，不能再次宣称为本轮动作。接收方先识别模式，再读取原证据；不能仅凭沿用的业务 `RESULT_CODE` 推进。普通回包模式是 `STANDARD`，不能把补正伪装成标准业务执行；模式来自调度，不由执行方自选以绕门。
- `fields` 是当前事实，显式填 `CALLBACK_KIND`、`SERVICE_TIER_ACTUAL`、MCP 三字段、进程两字段、`ACTUAL_CHANGES`、`VALIDATION_LEVEL`、`VALIDATION_RESULT`、数值型 `FIX_CYCLES`、`FINDINGS_OR_RESOLUTION`、`UNKNOWN`、`UNEXECUTED`、`BLOCKER`、`RECOMMENDED_NEXT_GATE`、`RESULT_CODE`，以及适用的上述执行/审查链。02 另填 `VALIDATION_BUDGET_ACTUAL`、`EXPAND_TRIGGER`。未测试明确填 `NOT_RUN`，无修改明确填 `NONE`，服务层不明填 `unknown`；这些事实由当前角色确认，脚本不自动补 PASS、批准或测试结果。
- 项目/里程碑/relay/角色/普通合同 revision/主 RUN/主 Skill/唯一目标由 context 与 kind 生成；调用方若重复提供但值冲突则拒绝。`CALLBACK_STATUS`、`CALLBACK_TARGET` 不是标准字段；出站回包禁止混入 `TARGET_THREAD_ID`、`RETURN_TO_THREAD_ID`、`HARD_STOP_RETURN_TO_THREAD_ID`、`EXECUTOR_KIND` 等入站影子控制名。批准信息不能只塞进 `APPROVAL_CHAIN` 叙述来代替字段。03 合同前审正常结果只允许 `CONTRACT_APPROVED` 或 `CONTRACT_REVISION_REQUIRED`，硬停不受这两个正常结果限制。
- 输出仍为 `KEY=value` 胶囊，值用 JSON 标量转义，每行至多四字段、总计不超过 20 行；分号、换行、引号和 Windows 路径在值内保真，不会冒充新的控制字段。额外大写下划线事实字段可保留，长证据改用精确指针。接收方按结构解析，不凭正文中的 `includes` 判断完整性。

## 结果分支与直接接力

新派发默认由 00 在合同中预设允许分支，后续角色沿用并按自己的角色/模式取子集。context.routing 的结构为：

~~~javascript
routing: {
  roles: { '00·总监': '<已确认UUID>', '01·诊断': '<已确认UUID>', '03·审查': '<已确认UUID>' },
  onResult: { DIAGNOSIS_COMPLETE: '03·审查', DIRECTOR_DECISION_REQUIRED: '00·总监' },
  retryUsed: 0, // 仅表示已核对累计为 0；后续沿用实际累计
  retryLimit: null, // 无普通次数硬上限；明确硬限额才填写整数
  implementationReviewRequired: true // 缺省或 true 要求 03；显式 false 见下文
}
~~~

roles只收录合同已确认的活动页并含来源角色与00；onResult仅含已授权分支。脚本按实际RESULT_CODE选目标并累计RELAY_RETRIES_USED，不允许回包改写身份或计数。retryLimit缺省或null表示普通任务无次数硬上限；仅用户明确限额或具体风险条件才设有限整数，并由父任务在派单中注明依据。有限上限仍严格执行，回包不能自行解除。此路由计数不用于判断业务失败或决定何时诊断；诊断遵循全局第7节。

实际报错、缺陷或验证失败的新问题分支先回父级 00，由其立即安排 01；直达 04 只适用于已有经核对仍适用且未被新证据推翻的诊断、且修复已获准的问题。按诊断修正后仍失败，立即回 00 安排 01 复核执行与原诊断的差异，不等待退回次数。页面已知结果 `05 + NEEDS_DIAGNOSIS` 只回 00，退回累计不递增。

`routing.implementationReviewRequired` 只接受布尔值，缺省或 `true` 要求 03 实现审查。只有当前 revision 合同/总监原始可信派发明确给出 `false`，才允许 `02 + IMPLEMENTED` 或 `04 + FIXED` 的已授权结果分支直接转 05；不能由执行方或待验证回包自行设置。后续 context 沿用同一已核对值。`false` 分支拒绝 02/04 转入 03 实现审查，也拒绝 03 `IMPLEMENTATION_REVIEW` 的普通完成或元数据补正回包；需要实现审查时，可信调度须在推进前统一采用 `true`。合同前审和诊断评审的独立语义不变。此分支下 05 在 expected 与实际 fields 中保留 `EXECUTOR_KIND_ACTUAL`、`CONTRACT_REVISION_EXECUTED`、`CONTRACT_REVISION_VALIDATED`、适用批准字段及外部执行的强制前审批准链，不携带或伪造 `CONTRACT_REVISION_REVIEWED`；执行与验证 revision 都等于普通 `CONTRACT_REVISION`。原生普通派单不要求此页面 routing 对象。

03 DIAGNOSIS_REVIEW 使用 DIAGNOSIS_ACCEPTED、DIAGNOSIS_INCOMPLETE 或 DIRECTOR_DECISION_REQUIRED。只有从当前控制块确认同一范围与执行角色已经获准，才可在原派发 routing 中设置 implementationAuthorized=true 并允许转 02/04；该布尔值不是批准证据，接收执行角色仍检查真实控制块。CONTRACT_REVIEW 的批准/要求修订永远回 00；METADATA_CORRECTION 仍绑定固定原返回页，不选择业务分支。

发送后对方先核对合同、活动页、来源回执、已消费状态和累计预算，从原合同的角色分支建立新的唯一阶段 RELAY_ID/context，保留上一条的来源与证据。下一阶段 retryUsed 必须等于本次实际 RELAY_RETRIES_USED，不能从旧模板重新填 0；页内 FIX_CYCLES 也按实际问题包保留。FINDINGS_OR_RESOLUTION 给证据入口，RECOMMENDED_NEXT_GATE 写清选择理由、下一任务及完成条件，不能仅填“请继续”。无新的裁决事项不抄送总监。

旧在途 context 没有 routing 时保留原固定目标，不从新规则推断已授权分支；下一次真实派发再由调度方结合当前权限采用新结构。模块不读取活动页登记、不判定根因、不自动批准、不持久计数或发消息；这些仍由实际派发/接收角色核对。

## 准备后原样发送一次

优先通过实际可调用的本地 Node MCP 导入模块，无需安装 Node 包或开后台服务。模块无 `process` 依赖。下面为代码模式桥接模式；`input` 替换为本轮已经核对的 `{context,fields}` JSON 对象，不是把示例值当事实：

```javascript
const input = /* 本轮已核对的 context 与事实 fields */;
const prepared = await tools.mcp__node_repl__js({
  code: `var callbackGuard = await import('{SKILLS_ROOT_URI}/codex-workflow-router/scripts/relay-callback-guard.mjs?v=20261021-r2'); var callbackRequest = callbackGuard.prepareCallback(${JSON.stringify(input)}); nodeRepl.write(JSON.stringify(callbackRequest));`,
  title: '生成并校验本次唯一回包'
});
if (prepared.isError) throw new Error('回包预检失败；尚未发送');
const chunks = prepared.content.filter(x => x.type === 'text');
if (chunks.length !== 1) throw new Error('预检返回不唯一；尚未发送');
const request = JSON.parse(chunks[0].text);
if (!request || Object.keys(request).sort().join(',') !== 'prompt,threadId' ||
    typeof request.prompt !== 'string' || typeof request.threadId !== 'string') {
  throw new Error('预检返回无效；尚未发送');
}
// 只传预检返回的同一个对象；不重新拼 prompt/目标，不添加 model/thinking。
const receipt = await tools.mcp__codex_app__send_message_to_thread(request);
text(receipt);
// 依据 receipt 区分成功、失败或 UNKNOWN，随后立即结束；不得自动重试。
```

脚本刚更新而同一 Node 会话已 import 旧版本时，先改 import URL 的有界版本 query 再验证，不声称文件更新自动刷新已缓存模块。Node MCP 不可用时按 MCP 门做一次允许的有界本地运行回退；无可执行环境则报告回包工具阻断，不升级/安装运行时、不重跑业务。不得把“能 import”或“生成成功”当成消息已发送。

## 错误处理与接收兼容

- `CALLBACK_RETRY_EXHAUSTED`：明确的有限退回额度触发。保留累计和未解问题，回已确认总监核对限额来源；用户明确硬限额或具体风险条件保持停止。若只是旧模板的默认次数，由父任务按当前授权规则更新为无普通硬上限并记录依据，再自动安排01诊断/恢复，不等待额外用户批准；执行角色不得自行改context或换页清零。
- `CALLBACK_FORMAT_INVALID`：在本角色内补正缺字段、标准键名或标量类型，用仍然有效的已执行证据重新生成；格式补正不增加 `FIX_CYCLES`、业务合同 revision 或修复轮次，不重测、不重启、不动数据库。不知道的实质内容不能靠换字段名造出来。
- `CALLBACK_CONTEXT_CONFLICT/INVALID`：先只核对当前原派发和活动控制块。若只是录入笔误且原始证据唯一，可在本页改回证据值；若真实身份、来源、批准或 revision 冲突/未知，则按原协议硬停回 00，不自动把输入改成期望值。
- `HARD_STOP` 不要求已批准或已执行：保留实际冲突值、`UNKNOWN` 与适用的 `NOT_RUN`，必须有实际 `BLOCKER`，只允许发给已经确认的 00。接单时 context 的 project/milestone/relay/master run/普通合同 revision 缺失、空白、null 或类型无效，均显式为 `UNKNOWN`，只作告警，不作为可消费完成回包；非空冲突文本保留。`RELAY_RETRIES_USED` 保留可信原派发 `routing.retryUsed` 的非负安全整数，不递增；缺失或无效则显式为 `UNKNOWN`，在既有 `FINDINGS_OR_RESOLUTION` / `UNKNOWN` 中留原派发精确指针，不猜值或补 0。正常路由损坏不妨碍向有效硬停目标告警；硬停目标本身不明时不猜、不广播，只在当前页报告阻断。
- 00 和各接收角色继续核对当前项目、预期 relay/来源角色、批准台账、revision、消费状态和实际来源页。结构校验通过不证明事实真实，也不证明 relay 未消费；`HARD_STOP` 永远不推进正常链。
- 对已在途的旧版 `KEY=未加引号值` 胶囊，不仅因为序列化方式不同而拒收。明确识别历史格式后，调用 `validateLegacyRequest({context,request})`，request 必须来自原实际发送回执；它只接受唯一键、无别名、值内无分号/换行的无歧义旧格式，并走同一语义校验。已有 `FIX_CYCLES`、`RELAY_RETRIES_USED` 计数字段只按非负安全整数解析，拒绝负数、小数、指数、空白修饰或超过安全整数范围的值，不默认补 0；仅硬停的 `RELAY_RETRIES_USED` 可为 `UNKNOWN`。不能在规范格式校验失败后自动降级到 legacy。旧包缺少当前完整字段或值本身含分隔符时，返回有界证据核对，不凭解析失败新增工程失败或重跑；只读核对原派发、原发送回执和当前证据后按原协议处理，仍不得猜别名/目标、补造批准或绕过防重门。
- 已经发送且被拒的回包不能沿已消费 relay 自行再发一次。只有当前调度方明确下发 `CALLBACK_MODE=METADATA_CORRECTION` 时，才使用它给出的新技术 `RELAY_ID`，并按前述绑定原 `SOURCE_EXECUTION_RELAY_ID` 和修复次数；原业务 `MILESTONE_ID`/合同 revision 不变。补正方不伪装调度方、不自造派发，不把元数据补正记成新的工程执行或验收。
- 工具调用失败或结果未知时，按原协议记录 `RELAY_CALLBACK_FAILED` 并结束，不因本地校验成功而报“已同步”，不自动重发。脚本不提供持久幂等状态，也不会在旧任务中自动热加载；现有运行页须在下一次派发/回包时读取本适配器。
