import assert from 'node:assert/strict';

// Synthetic thread IDs only. No messages, filesystem mutations or network calls.
export function runSuite(g) {
  const roles = Object.fromEntries(['00·总监','01·诊断','02·开发','03·审查','04·修复','05·验证'].map((r,i)=>[r,'00000000-0000-0000-0000-'+String(i+1).padStart(12,'0')]));
  const rows=[];
  function test(name,fn){try{fn();rows.push({name,result:'PASS'});}catch(e){rows.push({name,result:'FAIL',error:e.message});}}
  function context(role, result, target, mode, used=0) {
    const c={PROJECT_ID:'synthetic-project',MILESTONE_ID:'synthetic-batch',RELAY_ID:'synthetic-relay-'+role,MASTER_RUN:'C:/isolated/master.md',CONTRACT_REVISION:'R1',ROLE:role,HARD_STOP_RETURN_TO_THREAD_ID:roles['00·总监'],RETURN_TO_THREAD_ID:roles['00·总监'],routing:{roles:{...roles},onResult:{[result]:target},retryUsed:used,retryLimit:2},expected:{}};
    if(mode)c.REVIEW_MODE=mode;
    if(role==='03·审查'&&mode==='CONTRACT_REVIEW') c.expected={CONTRACT_REVISION_REVIEWED:'R1'};
    else if(!['01·诊断'].includes(role)&&mode!=='DIAGNOSIS_REVIEW') {
      c.expected={EXECUTOR_KIND_ACTUAL:role==='02·开发'?'INTERNAL_02':'INTERNAL_04',CONTRACT_REVISION_EXECUTED:'R1',APPROVAL_UPDATE_ID:'NOT_REQUIRED',APPROVAL_STATUS:'NOT_REQUIRED'};
      if(['03·审查','05·验证'].includes(role)) c.expected.CONTRACT_REVISION_REVIEWED='R1';
      if(role==='05·验证')c.expected.CONTRACT_REVISION_VALIDATED='R1';
    }
    return c;
  }
  function facts(c,result){return {CALLBACK_KIND:'COMPLETE',SERVICE_TIER_ACTUAL:'unknown',MCP_ROUTE:'NONE:NO_RELEVANT_MCP',MCP_EVIDENCE:'NONE',MCP_FALLBACK:'NONE',PROCESS_OWNERSHIP:'NONE',PROCESS_CLEANUP:'NOT_NEEDED',ACTUAL_CHANGES:'NONE',VALIDATION_LEVEL:'SYNTHETIC',VALIDATION_RESULT:'NOT_RUN',FIX_CYCLES:0,FINDINGS_OR_RESOLUTION:'synthetic finding; evidence at C:/isolated/report.md',UNKNOWN:'NONE',UNEXECUTED:'live project work',BLOCKER:'NONE',RECOMMENDED_NEXT_GATE:'Consume evidence once and perform the contract-authorized next stage',RESULT_CODE:result,...c.expected,...(c.ROLE==='02·开发'?{VALIDATION_BUDGET_ACTUAL:'FOCUSED',EXPAND_TRIGGER:'NONE'}:{})};}
  function send(c,result,extra={}){const request=g.prepareCallback({context:c,fields:{...facts(c,result),...extra}});const body=g.validateRequest({context:c,request});return {request,body};}
  function rejects(fn,code){assert.throws(fn,e=>e.code===code);}
  function legacy({request,body}){return {threadId:request.threadId,prompt:Object.entries(body).map(([k,v])=>k+'='+v).join('；')};}
  test('diagnosis directly reaches review, not director',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const r=send(c,'DIAGNOSIS_COMPLETE');assert.equal(r.request.threadId,roles['03·审查']);assert.equal(r.body.RELAY_RETRIES_USED,0);assert.equal(r.body.CONTRACT_REVISION,'R1');assert.equal(r.body.CONTRACT_REVISION_EXECUTED,undefined);assert.equal(r.body.CONTRACT_REVISION_REVIEWED,undefined);});
  test('diagnostic review can request bounded supplementation',()=>{const c=context('03·审查','DIAGNOSIS_INCOMPLETE','01·诊断','DIAGNOSIS_REVIEW');const r=send(c,'DIAGNOSIS_INCOMPLETE');assert.equal(r.body.RELAY_RETRIES_USED,1);assert.equal(r.body.CONTRACT_REVISION,'R1');assert.equal(r.body.CONTRACT_REVISION_EXECUTED,undefined);assert.equal(r.body.CONTRACT_REVISION_REVIEWED,undefined);});
  for(const target of ['02·开发','04·修复'])test('approved diagnosis reaches '+target,()=>{const c=context('03·审查','DIAGNOSIS_ACCEPTED',target,'DIAGNOSIS_REVIEW');c.routing.implementationAuthorized=true;const r=send(c,'DIAGNOSIS_ACCEPTED');assert.equal(r.request.threadId,roles[target]);assert.equal(r.body.RELAY_RETRIES_USED,0);assert.equal(r.body.CONTRACT_REVISION_EXECUTED,undefined);});
  test('diagnosis cannot invent implementation permission',()=>{const c=context('03·审查','DIAGNOSIS_ACCEPTED','04·修复','DIAGNOSIS_REVIEW');rejects(()=>send(c,'DIAGNOSIS_ACCEPTED'),'CALLBACK_CONTEXT_INVALID');});
  test('incomplete diagnosis cannot dispatch implementation',()=>{const c=context('03·审查','DIAGNOSIS_INCOMPLETE','04·修复','DIAGNOSIS_REVIEW');c.routing.implementationAuthorized=true;rejects(()=>send(c,'DIAGNOSIS_INCOMPLETE'),'CALLBACK_CONTEXT_INVALID');});
  test('new approval need reaches director',()=>{const c=context('03·审查','DIRECTOR_DECISION_REQUIRED','00·总监','DIAGNOSIS_REVIEW');assert.equal(send(c,'DIRECTOR_DECISION_REQUIRED').request.threadId,roles['00·总监']);});
  test('contract approval always reaches director',()=>{const c=context('03·审查','CONTRACT_APPROVED','00·总监','CONTRACT_REVIEW');assert.equal(send(c,'CONTRACT_APPROVED').request.threadId,roles['00·总监']);});
  test('contract approval cannot route straight to execution',()=>{const c=context('03·审查','CONTRACT_APPROVED','02·开发','CONTRACT_REVIEW');rejects(()=>send(c,'CONTRACT_APPROVED'),'CALLBACK_CONTEXT_INVALID');});
  test('diagnostic mode cannot assert contract approval',()=>{const c=context('03·审查','CONTRACT_APPROVED','00·总监','DIAGNOSIS_REVIEW');rejects(()=>send(c,'CONTRACT_APPROVED'),'CALLBACK_CONTEXT_INVALID');});
  test('development reaches independent review',()=>{const c=context('02·开发','IMPLEMENTED','03·审查');assert.equal(send(c,'IMPLEMENTED').request.threadId,roles['03·审查']);});
  // A route to 04 assumes a current, still-valid diagnosis and authorized repair
  // in the trusted dispatch. These structural fixtures do not prove either fact.
  test('diagnosed review findings with authorized repair reach remediation',()=>{const c=context('03·审查','FINDINGS','04·修复','IMPLEMENTATION_REVIEW');assert.equal(send(c,'FINDINGS').body.RELAY_RETRIES_USED,1);});
  test('diagnosed validation failure with authorized repair reaches remediation',()=>{const c=context('05·验证','FAILED','04·修复');const r=send(c,'FAILED');assert.equal(r.request.threadId,roles['04·修复']);assert.equal(r.body.RELAY_RETRIES_USED,1);});
  test('new validation failure returns to director for diagnosis with chain intact',()=>{const c=context('05·验证','NEEDS_DIAGNOSIS','00·总监',undefined,1);const r=send(c,'NEEDS_DIAGNOSIS');assert.equal(r.request.threadId,roles['00·总监']);assert.equal(r.body.RELAY_RETRIES_USED,1);for(const key of ['EXECUTOR_KIND_ACTUAL','CONTRACT_REVISION_EXECUTED','CONTRACT_REVISION_REVIEWED','CONTRACT_REVISION_VALIDATED'])assert.equal(r.body[key],c.expected[key]);});
  test('completed remediation reaches review and preserves usage',()=>{const c=context('04·修复','FIXED','03·审查',undefined,1);assert.equal(send(c,'FIXED').body.RELAY_RETRIES_USED,1);});
  test('review acceptance reaches validation',()=>{const c=context('03·审查','REVIEWED','05·验证','IMPLEMENTATION_REVIEW');assert.equal(send(c,'REVIEWED').request.threadId,roles['05·验证']);});
  test('final validation reaches director',()=>{const c=context('05·验证','VALIDATED','00·总监');assert.equal(send(c,'VALIDATED').request.threadId,roles['00·总监']);});
  test('shared retry budget spans diagnosis and remediation',()=>{
    const c1=context('03·审查','DIAGNOSIS_INCOMPLETE','01·诊断','DIAGNOSIS_REVIEW');const first=send(c1,'DIAGNOSIS_INCOMPLETE');
    const c2=context('05·验证','FAILED','04·修复',undefined,first.body.RELAY_RETRIES_USED);const second=send(c2,'FAILED');assert.equal(second.body.RELAY_RETRIES_USED,2);
    const c3=context('03·审查','FINDINGS','04·修复','IMPLEMENTATION_REVIEW',second.body.RELAY_RETRIES_USED);rejects(()=>send(c3,'FINDINGS'),'CALLBACK_RETRY_EXHAUSTED');
    assert.equal(send(c3,'RETRY_EXHAUSTED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'same batch unresolved; shared retries exhausted'}).request.threadId,roles['00·总监']);
  });
  test('missing or null retry limit allows cumulative usage above two',()=>{
    const missing=context('05·验证','FAILED','04·修复',undefined,3);delete missing.routing.retryLimit;assert.equal(send(missing,'FAILED').body.RELAY_RETRIES_USED,4);
    const unset=context('05·验证','FAILED','04·修复',undefined,3);unset.routing.retryLimit=null;assert.equal(send(unset,'FAILED').body.RELAY_RETRIES_USED,4);
  });
  test('invalid shared retry usage or configured limit is rejected',()=>{
    const invalidUsage=context('05·验证','FAILED','04·修复');invalidUsage.routing.retryUsed=-1;rejects(()=>send(invalidUsage,'FAILED'),'CALLBACK_CONTEXT_INVALID');
    const invalidLimit=context('05·验证','FAILED','04·修复');invalidLimit.routing.retryLimit=1.5;rejects(()=>send(invalidLimit,'FAILED'),'CALLBACK_CONTEXT_INVALID');
  });
  test('callback cannot reset its computed retry counter',()=>{const c=context('05·验证','FAILED','04·修复',undefined,1);rejects(()=>send(c,'FAILED',{RELAY_RETRIES_USED:0}),'CALLBACK_CONTEXT_CONFLICT');});
  test('unknown result cannot use fixed route as fallback',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');rejects(()=>send(c,'UNRECOGNIZED'),'CALLBACK_CONTEXT_INVALID');});
  test('unregistered destination is rejected',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');delete c.routing.roles['03·审查'];rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_INVALID');});
  test('same thread cannot impersonate two roles',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.routing.roles['03·审查']=roles['00·总监'];rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_INVALID');});
  test('diagnosis cannot bypass independent review',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','04·修复');rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_INVALID');});
  test('malformed normal plan cannot prevent hard-stop notification',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.routing=null;delete c.RETURN_TO_THREAD_ID;const r=send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'missing confirmed role mapping'});assert.equal(r.request.threadId,roles['00·总监']);assert.equal(r.body.RELAY_RETRIES_USED,'UNKNOWN');});
  test('tool target tampering is rejected',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const r=send(c,'DIAGNOSIS_COMPLETE');rejects(()=>g.validateRequest({context:c,request:{...r.request,threadId:roles['00·总监']}}),'CALLBACK_CONTEXT_CONFLICT');});
  test('revision mismatch is still rejected',()=>{const c=context('05·验证','VALIDATED','00·总监');rejects(()=>send(c,'VALIDATED',{CONTRACT_REVISION_EXECUTED:'R2'}),'CALLBACK_CONTEXT_CONFLICT');});
  test('external execution cannot skip prereview',()=>{const c=context('03·审查','REVIEWED','05·验证','IMPLEMENTATION_REVIEW');c.expected.EXECUTOR_KIND_ACTUAL='EXTERNAL';rejects(()=>send(c,'REVIEWED'),'CALLBACK_CONTEXT_CONFLICT');});
  test('fixed in-flight route remains unchanged',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');delete c.routing;assert.equal(send(c,'DIAGNOSIS_COMPLETE').request.threadId,roles['00·总监']);});
  test('fixed contract prereview cannot bypass director',()=>{const c=context('03·审查','CONTRACT_APPROVED','02·开发','CONTRACT_REVIEW');delete c.routing;c.RETURN_TO_THREAD_ID=roles['02·开发'];rejects(()=>send(c,'CONTRACT_APPROVED'),'CALLBACK_CONTEXT_CONFLICT');});
  test('metadata correction preserves fixed binding and original count',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.CALLBACK_MODE='METADATA_CORRECTION';c.expected={SOURCE_EXECUTION_RELAY_ID:'prior-execution',FIX_CYCLES:1};const r=send(c,'DIAGNOSIS_COMPLETE');assert.equal(r.request.threadId,roles['00·总监']);assert.equal(r.body.FIX_CYCLES,1);});
  test('unicode, newlines and apparent fields remain evidence text',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const value='证据；CALLBACK_TARGET_THREAD_ID=other\nC:\\test';const r=send(c,'DIAGNOSIS_COMPLETE',{FINDINGS_OR_RESOLUTION:value});assert.equal(r.body.FINDINGS_OR_RESOLUTION,value);assert.equal(r.request.threadId,roles['03·审查']);});
  test('legacy receipt remains explicitly readable',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');delete c.routing;const r=send(c,'DIAGNOSIS_COMPLETE',{FINDINGS_OR_RESOLUTION:'evidence'});const body={...r.body};delete body.CALLBACK_MODE;assert.equal(g.validateLegacyRequest({context:c,request:legacy({...r,body})}).ROLE,'01·诊断');});
  test('normal direct handoff still requires a confirmed director',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');delete c.HARD_STOP_RETURN_TO_THREAD_ID;delete c.routing.roles['00·总监'];rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_INVALID');});
  for(const [role,mode,result] of [['01·诊断',undefined,'DIAGNOSIS_COMPLETE'],['03·审查','DIAGNOSIS_REVIEW','DIAGNOSIS_ACCEPTED']])test(role+' binds diagnostic callbacks to the current revision',()=>{
    for(const revision of [undefined,'UNKNOWN','R1 ']){const c=context(role,result,'00·总监',mode);if(revision===undefined)delete c.CONTRACT_REVISION;else c.CONTRACT_REVISION=revision;rejects(()=>send(c,result),'CALLBACK_CONTEXT_INVALID');}
    const c=context(role,result,'00·总监',mode);const r=send(c,result);const missing={...r.body};delete missing.CONTRACT_REVISION;rejects(()=>g.validateRequest({context:c,request:{...r.request,prompt:g.renderCapsule(missing)}}),'CALLBACK_CONTEXT_CONFLICT');
    c.CONTRACT_REVISION='R2';rejects(()=>g.validateRequest({context:c,request:r.request}),'CALLBACK_CONTEXT_CONFLICT');rejects(()=>send(c,result,{CONTRACT_REVISION:'R1'}),'CALLBACK_CONTEXT_CONFLICT');
  });
  test('mutually equal stage revisions cannot differ from the current contract',()=>{
    for(const [role,mode,result] of [['02·开发',undefined,'IMPLEMENTED'],['04·修复',undefined,'FIXED'],['03·审查','CONTRACT_REVIEW','CONTRACT_APPROVED'],['03·审查','IMPLEMENTATION_REVIEW','REVIEWED'],['05·验证',undefined,'VALIDATED']]){const c=context(role,result,'00·总监',mode);c.CONTRACT_REVISION='R2';rejects(()=>send(c,result),'CALLBACK_CONTEXT_CONFLICT');}
  });
  test('diagnostic callbacks preserve only current upstream stage revisions',()=>{
    for(const [role,mode,result] of [['01·诊断',undefined,'DIAGNOSIS_COMPLETE'],['03·审查','DIAGNOSIS_REVIEW','DIAGNOSIS_ACCEPTED']]){const c=context(role,result,'00·总监',mode);c.expected={CONTRACT_REVISION_EXECUTED:'R1',CONTRACT_REVISION_REVIEWED:'R1'};assert.equal(send(c,result).body.CONTRACT_REVISION_EXECUTED,'R1');c.CONTRACT_REVISION='R2';rejects(()=>send(c,result),'CALLBACK_CONTEXT_CONFLICT');}
  });
  test('diagnostic callbacks cannot invent unbound stage revisions',()=>{
    for(const [role,mode,result] of [['01·诊断',undefined,'DIAGNOSIS_COMPLETE'],['03·审查','DIAGNOSIS_REVIEW','DIAGNOSIS_ACCEPTED']])for(const key of ['CONTRACT_REVISION_EXECUTED','CONTRACT_REVISION_REVIEWED','CONTRACT_REVISION_VALIDATED']){const c=context(role,result,'00·总监',mode);rejects(()=>send(c,result,{[key]:'R1'}),'CALLBACK_CONTEXT_CONFLICT');}
  });
  test('hard stop preserves unknown or rejected contract revisions as evidence',()=>{
    for(const revision of [undefined,'UNKNOWN','rejected-revision']){const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');if(revision===undefined)delete c.CONTRACT_REVISION;else c.CONTRACT_REVISION=revision;assert.equal(send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'contract intake rejected'}).body.CONTRACT_REVISION,revision??'UNKNOWN');}
  });
  for(const mode of ['FIXED','METADATA_CORRECTION'])test(mode+' completion requires a valid hard-stop director',()=>{
    for(const director of [undefined,'not-a-thread']){const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');if(mode==='FIXED')delete c.routing;else{c.CALLBACK_MODE=mode;c.expected={SOURCE_EXECUTION_RELAY_ID:'prior-execution',FIX_CYCLES:1};}if(director===undefined)delete c.HARD_STOP_RETURN_TO_THREAD_ID;else c.HARD_STOP_RETURN_TO_THREAD_ID=director;rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_INVALID');}
  });
  test('autonomous routing still binds its director mapping',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.HARD_STOP_RETURN_TO_THREAD_ID='00000000-0000-0000-0000-000000000007';rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_CONFLICT');});
  test('hard stop preserves safe shared retry usage without incrementing',()=>{const c=context('05·验证','FAILED','04·修复',undefined,3);c.routing.roles=null;c.routing.implementationReviewRequired='invalid';const r=send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'normal dispatch rejected'});assert.equal(r.body.RELAY_RETRIES_USED,3);assert.equal(r.request.threadId,roles['00·总监']);});
  test('hard stop uses UNKNOWN for missing or invalid shared retry usage',()=>{
    for(const usage of [undefined,-1,1.5,Number.MAX_SAFE_INTEGER+1,'2']){const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.routing.retryUsed=usage;assert.equal(send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'invalid normal routing'}).body.RELAY_RETRIES_USED,'UNKNOWN');}
    const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');delete c.routing;assert.equal(send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'missing normal routing'}).body.RELAY_RETRIES_USED,'UNKNOWN');
  });
  test('hard stop cannot reset or invent its dispatch retry usage',()=>{const c=context('05·验证','FAILED','04·修复',undefined,2);rejects(()=>send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'stopped',RELAY_RETRIES_USED:0}),'CALLBACK_CONTEXT_CONFLICT');c.routing=null;rejects(()=>send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'stopped',RELAY_RETRIES_USED:0}),'CALLBACK_CONTEXT_CONFLICT');});
  test('legacy routed receipt preserves numeric shared retry usage',()=>{const c=context('04·修复','FIXED','03·审查',undefined,1);const r=send(c,'FIXED',{FIX_CYCLES:2,FINDINGS_OR_RESOLUTION:'evidence'});const body=g.validateLegacyRequest({context:c,request:legacy(r)});assert.equal(body.RELAY_RETRIES_USED,1);assert.equal(body.FIX_CYCLES,2);const reset={...r.body,RELAY_RETRIES_USED:0};rejects(()=>g.validateLegacyRequest({context:c,request:legacy({...r,body:reset})}),'CALLBACK_CONTEXT_CONFLICT');});
  test('legacy counters require exact nonnegative safe integers',()=>{
    for(const key of ['FIX_CYCLES','RELAY_RETRIES_USED']){for(const value of ['-1','01','1.0','1e0','9007199254740992',' 1','1 '])rejects(()=>g.parseLegacyCapsule(key+'='+value+'；EVIDENCE=synthetic'),'CALLBACK_FORMAT_INVALID');assert.equal(g.parseLegacyCapsule(key+'='+Number.MAX_SAFE_INTEGER)[key],Number.MAX_SAFE_INTEGER);}
  });
  test('legacy UNKNOWN retry usage is hard-stop-only and dispatch-bound',()=>{
    const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.routing=null;const r=send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'missing route',FINDINGS_OR_RESOLUTION:'evidence'});assert.equal(g.validateLegacyRequest({context:c,request:legacy(r)}).RELAY_RETRIES_USED,'UNKNOWN');
    const normal=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const n=send(normal,'DIAGNOSIS_COMPLETE',{FINDINGS_OR_RESOLUTION:'evidence'});rejects(()=>g.validateLegacyRequest({context:normal,request:legacy({...n,body:{...n.body,RELAY_RETRIES_USED:'UNKNOWN'}})}),'CALLBACK_FORMAT_INVALID');
    c.routing={retryUsed:1};rejects(()=>g.validateLegacyRequest({context:c,request:legacy(r)}),'CALLBACK_CONTEXT_CONFLICT');rejects(()=>g.parseLegacyCapsule('CALLBACK_KIND=HARD_STOP；FIX_CYCLES=UNKNOWN'),'CALLBACK_FORMAT_INVALID');
  });
  for(const [role,result] of [['02·开发','IMPLEMENTED'],['04·修复','FIXED']])test(role+' explicitly authorized no-review completion reaches validation',()=>{const c=context(role,result,'05·验证',undefined,1);c.routing.implementationReviewRequired=false;const r=send(c,result);assert.equal(r.request.threadId,roles['05·验证']);assert.equal(r.body.RELAY_RETRIES_USED,1);assert.equal(r.body.CONTRACT_REVISION_EXECUTED,'R1');});
  test('default and true review requirement reject execution-to-validation bypass',()=>{for(const [role,result] of [['02·开发','IMPLEMENTED'],['04·修复','FIXED']])for(const required of [undefined,true]){const c=context(role,result,'05·验证');if(required!==undefined)c.routing.implementationReviewRequired=required;rejects(()=>send(c,result),'CALLBACK_CONTEXT_INVALID');}});
  test('implementation review requirement accepts only a boolean when present',()=>{for(const value of [undefined,null,0,1,'false','true']){const c=context('02·开发','IMPLEMENTED','03·审查');c.routing.implementationReviewRequired=value;rejects(()=>send(c,'IMPLEMENTED'),'CALLBACK_CONTEXT_INVALID');}});
  test('false review requirement cannot expand other result or role transitions',()=>{for(const [role,result] of [['02·开发','FAILED'],['04·修复','FAILED'],['01·诊断','DIAGNOSIS_COMPLETE'],['05·验证','VALIDATED']]){const c=context(role,result,'05·验证');c.routing.implementationReviewRequired=false;rejects(()=>send(c,result),'CALLBACK_CONTEXT_INVALID');}});
  test('no-review validation requires execution and validation without REVIEWED',()=>{const c=context('05·验证','VALIDATED','00·总监');c.routing.implementationReviewRequired=false;delete c.expected.CONTRACT_REVISION_REVIEWED;const r=send(c,'VALIDATED');assert.equal(r.body.CONTRACT_REVISION_EXECUTED,'R1');assert.equal(r.body.CONTRACT_REVISION_VALIDATED,'R1');assert.equal(r.body.EXECUTOR_KIND_ACTUAL,'INTERNAL_04');assert.equal(r.body.CONTRACT_REVISION_REVIEWED,undefined);for(const key of ['EXECUTOR_KIND_ACTUAL','CONTRACT_REVISION_EXECUTED','CONTRACT_REVISION_VALIDATED']){const missing={...facts(c,'VALIDATED')};delete missing[key];rejects(()=>g.prepareCallback({context:c,fields:missing}),'CALLBACK_FORMAT_INVALID');}});
  test('default and true validation require actual implementation REVIEWED',()=>{for(const required of [undefined,true]){const c=context('05·验证','VALIDATED','00·总监');if(required!==undefined)c.routing.implementationReviewRequired=required;delete c.expected.CONTRACT_REVISION_REVIEWED;rejects(()=>send(c,'VALIDATED'),'CALLBACK_FORMAT_INVALID');}});
  test('no-review validation rejects REVIEWED in either expected or actual fields',()=>{const c=context('05·验证','VALIDATED','00·总监');c.routing.implementationReviewRequired=false;const expectedOnly={...facts(c,'VALIDATED')};delete expectedOnly.CONTRACT_REVISION_REVIEWED;rejects(()=>g.prepareCallback({context:c,fields:expectedOnly}),'CALLBACK_CONTEXT_CONFLICT');delete c.expected.CONTRACT_REVISION_REVIEWED;rejects(()=>send(c,'VALIDATED',{CONTRACT_REVISION_REVIEWED:'R1'}),'CALLBACK_CONTEXT_CONFLICT');});
  test('no-review validation retains the external prereview approval gate',()=>{const c=context('05·验证','VALIDATED','00·总监');c.routing.implementationReviewRequired=false;delete c.expected.CONTRACT_REVISION_REVIEWED;c.expected.EXECUTOR_KIND_ACTUAL='EXTERNAL';rejects(()=>send(c,'VALIDATED'),'CALLBACK_CONTEXT_CONFLICT');c.expected.APPROVAL_STATUS='APPROVED_ACTIVE';c.expected.APPROVAL_UPDATE_ID='synthetic-active-approval-R1';assert.equal(send(c,'VALIDATED').body.EXECUTOR_KIND_ACTUAL,'EXTERNAL');});
  test('no-review execution cannot enter implementation review',()=>{
    for(const [role,result] of [['02·开发','IMPLEMENTED'],['04·修复','FIXED']]){const c=context(role,result,'03·审查');c.routing.implementationReviewRequired=false;rejects(()=>send(c,result),'CALLBACK_CONTEXT_INVALID');}
  });
  test('no-review implementation review rejects completion and correction but permits hard stop',()=>{
    for(const mode of ['STANDARD','METADATA_CORRECTION']){const c=context('03·审查','REVIEWED','05·验证','IMPLEMENTATION_REVIEW',1);c.routing.implementationReviewRequired=false;c.CALLBACK_MODE=mode;if(mode==='METADATA_CORRECTION')Object.assign(c.expected,{SOURCE_EXECUTION_RELAY_ID:'prior-execution',FIX_CYCLES:1});rejects(()=>send(c,'REVIEWED'),'CALLBACK_CONTEXT_INVALID');const r=send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'inconsistent review route'});assert.equal(r.request.threadId,roles['00·总监']);assert.equal(r.body.RELAY_RETRIES_USED,1);}
  });
  test('no-review policy preserves contract and diagnosis review semantics',()=>{
    for(const [mode,result,target] of [['CONTRACT_REVIEW','CONTRACT_APPROVED','00·总监'],['DIAGNOSIS_REVIEW','DIAGNOSIS_ACCEPTED','02·开发'],['DIAGNOSIS_REVIEW','DIAGNOSIS_ACCEPTED','04·修复'],['DIAGNOSIS_REVIEW','DIAGNOSIS_INCOMPLETE','01·诊断'],['DIAGNOSIS_REVIEW','DIRECTOR_DECISION_REQUIRED','00·总监']]){const c=context('03·审查',result,target,mode);c.routing.implementationReviewRequired=false;c.routing.implementationAuthorized=true;assert.equal(send(c,result).request.threadId,roles[target]);}
  });
  test('no-review execution metadata correction preserves the fixed return binding',()=>{
    for(const [role,result] of [['02·开发','IMPLEMENTED'],['04·修复','FIXED']]){const c=context(role,result,'05·验证');c.routing.implementationReviewRequired=false;c.CALLBACK_MODE='METADATA_CORRECTION';Object.assign(c.expected,{SOURCE_EXECUTION_RELAY_ID:'prior-execution',FIX_CYCLES:1});const r=send(c,result);assert.equal(r.request.threadId,c.RETURN_TO_THREAD_ID);assert.equal(r.body.FIX_CYCLES,1);}
  });
  test('new validation failure cannot bypass the director',()=>{
    for(const target of ['01·诊断','04·修复']){const c=context('05·验证','NEEDS_DIAGNOSIS',target);rejects(()=>send(c,'NEEDS_DIAGNOSIS'),'CALLBACK_CONTEXT_INVALID');}
  });
  return {total:rows.length,passed:rows.filter(x=>x.result==='PASS').length,failed:rows.filter(x=>x.result==='FAIL').length,rows};
}
