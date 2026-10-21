// Local, side-effect-free callback formatting gate. This does not grant authority,
// check the live approval ledger, send messages, or provide durable deduplication.
const SKILLS = Object.freeze({
  '01·诊断': 'kb-role-diagnosis', '02·开发': 'kb-role-development',
  '03·审查': 'kb-role-review', '04·修复': 'kb-role-remediation',
  '05·验证': 'kb-role-validation',
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY = /^[A-Z][A-Z0-9_]*$/;
const ALIASES = new Set(['CALLBACK_STATUS', 'CALLBACK_TARGET', 'VALIDATED', 'SKILL',
  // Inbound dispatch routing cannot appear as a competing outbound route.
  'TARGET_THREAD_ID', 'RETURN_TO_THREAD_ID', 'HARD_STOP_RETURN_TO_THREAD_ID', 'EXECUTOR_KIND']);
const FACTS = ['SERVICE_TIER_ACTUAL', 'MCP_ROUTE', 'MCP_EVIDENCE', 'MCP_FALLBACK',
  'PROCESS_OWNERSHIP', 'PROCESS_CLEANUP', 'ACTUAL_CHANGES', 'VALIDATION_LEVEL',
  'VALIDATION_RESULT', 'FIX_CYCLES', 'FINDINGS_OR_RESOLUTION', 'UNKNOWN',
  'UNEXECUTED', 'BLOCKER', 'RECOMMENDED_NEXT_GATE', 'RESULT_CODE'];
const CHAIN = ['EXECUTOR_KIND_ACTUAL', 'CONTRACT_REVISION_EXECUTED',
  'APPROVAL_UPDATE_ID', 'APPROVAL_STATUS'];
const PLACEHOLDER = /^(?:UNKNOWN|NOT_RUN|N\/A|NONE|\.\.\.|待填|未知)$/i;

function reject(code, detail) {
  const error = new Error(`${code}: ${detail}`);
  error.code = code;
  throw error;
}
function record(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    reject('CALLBACK_FORMAT_INVALID', `${name} must be a plain object`);
  }
}
function textValue(value, name) {
  if (typeof value !== 'string' || !value.trim()) reject('CALLBACK_FORMAT_INVALID', `${name} missing/empty`);
}
function known(value, name) {
  textValue(value, name);
  if (PLACEHOLDER.test(value.trim())) reject('CALLBACK_CONTEXT_INVALID', `${name} must come from the dispatch/current contract`);
}
function exact(actual, expected, name) {
  if (actual !== expected) reject('CALLBACK_CONTEXT_CONFLICT', `${name} differs from the trusted context`);
}
function scalars(fields) {
  record(fields, 'fields');
  for (const [key, value] of Object.entries(fields)) {
    if (!KEY.test(key) || ALIASES.has(key)) reject('CALLBACK_FORMAT_INVALID', `noncanonical field ${key}`);
    if (typeof value === 'string') textValue(value, key);
    else if (typeof value !== 'number' || !Number.isFinite(value)) reject('CALLBACK_FORMAT_INVALID', `${key} must be a string or finite number`);
  }
}
// Route plans are supplied by the original dispatch, never by the callback.
// This validates routing only; the recipient still checks the live approval gate.
function implementationReviewRequired(context) {
  const plan = context.routing;
  if (plan !== undefined) {
    record(plan, 'routing');
    if (Object.hasOwn(plan, 'implementationReviewRequired') && typeof plan.implementationReviewRequired !== 'boolean') {
      reject('CALLBACK_CONTEXT_INVALID', 'routing.implementationReviewRequired must be a boolean from the current contract/original dispatch');
    }
  }
  return plan === undefined || !Object.hasOwn(plan, 'implementationReviewRequired') || plan.implementationReviewRequired;
}
function normalRoute(context, resultCode) {
  if (!UUID.test(context.HARD_STOP_RETURN_TO_THREAD_ID ?? '')) reject('CALLBACK_CONTEXT_INVALID', 'confirmed director is required for every normal callback');
  const reviewRequired = implementationReviewRequired(context);
  if (!reviewRequired && context.ROLE === '03·审查' && context.REVIEW_MODE === 'IMPLEMENTATION_REVIEW') reject('CALLBACK_CONTEXT_INVALID', 'no-review route cannot carry an implementation review callback; trusted dispatch must select one consistent route');
  if (context.routing === undefined || context.CALLBACK_MODE === 'METADATA_CORRECTION') {
    return {CALLBACK_TARGET_THREAD_ID: context.RETURN_TO_THREAD_ID};
  }
  const plan = context.routing;
  record(plan, 'routing'); record(plan.roles, 'routing.roles'); record(plan.onResult, 'routing.onResult');
  const ids = new Set();
  for (const [role, id] of Object.entries(plan.roles)) {
    if (!(role === '00·总监' || Object.hasOwn(SKILLS, role)) || !UUID.test(id) || ids.has(id)) {
      reject('CALLBACK_CONTEXT_INVALID', 'routing roles require distinct confirmed role/thread identities');
    }
    ids.add(id);
  }
  exact(plan.roles['00·总监'], context.HARD_STOP_RETURN_TO_THREAD_ID, 'routing director');
  if (!UUID.test(plan.roles[context.ROLE] ?? '')) reject('CALLBACK_CONTEXT_INVALID', 'routing source role missing');
  if (!Object.hasOwn(plan.onResult, resultCode)) reject('CALLBACK_CONTEXT_INVALID', 'result has no authorized route');
  const role = plan.onResult[resultCode];
  const directValidation = !reviewRequired && ((context.ROLE === '02·开发' && resultCode === 'IMPLEMENTED') || (context.ROLE === '04·修复' && resultCode === 'FIXED'));
  const allowed = context.ROLE === '03·审查'
    ? (context.REVIEW_MODE === 'CONTRACT_REVIEW' ? ['00·总监']
      : context.REVIEW_MODE === 'DIAGNOSIS_REVIEW' ? ['01·诊断', '02·开发', '04·修复', '00·总监']
      : ['01·诊断', '04·修复', '05·验证', '00·总监'])
    : context.ROLE === '01·诊断' ? ['03·审查', '00·总监']
    : context.ROLE === '05·验证' ? ['04·修复', '00·总监']
    : ['00·总监', ...(reviewRequired ? ['03·审查'] : directValidation ? ['05·验证'] : [])];
  if (!allowed.includes(role) || !UUID.test(plan.roles[role] ?? '')) reject('CALLBACK_CONTEXT_INVALID', 'role transition not allowed/registered');
  if (context.ROLE === '05·验证' && resultCode === 'NEEDS_DIAGNOSIS' && role !== '00·总监') reject('CALLBACK_CONTEXT_INVALID', 'new validation failure returns to the director to arrange diagnosis');
  if (context.ROLE === '03·审查' && context.REVIEW_MODE === 'DIAGNOSIS_REVIEW') {
    const destinations = {DIAGNOSIS_ACCEPTED: ['02·开发', '04·修复', '00·总监'], DIAGNOSIS_INCOMPLETE: ['01·诊断', '00·总监'], DIRECTOR_DECISION_REQUIRED: ['00·总监']};
    if (!Object.hasOwn(destinations, resultCode) || !destinations[resultCode].includes(role)) reject('CALLBACK_CONTEXT_INVALID', 'diagnosis outcome conflicts with its destination');
  }
  if (context.REVIEW_MODE === 'DIAGNOSIS_REVIEW' && ['02·开发', '04·修复'].includes(role) && plan.implementationAuthorized !== true) {
    reject('CALLBACK_CONTEXT_INVALID', 'diagnosis review cannot create implementation authority');
  }
  const hasRetryLimit = plan.retryLimit !== undefined && plan.retryLimit !== null;
  if (!Number.isSafeInteger(plan.retryUsed) || plan.retryUsed < 0 ||
      (hasRetryLimit && (!Number.isSafeInteger(plan.retryLimit) || plan.retryLimit < plan.retryUsed))) {
    reject('CALLBACK_CONTEXT_INVALID', 'shared retry usage must be a nonnegative safe integer; a configured limit must be a safe integer at least as large as usage');
  }
  const retry = role === '01·诊断' || (role === '04·修复' &&
    (context.ROLE === '05·验证' || (context.ROLE === '03·审查' && context.REVIEW_MODE === 'IMPLEMENTATION_REVIEW')));
  const used = plan.retryUsed + Number(retry);
  if (hasRetryLimit && used > plan.retryLimit) reject('CALLBACK_RETRY_EXHAUSTED', 'return the unresolved batch to the director; do not reset or extend the budget');
  return {CALLBACK_TARGET_THREAD_ID: plan.roles[role], CALLBACK_TARGET_ROLE: role, RELAY_RETRIES_USED: used};
}
function identity(context, kind, resultCode) {
  record(context, 'context');
  if (!Object.hasOwn(SKILLS, context.ROLE)) reject('CALLBACK_CONTEXT_INVALID', 'ROLE must be an exact 01–05 role');
  if (kind === 'COMPLETE' && (typeof context.CONTRACT_REVISION !== 'string' || !/^R[0-9]+$/.test(context.CONTRACT_REVISION))) reject('CALLBACK_CONTEXT_INVALID', 'CONTRACT_REVISION must be the current R<n> revision');
  const ids = {};
  for (const key of ['PROJECT_ID', 'MILESTONE_ID', 'RELAY_ID', 'MASTER_RUN', 'CONTRACT_REVISION']) {
    if (kind === 'HARD_STOP' && (typeof context[key] !== 'string' || !context[key].trim())) ids[key] = 'UNKNOWN';
    else { textValue(context[key], key); ids[key] = context[key]; }
    if (kind === 'COMPLETE') known(ids[key], key);
  }
  if (kind === 'COMPLETE' && !/^(?:[A-Za-z]:[\\/]|\\\\)/.test(ids.MASTER_RUN)) reject('CALLBACK_CONTEXT_INVALID', 'MASTER_RUN must be an absolute Windows path');
  // A rejected intake must still be able to report to the confirmed director even
  // when its normal return route is missing or corrupt.
  const route = kind === 'HARD_STOP'
    ? {CALLBACK_TARGET_THREAD_ID: context.HARD_STOP_RETURN_TO_THREAD_ID,
      RELAY_RETRIES_USED: Number.isSafeInteger(context.routing?.retryUsed) && context.routing.retryUsed >= 0 ? context.routing.retryUsed : 'UNKNOWN'}
    : normalRoute(context, resultCode);
  if (!UUID.test(route.CALLBACK_TARGET_THREAD_ID ?? '')) reject('CALLBACK_CONTEXT_INVALID', 'callback target must be an exact confirmed thread UUID');
  if (kind === 'COMPLETE' && context.ROLE === '03·审查' && context.REVIEW_MODE === 'CONTRACT_REVIEW') {
    exact(route.CALLBACK_TARGET_THREAD_ID, context.HARD_STOP_RETURN_TO_THREAD_ID, 'contract approval returns to director');
  }
  if (context.ROLE === '03·审查' && kind === 'COMPLETE' &&
      !['CONTRACT_REVIEW', 'IMPLEMENTATION_REVIEW', 'DIAGNOSIS_REVIEW'].includes(context.REVIEW_MODE)) {
    reject('CALLBACK_CONTEXT_INVALID', '03 requires REVIEW_MODE from the dispatch');
  }
  const mode = context.CALLBACK_MODE ?? 'STANDARD';
  if (!['STANDARD', 'METADATA_CORRECTION'].includes(mode)) reject('CALLBACK_CONTEXT_INVALID', 'unknown CALLBACK_MODE');
  return {
    ...ids, ROLE: context.ROLE,
    PRIMARY_SKILL: SKILLS[context.ROLE], CALLBACK_KIND: kind,
    CALLBACK_MODE: mode,
    ...route,
    ...(context.ROLE === '03·审查' && context.REVIEW_MODE ? {REVIEW_MODE: context.REVIEW_MODE} : {}),
  };
}
function chainKeys(context) {
  if (context.ROLE === '01·诊断' || (context.ROLE === '03·审查' && context.REVIEW_MODE === 'DIAGNOSIS_REVIEW')) return [];
  if (context.ROLE === '03·审查' && context.REVIEW_MODE === 'CONTRACT_REVIEW') return ['CONTRACT_REVISION_REVIEWED'];
  return [...CHAIN,
    ...(context.ROLE === '03·审查' || (context.ROLE === '05·验证' && implementationReviewRequired(context)) ? ['CONTRACT_REVISION_REVIEWED'] : []),
    ...(context.ROLE === '05·验证' ? ['CONTRACT_REVISION_VALIDATED'] : [])];
}
function check(context, fields) {
  scalars(fields);
  if (!['COMPLETE', 'HARD_STOP'].includes(fields.CALLBACK_KIND)) reject('CALLBACK_FORMAT_INVALID', 'CALLBACK_KIND must be COMPLETE or HARD_STOP');
  const bound = identity(context, fields.CALLBACK_KIND, fields.RESULT_CODE);
  for (const [key, value] of Object.entries(bound)) exact(fields[key], value, key);
  for (const key of FACTS) {
    if (key !== 'FIX_CYCLES') textValue(fields[key], key);
  }
  if (!Number.isSafeInteger(fields.FIX_CYCLES) || fields.FIX_CYCLES < 0) reject('CALLBACK_FORMAT_INVALID', 'FIX_CYCLES must be an explicit nonnegative integer');
  if (Object.hasOwn(fields, 'RELAY_RETRIES_USED') &&
      !(fields.CALLBACK_KIND === 'HARD_STOP' && fields.RELAY_RETRIES_USED === 'UNKNOWN') &&
      (!Number.isSafeInteger(fields.RELAY_RETRIES_USED) || fields.RELAY_RETRIES_USED < 0)) {
    reject('CALLBACK_FORMAT_INVALID', 'RELAY_RETRIES_USED must be a nonnegative safe integer; only a hard stop may preserve UNKNOWN');
  }
  if (!['fast', 'default', 'unknown'].includes(fields.SERVICE_TIER_ACTUAL)) reject('CALLBACK_FORMAT_INVALID', 'SERVICE_TIER_ACTUAL must be fast/default/unknown');
  if (fields.PROCESS_OWNERSHIP === 'NONE' && fields.PROCESS_CLEANUP !== 'NOT_NEEDED') reject('CALLBACK_FORMAT_INVALID', 'no owned processes: PROCESS_CLEANUP must be NOT_NEEDED');
  if (fields.PROCESS_OWNERSHIP !== 'NONE' && !/^(?:PASS|PERSISTENT_AUTHORIZED|UNKNOWN|FAILED:.+)$/.test(fields.PROCESS_CLEANUP)) reject('CALLBACK_FORMAT_INVALID', 'owned/unknown processes require an explicit cleanup outcome');
  if (fields.CALLBACK_KIND === 'HARD_STOP') {
    if (/^(NONE|N\/A)$/i.test(fields.BLOCKER.trim())) reject('CALLBACK_FORMAT_INVALID', 'HARD_STOP requires an actual blocker');
    // Preserve unknown or conflicting upstream values as evidence. The existing
    // intake gate, not this formatting helper, determines whether work may start.
    return fields;
  }
  const expected = context.expected ?? {};
  scalars(expected);
  if (context.ROLE === '05·验证' && !implementationReviewRequired(context) &&
      (Object.hasOwn(expected, 'CONTRACT_REVISION_REVIEWED') || Object.hasOwn(fields, 'CONTRACT_REVISION_REVIEWED'))) {
    reject('CALLBACK_CONTEXT_CONFLICT', 'direct execution-to-validation route must not carry implementation REVIEWED');
  }
  if (fields.CALLBACK_MODE === 'METADATA_CORRECTION') {
    known(expected.SOURCE_EXECUTION_RELAY_ID, 'context.expected.SOURCE_EXECUTION_RELAY_ID');
    textValue(fields.SOURCE_EXECUTION_RELAY_ID, 'SOURCE_EXECUTION_RELAY_ID');
    if (expected.SOURCE_EXECUTION_RELAY_ID === context.RELAY_ID) reject('CALLBACK_CONTEXT_CONFLICT', 'correction relay must differ from its source execution relay');
    if (!Number.isSafeInteger(expected.FIX_CYCLES) || expected.FIX_CYCLES < 0) reject('CALLBACK_CONTEXT_INVALID', 'metadata correction must bind the original FIX_CYCLES');
    if (fields.ACTUAL_CHANGES !== 'NONE' || fields.VALIDATION_RESULT !== 'NOT_RUN') reject('CALLBACK_CONTEXT_CONFLICT', 'metadata correction cannot claim new engineering changes or validation; reference source execution evidence');
  }
  for (const key of chainKeys(context)) {
    known(expected[key], `context.expected.${key}`);
    textValue(fields[key], key);
  }
  for (const [key, value] of Object.entries(expected)) {
    if (!Object.hasOwn(fields, key)) reject('CALLBACK_FORMAT_INVALID', `missing ${key}; never infer it from context.expected`);
    exact(fields[key], value, key);
  }
  const revisions = ['CONTRACT_REVISION_EXECUTED', 'CONTRACT_REVISION_REVIEWED', 'CONTRACT_REVISION_VALIDATED'].filter(key => Object.hasOwn(fields, key));
  for (const key of revisions) {
    if ((context.ROLE === '01·诊断' || (context.ROLE === '03·审查' && context.REVIEW_MODE === 'DIAGNOSIS_REVIEW')) && !Object.hasOwn(expected, key)) {
      reject('CALLBACK_CONTEXT_CONFLICT', 'diagnosis may only preserve stage revisions bound to actual upstream evidence');
    }
    if (!/^R[0-9]+$/.test(fields[key])) reject('CALLBACK_CONTEXT_CONFLICT', `${key} must be an actual R<n> revision`);
    exact(fields[key], fields.CONTRACT_REVISION, key);
  }
  if (chainKeys(context).includes('EXECUTOR_KIND_ACTUAL')) {
    if (!['INTERNAL_02', 'INTERNAL_04', 'EXTERNAL'].includes(fields.EXECUTOR_KIND_ACTUAL)) reject('CALLBACK_CONTEXT_CONFLICT', 'illegal executor source');
    if (context.ROLE === '02·开发') exact(fields.EXECUTOR_KIND_ACTUAL, 'INTERNAL_02', 'EXECUTOR_KIND_ACTUAL');
    if (context.ROLE === '04·修复') exact(fields.EXECUTOR_KIND_ACTUAL, 'INTERNAL_04', 'EXECUTOR_KIND_ACTUAL');
    if (!['APPROVED_ACTIVE', 'NOT_REQUIRED'].includes(fields.APPROVAL_STATUS)) reject('CALLBACK_CONTEXT_CONFLICT', 'illegal approval status');
    if (fields.APPROVAL_STATUS === 'NOT_REQUIRED') {
      if (fields.EXECUTOR_KIND_ACTUAL === 'EXTERNAL') reject('CALLBACK_CONTEXT_CONFLICT', 'external execution cannot skip prereview');
      exact(fields.APPROVAL_UPDATE_ID, 'NOT_REQUIRED', 'APPROVAL_UPDATE_ID');
    } else if (fields.APPROVAL_UPDATE_ID === 'NOT_REQUIRED') reject('CALLBACK_CONTEXT_CONFLICT', 'active approval cannot use NOT_REQUIRED');
  }
  if (context.ROLE === '02·开发') {
    if (!['FOCUSED', 'RISK_EXPANDED'].includes(fields.VALIDATION_BUDGET_ACTUAL)) reject('CALLBACK_FORMAT_INVALID', '02 requires VALIDATION_BUDGET_ACTUAL');
    textValue(fields.EXPAND_TRIGGER, 'EXPAND_TRIGGER');
  }
  if (context.ROLE === '03·审查' && context.REVIEW_MODE === 'DIAGNOSIS_REVIEW' &&
      !['DIAGNOSIS_ACCEPTED', 'DIAGNOSIS_INCOMPLETE', 'DIRECTOR_DECISION_REQUIRED'].includes(fields.RESULT_CODE)) {
    reject('CALLBACK_FORMAT_INVALID', 'diagnosis review must not claim contract approval or implementation acceptance');
  }
  if (context.ROLE === '03·审查' && context.REVIEW_MODE === 'CONTRACT_REVIEW' &&
      !['CONTRACT_APPROVED', 'CONTRACT_REVISION_REQUIRED'].includes(fields.RESULT_CODE)) {
    reject('CALLBACK_FORMAT_INVALID', 'contract review requires its canonical result code');
  }
  return fields;
}

// JSON scalar values keep semicolons, newlines, quotes, Unicode, and Windows
// paths inside evidence from becoming control fields. No substring matching.
export function renderCapsule(fields) {
  scalars(fields);
  const tokens = Object.entries(fields).map(([key, value]) => `${key}=${JSON.stringify(value)}`);
  const lines = [];
  for (let i = 0; i < tokens.length; i += 4) lines.push(tokens.slice(i, i + 4).join('；'));
  if (lines.length > 20) reject('CALLBACK_FORMAT_INVALID', 'capsule exceeds 20 lines; use precise evidence pointers');
  return lines.join('\n');
}

export function parseCapsule(prompt) {
  textValue(prompt, 'prompt');
  if (prompt.length > 65536 || prompt.split(/\r?\n/).length > 20) reject('CALLBACK_FORMAT_INVALID', 'capsule too large');
  const result = Object.create(null);
  const token = /([A-Z][A-Z0-9_]*)=("(?:[^"\\\r\n]|\\[^\r\n])*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/y;
  let pos = 0;
  while (pos < prompt.length) {
    token.lastIndex = pos;
    const match = token.exec(prompt);
    if (!match) reject('CALLBACK_FORMAT_INVALID', `invalid canonical field near offset ${pos}`);
    if (Object.hasOwn(result, match[1])) reject('CALLBACK_FORMAT_INVALID', `duplicate field ${match[1]}`);
    try { result[match[1]] = JSON.parse(match[2]); }
    catch { reject('CALLBACK_FORMAT_INVALID', `invalid JSON scalar ${match[1]}`); }
    pos = token.lastIndex;
    if (pos === prompt.length) break;
    const separator = /^(?:；|;|\r?\n)/.exec(prompt.slice(pos));
    if (!separator) reject('CALLBACK_FORMAT_INVALID', `unexpected content near offset ${pos}`);
    pos += separator[0].length;
    if (pos === prompt.length) reject('CALLBACK_FORMAT_INVALID', 'trailing separator');
  }
  scalars(result);
  return result;
}

export function prepareCallback({context, fields}) {
  scalars(fields);
  if (!['COMPLETE', 'HARD_STOP'].includes(fields.CALLBACK_KIND)) reject('CALLBACK_FORMAT_INVALID', 'CALLBACK_KIND must be explicit');
  const bound = identity(context, fields.CALLBACK_KIND, fields.RESULT_CODE);
  for (const [key, value] of Object.entries(bound)) {
    if (Object.hasOwn(fields, key)) exact(fields[key], value, key);
  }
  const complete = {...bound, ...fields};
  check(context, complete);
  const request = Object.freeze({threadId: complete.CALLBACK_TARGET_THREAD_ID, prompt: renderCapsule(complete)});
  validateRequest({context, request});
  return request;
}

export function validateRequest({context, request}) {
  record(request, 'request');
  if (Object.keys(request).sort().join(',') !== 'prompt,threadId') reject('CALLBACK_FORMAT_INVALID', 'send request must contain only threadId and prompt');
  const fields = check(context, parseCapsule(request.prompt));
  exact(request.threadId, fields.CALLBACK_TARGET_THREAD_ID, 'tool.threadId');
  return Object.freeze(fields);
}

// Explicit READ-ONLY compatibility for unambiguous historical KEY=bare-value
// capsules. Never retry a failed canonical parse through this branch implicitly.
// No alias inference, evidence fabrication, sending, or relay consumption.
export function parseLegacyCapsule(prompt) {
  textValue(prompt, 'prompt');
  if (prompt.length > 65536 || prompt.split(/\r?\n/).length > 20) reject('CALLBACK_FORMAT_INVALID', 'legacy capsule too large');
  const result = Object.create(null);
  for (const part of prompt.trimEnd().split(/[；;]|\r?\n/)) {
    const match = /^([A-Z][A-Z0-9_]*)=([^\r\n]+)$/.exec(part);
    if (!match || !match[2].trim()) reject('CALLBACK_FORMAT_INVALID', 'legacy capsule ambiguous; inspect the original evidence, do not guess');
    if (Object.hasOwn(result, match[1])) reject('CALLBACK_FORMAT_INVALID', `duplicate field ${match[1]}`);
    if (match[2].startsWith('"')) reject('CALLBACK_FORMAT_INVALID', 'quoted/mixed values require canonical parsing or source inspection');
    if (['FIX_CYCLES', 'RELAY_RETRIES_USED'].includes(match[1])) {
      if (match[1] === 'RELAY_RETRIES_USED' && match[2] === 'UNKNOWN') result[match[1]] = 'UNKNOWN';
      else {
        if (!/^(?:0|[1-9][0-9]*)$/.test(match[2]) || !Number.isSafeInteger(Number(match[2]))) reject('CALLBACK_FORMAT_INVALID', `legacy ${match[1]} is not an exact nonnegative safe integer`);
        result[match[1]] = Number(match[2]);
      }
    } else result[match[1]] = match[2];
  }
  if (result.RELAY_RETRIES_USED === 'UNKNOWN' && result.CALLBACK_KIND !== 'HARD_STOP') reject('CALLBACK_FORMAT_INVALID', 'legacy UNKNOWN retry usage requires HARD_STOP');
  scalars(result);
  return result;
}

export function validateLegacyRequest({context, request}) {
  record(request, 'request');
  if (Object.keys(request).sort().join(',') !== 'prompt,threadId') reject('CALLBACK_FORMAT_INVALID', 'legacy receipt must contain only threadId and prompt');
  const fields = parseLegacyCapsule(request.prompt);
  // CALLBACK_MODE did not exist in historical normal callbacks. This explicit
  // compatibility default cannot select correction mode or fill any evidence.
  if (!Object.hasOwn(fields, 'CALLBACK_MODE')) fields.CALLBACK_MODE = 'STANDARD';
  check(context, fields);
  exact(request.threadId, fields.CALLBACK_TARGET_THREAD_ID, 'tool.threadId');
  return Object.freeze(fields);
}
