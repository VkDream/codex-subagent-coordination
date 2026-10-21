import assert from 'node:assert/strict';

// Synthetic thread IDs only. No messages, filesystem mutations or network calls.
export function runExtended(g) {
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
  for (const [name,prompt] of [
    ['duplicate key','A="x"；A="y"'],['alias key','CALLBACK_TARGET="x"'],['lowercase key','a="x"'],['bare value','A=x'],['object value','A={}'],['boolean value','A=true'],['null value','A=null'],['invalid escape','A="\\q"'],['leading prose','result A="x"'],['trailing prose','A="x" result'],['markdown wrapper','~~~\nA="x"\n~~~'],['trailing separator','A="x"；'],['double separator','A="x";;B="y"'],['empty value','A=""'],['whitespace value','A="  "'],['infinite numeric value','A=1e999'],['oversize capsule','A="'+'x'.repeat(65537)+'"'],['over 20 lines',Array.from({length:21},(_,i)=>'A'+i+'="x"').join('\n')]
  ]) test('parser rejects '+name,()=>rejects(()=>g.parseCapsule(prompt),'CALLBACK_FORMAT_INVALID'));
  test('CRLF and both separator forms preserve scalars',()=>assert.deepEqual({...g.parseCapsule('A="x"\r\nB=1;C="y"；D=2')},{A:'x',B:1,C:'y',D:2}));
  test('20 lines accepted exactly',()=>assert.equal(Object.keys(g.parseCapsule(Array.from({length:20},(_,i)=>'A'+i+'="x"').join('\n'))).length,20));
  test('render rejects more than 80 scalar fields',()=>rejects(()=>g.renderCapsule(Object.fromEntries(Array.from({length:81},(_,i)=>['A'+i,'x']))),'CALLBACK_FORMAT_INVALID'));
  test('nonplain fields rejected',()=>rejects(()=>g.renderCapsule(Object.assign(Object.create({unsafe:1}),{A:'x'})),'CALLBACK_FORMAT_INVALID'));
  for(const key of ['MCP_ROUTE','MCP_EVIDENCE','PROCESS_CLEANUP','VALIDATION_LEVEL','VALIDATION_RESULT','FIX_CYCLES','BLOCKER','RESULT_CODE']) test('required receipt field '+key+' missing is rejected',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const f=facts(c,'DIAGNOSIS_COMPLETE');delete f[key];assert.throws(()=>g.prepareCallback({context:c,fields:f}),e=>/^CALLBACK_/.test(e.code));});
  for(const value of [-1,1.5,'1',Number.MAX_SAFE_INTEGER+1]) test('canonical FIX_CYCLES rejects '+JSON.stringify(value)+' ('+typeof value+')',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');rejects(()=>send(c,'DIAGNOSIS_COMPLETE',{FIX_CYCLES:value}),'CALLBACK_FORMAT_INVALID');});
  test('canonical FIX_CYCLES accepts maximum safe integer',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');assert.equal(send(c,'DIAGNOSIS_COMPLETE',{FIX_CYCLES:Number.MAX_SAFE_INTEGER}).body.FIX_CYCLES,Number.MAX_SAFE_INTEGER);});
  test('retry increment past safe integer is rejected',()=>{const c=context('05·验证','FAILED','04·修复',undefined,Number.MAX_SAFE_INTEGER);delete c.routing.retryLimit;assert.throws(()=>send(c,'FAILED'),e=>/^CALLBACK_/.test(e.code));});
  test('nonincrementing route preserves maximum safe integer',()=>{const c=context('05·验证','VALIDATED','00·总监',undefined,Number.MAX_SAFE_INTEGER);delete c.routing.retryLimit;assert.equal(send(c,'VALIDATED').body.RELAY_RETRIES_USED,Number.MAX_SAFE_INTEGER);});
  test('extra send-request options are rejected',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const r=send(c,'DIAGNOSIS_COMPLETE');rejects(()=>g.validateRequest({context:c,request:{...r.request,model:'different'}}),'CALLBACK_FORMAT_INVALID');});
  test('missing send-request target is rejected',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');const r=send(c,'DIAGNOSIS_COMPLETE');rejects(()=>g.validateRequest({context:c,request:{prompt:r.request.prompt}}),'CALLBACK_FORMAT_INVALID');});
  for(const [key,value] of [['ACTUAL_CHANGES','changed source'],['VALIDATION_RESULT','PASS']])test('metadata correction rejects new '+key,()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.CALLBACK_MODE='METADATA_CORRECTION';c.expected={SOURCE_EXECUTION_RELAY_ID:'prior-execution',FIX_CYCLES:1};rejects(()=>send(c,'DIAGNOSIS_COMPLETE',{[key]:value}),'CALLBACK_CONTEXT_CONFLICT');});
  test('metadata correction cannot reuse source relay identity',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.CALLBACK_MODE='METADATA_CORRECTION';c.expected={SOURCE_EXECUTION_RELAY_ID:c.RELAY_ID,FIX_CYCLES:1};rejects(()=>send(c,'DIAGNOSIS_COMPLETE'),'CALLBACK_CONTEXT_CONFLICT');});
  test('metadata correction cannot reset original fix usage',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');c.CALLBACK_MODE='METADATA_CORRECTION';c.expected={SOURCE_EXECUTION_RELAY_ID:'prior-execution',FIX_CYCLES:3};rejects(()=>send(c,'DIAGNOSIS_COMPLETE',{FIX_CYCLES:0}),'CALLBACK_CONTEXT_CONFLICT');});
  test('revoked external approval is rejected',()=>{const c=context('05·验证','VALIDATED','00·总监');c.expected={...c.expected,EXECUTOR_KIND_ACTUAL:'EXTERNAL',APPROVAL_STATUS:'REVOKED',APPROVAL_UPDATE_ID:'prior-approval'};rejects(()=>send(c,'VALIDATED'),'CALLBACK_CONTEXT_CONFLICT');});
  test('hard stop without actual blocker is rejected',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');rejects(()=>send(c,'BLOCKED',{CALLBACK_KIND:'HARD_STOP',BLOCKER:'NONE'}),'CALLBACK_FORMAT_INVALID');});
  test('process cleanup must agree with ownership',()=>{const c=context('01·诊断','DIAGNOSIS_COMPLETE','03·审查');rejects(()=>send(c,'DIAGNOSIS_COMPLETE',{PROCESS_CLEANUP:'PASS'}),'CALLBACK_FORMAT_INVALID');});
  test('legacy quoted mixed syntax is rejected',()=>rejects(()=>g.parseLegacyCapsule('A="x"；B=y'),'CALLBACK_FORMAT_INVALID'));
  test('legacy duplicate identity is rejected',()=>rejects(()=>g.parseLegacyCapsule('PROJECT_ID=a；PROJECT_ID=b'),'CALLBACK_FORMAT_INVALID'));
  return {total:rows.length,passed:rows.filter(x=>x.result==='PASS').length,failed:rows.filter(x=>x.result==='FAIL').length,rows};
}
