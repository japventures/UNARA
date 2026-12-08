/** PRIVATE phase-56 candidate. Pure validation only; no RPCs or writes.
 * All canonical identities are CRM presentation identities, never Auth identities.
 * Digests are opaque server commitments: validate/bind them, do not reimplement
 * PostgreSQL jsonb serialization as a client-side digest algorithm.
 */
export const CRM_MERGE_SCHEMA_VERSION = 2;
export const PROFILE_FIELDS = Object.freeze({
  client: Object.freeze(['display_name', 'kind', 'email', 'phone', 'address']),
  person: Object.freeze(['display_name', 'email', 'phone'])
});
export const MAX_REVISION = 2147483646;
const MAX_ROWS = 100000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const CLIENT_KEYS = ['id', 'display_name', 'kind', 'email', 'phone', 'address', 'revision', 'created_at'];
const PERSON_KEYS = ['id', 'display_name', 'email', 'phone', 'revision'];
const CONTACT_KEYS = ['id', 'client_id', 'person_id', 'display_name', 'email', 'phone', 'role_label', 'revision'];
const PROJECT_KEYS = ['id', 'title', 'status', 'client_id', 'contact_id', 'revision', 'canonical_client_id', 'canonical_person_id'];
const PREVIEW_KEYS = ['schema_version', 'owner_id', 'kind', 'source_ids', 'survivor_id', 'snapshot_digest', 'scope', 'conflicts', 'server_now'];
const PREPARED_KEYS = ['schema_version', 'owner_id', 'request_id', 'plan_id', 'kind', 'source_ids', 'survivor_id', 'member_ids', 'snapshot_digest', 'plan_digest', 'resolutions', 'expires_at', 'state'];
const RECEIPT_KEYS = ['schema_version', 'owner_id', 'request_id', 'plan_id', 'kind', 'survivor_id', 'plan_digest', 'canonical_revision', 'member_ids', 'state', 'applied_at'];
const directories = new WeakMap();
const previews = new WeakMap();
const plans = new WeakMap();

export class MergeDTOError extends TypeError {
  constructor(path, reason = 'invalid') {
    super('Invalid CRM merge DTO at ' + path + ': ' + reason);
    this.name = 'MergeDTOError';
    this.code = 'invalid';
    this.path = path;
  }
}
function requireValue(ok, path, reason) { if (!ok) throw new MergeDTOError(path, reason); }
function plain(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
// Clone only JSON data. Reject accessors, symbols, holes, cycles and exotic objects
// rather than executing a getter or silently discarding an attacker-supplied key.
function jsonClone(value) {
  const ancestors = new Set(); let nodes = 0;
  function copy(v, path, depth) {
    requireValue(++nodes <= 1500000 && depth <= 32, path, 'size limit');
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'string') { requireValue(v.length <= 100000, path, 'string limit'); return v; }
    if (typeof v === 'number') { requireValue(Number.isFinite(v), path); return v; }
    requireValue(typeof v === 'object' && !ancestors.has(v), path, 'JSON data required');
    requireValue(Array.isArray(v) || plain(v), path, 'plain JSON required');
    ancestors.add(v);
    const keys = Reflect.ownKeys(v);
    requireValue(keys.every(k => typeof k === 'string'), path, 'symbol key');
    let out;
    if (Array.isArray(v)) {
      requireValue(v.length <= MAX_ROWS && keys.length === v.length + 1, path, 'sparse or extended array');
      out = [];
      for (let i = 0; i < v.length; i++) {
        const d = Object.getOwnPropertyDescriptor(v, String(i));
        requireValue(d && d.enumerable && Object.hasOwn(d, 'value'), path, 'data property required');
        out.push(copy(d.value, path + '[' + i + ']', depth + 1));
      }
    } else {
      out = {};
      for (const k of keys) {
        const d = Object.getOwnPropertyDescriptor(v, k);
        requireValue(!['__proto__', 'prototype', 'constructor'].includes(k)
          && d.enumerable && Object.hasOwn(d, 'value'), path, 'data property required');
        out[k] = copy(d.value, path + '.' + k, depth + 1);
      }
    }
    ancestors.delete(v); return out;
  }
  return copy(value, '$', 0);
}
function freeze(v) {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    for (const child of Object.values(v)) freeze(child);
    Object.freeze(v);
  }
  return v;
}
function exact(v, keys, path) {
  requireValue(plain(v), path, 'object required');
  const actual = Object.keys(v);
  requireValue(actual.length === keys.length && keys.every(k => Object.hasOwn(v, k)), path, 'unexpected or missing field');
}
function uuid(v, path) { requireValue(typeof v === 'string' && v.length === 36 && UUID.test(v), path, 'lowercase UUID required'); }
function nullableUUID(v, path) { if (v !== null) uuid(v, path); }
function digest(v, path) { requireValue(typeof v === 'string' && v.length === 64 && DIGEST.test(v), path, 'lowercase SHA-256 digest required'); }
function integer(v, min, max, path) { requireValue(Number.isSafeInteger(v) && v >= min && v <= max, path, 'integer out of range'); }
function revision(v, path) { integer(v, 1, MAX_REVISION, path); }
function text(v, max, path, required = false) {
  requireValue(typeof v === 'string' && [...v].length <= max && (!required || v.trim().length > 0), path, 'text out of range');
}
function timestamp(v, path) {
  requireValue(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})(?![\s\S])/.test(v), path, 'RFC3339 timestamp required');
  const [year, month, day] = v.slice(0, 10).split('-').map(Number);
  const maxDay = new Date(Date.UTC(year === 0 ? 400 : year, month, 0)).getUTCDate();
  requireValue(year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= maxDay
    && Number(v.slice(11, 13)) <= 23 && Number(v.slice(14, 16)) <= 59 && Number(v.slice(17, 19)) <= 59
    && Number.isFinite(Date.parse(v)), path, 'invalid calendar timestamp');
  const offset = v.match(/[+-](\d{2}):(\d{2})$/);
  requireValue(!offset || Number(offset[1]) <= 14 && Number(offset[2]) <= 59
    && (Number(offset[1]) < 14 || Number(offset[2]) === 0), path, 'invalid timezone offset');
}
function array(v, path) { requireValue(Array.isArray(v) && v.length <= MAX_ROWS, path, 'array required'); }
function ids(v, path, { min = 0, max = MAX_ROWS, sorted = false } = {}) {
  array(v, path); integer(v.length, min, max, path);
  v.forEach((id, i) => uuid(id, path + '[' + i + ']'));
  requireValue(new Set(v).size === v.length, path, 'duplicate identity');
  requireValue(!sorted || v.every((id, i) => i === 0 || v[i - 1] < id), path, 'identities must be sorted');
}
function owner(v, ownerId) {
  uuid(ownerId, 'context.ownerId'); uuid(v.owner_id, '$.owner_id');
  requireValue(v.owner_id === ownerId && v.schema_version === 2, '$', 'owner or schema mismatch');
}
function kind(v, path) { requireValue(v === 'client' || v === 'person', path, 'unsupported identity kind'); }
function profile(v, type, path, canonical = false) {
  exact(v, [...(type === 'client' ? CLIENT_KEYS : PERSON_KEYS), ...(canonical ? ['member_ids', 'grouped'] : [])], path);
  uuid(v.id, path + '.id'); revision(v.revision, path + '.revision');
  text(v.display_name, 240, path + '.display_name', true);
  // Read limits retain historical source values; these are not input validators.
  text(v.email, 320, path + '.email'); text(v.phone, 80, path + '.phone');
  if (type === 'client') {
    requireValue(['individual', 'business'].includes(v.kind), path + '.kind');
    text(v.address, 16384, path + '.address'); timestamp(v.created_at, path + '.created_at');
  }
  if (canonical) {
    ids(v.member_ids, path + '.member_ids', { min: 1 });
    requireValue(typeof v.grouped === 'boolean' && v.member_ids.includes(v.id), path, 'invalid canonical membership');
    requireValue(v.grouped || v.member_ids.length === 1, path, 'ungrouped identity has aliases');
  }
}
function contact(v, path) {
  exact(v, CONTACT_KEYS, path);
  for (const key of ['id', 'client_id', 'person_id']) uuid(v[key], path + '.' + key);
  revision(v.revision, path + '.revision'); text(v.display_name, 240, path + '.display_name', true);
  text(v.email, 320, path + '.email'); text(v.phone, 80, path + '.phone'); text(v.role_label, 240, path + '.role_label');
}
function project(v, path) {
  exact(v, PROJECT_KEYS, path); uuid(v.id, path + '.id'); revision(v.revision, path + '.revision');
  text(v.title, 240, path + '.title', true); text(v.status, 80, path + '.status', true);
  for (const key of ['client_id', 'contact_id', 'canonical_client_id', 'canonical_person_id']) nullableUUID(v[key], path + '.' + key);
}
function rows(v, path, validator) {
  array(v, path); v.forEach((row, i) => validator(row, path + '[' + i + ']'));
  requireValue(new Set(v.map(row => row.id)).size === v.length, path, 'duplicate row');
  return new Map(v.map(row => [row.id, row]));
}
function stable(v) {
  return JSON.stringify(v && typeof v === 'object' ? Array.isArray(v) ? v.map(x => JSON.parse(stable(x)))
    : Object.fromEntries(Object.keys(v).sort().map(key => [key, JSON.parse(stable(v[key]))])) : v);
}
function equal(a, b) { return stable(a) === stable(b); }
function sameIDs(a, b, path) {
  const expected = new Set(b);
  requireValue(a.length === b.length && a.every(id => expected.has(id)), path, 'identity set mismatch');
}
function sameRows(a, b, path) {
  requireValue(a.length === b.length, path, 'missing or extra scope row');
  // Canonical membership is a set in READ/PREVIEW; only plan vectors have
  // an explicit sorted wire requirement.
  const comparable = row => Object.hasOwn(row, 'member_ids') ? { ...row, member_ids: [...row.member_ids].sort() } : row;
  const expected = new Map(b.map(row => [row.id, comparable(row)]));
  requireValue(a.every(row => expected.has(row.id) && equal(comparable(row), expected.get(row.id))), path, 'scope differs from complete directory');
}
function partition(canonical, raw, path) {
  const map = new Map();
  for (const root of canonical) {
    if (!root.grouped) {
      const { member_ids, grouped, ...ungrouped } = root;
      requireValue(equal(ungrouped, raw.get(root.id)), path, 'ungrouped profile differs from source');
    }
    for (const member of root.member_ids) {
    requireValue(raw.has(member) && !map.has(member), path, 'dangling, cyclic or duplicate membership');
    map.set(member, root.id);
    }
  }
  requireValue(map.size === raw.size, path, 'incomplete membership partition');
  return map;
}

/** Validate a complete read and every raw/computed foreign-key relationship. */
export function validateDirectoryRead(raw, { ownerId } = {}) {
  const v = jsonClone(raw);
  exact(v, ['schema_version', 'owner_id', 'complete', 'counts', 'source_clients', 'source_people', 'source_contacts', 'clients', 'people', 'projects', 'server_now'], '$');
  owner(v, ownerId); requireValue(v.complete === true, '$.complete', 'truncated directory');
  exact(v.counts, ['clients', 'people', 'contacts', 'projects'], '$.counts');
  const rawClients = rows(v.source_clients, '$.source_clients', (row, path) => profile(row, 'client', path));
  const rawPeople = rows(v.source_people, '$.source_people', (row, path) => profile(row, 'person', path));
  const rawContacts = rows(v.source_contacts, '$.source_contacts', contact);
  rows(v.clients, '$.clients', (row, path) => profile(row, 'client', path, true));
  rows(v.people, '$.people', (row, path) => profile(row, 'person', path, true));
  rows(v.projects, '$.projects', project); timestamp(v.server_now, '$.server_now');
  for (const [key, source] of Object.entries({ clients: v.source_clients, people: v.source_people, contacts: v.source_contacts, projects: v.projects })) {
    integer(v.counts[key], 0, MAX_ROWS, '$.counts.' + key);
    requireValue(v.counts[key] === source.length, '$.counts.' + key, 'truncated or inconsistent count');
  }
  const clientRoots = partition(v.clients, rawClients, '$.clients');
  const personRoots = partition(v.people, rawPeople, '$.people');
  const rawPairs = new Set();
  for (const row of v.source_contacts) {
    const person = rawPeople.get(row.person_id), pair = row.person_id + ':' + row.client_id;
    requireValue(rawClients.has(row.client_id) && person && !rawPairs.has(pair), '$.source_contacts', 'invalid raw association');
    rawPairs.add(pair);
    requireValue(['display_name', 'email', 'phone'].every(field => row[field] === person[field]), '$.source_contacts', 'copied fields differ from raw person');
  }
  for (const row of v.projects) {
    requireValue(row.client_id === null || rawClients.has(row.client_id), '$.projects', 'dangling raw client');
    const linked = row.contact_id === null ? null : rawContacts.get(row.contact_id);
    requireValue(row.contact_id === null || linked && linked.client_id === row.client_id, '$.projects', 'incompatible raw project tuple');
    requireValue(row.canonical_client_id === (row.client_id === null ? null : clientRoots.get(row.client_id))
      && row.canonical_person_id === (linked === null ? null : personRoots.get(linked.person_id)), '$.projects', 'forged canonical tuple');
  }
  freeze(v); directories.set(v, { ownerId, clientRoots, personRoots }); return v;
}
function directoryContext(directory, ownerId) {
  requireValue(directories.has(directory) && directories.get(directory).ownerId === ownerId, 'context.directory', 'validated complete directory required');
  return directory;
}
function previewContext(preview, ownerId) {
  requireValue(previews.has(preview) && previews.get(preview).ownerId === ownerId, 'context.preview', 'validated comparison preview required');
  return preview;
}
function selection(v, path) {
  kind(v.kind, path + '.kind'); ids(v.source_ids, path + '.source_ids', { min: 2, max: 10, sorted: true });
  uuid(v.survivor_id, path + '.survivor_id');
  requireValue(v.source_ids.includes(v.survivor_id), path + '.survivor_id', 'survivor is not selected');
}
function expectedConflicts(roots, type) {
  return PROFILE_FIELDS[type].filter(field => new Set(roots.map(row => row[field])).size > 1)
    .map(field => ({ field, values: roots.map(row => ({ source_id: row.id, value: row[field] })) }));
}

/** Compare the server preview to the complete read; no truncated scope is accepted. */
export function validateMergePreview(raw, { ownerId, directory, kind: expectedKind, sourceIds, survivorId } = {}) {
  const full = directoryContext(directory, ownerId), v = jsonClone(raw);
  exact(v, PREVIEW_KEYS, '$'); owner(v, ownerId); selection(v, '$');
  digest(v.snapshot_digest, '$.snapshot_digest'); timestamp(v.server_now, '$.server_now');
  if (expectedKind !== undefined) requireValue(v.kind === expectedKind, '$.kind', 'unexpected operation');
  if (sourceIds !== undefined) requireValue(equal(v.source_ids, sourceIds), '$.source_ids', 'unexpected selection');
  if (survivorId !== undefined) requireValue(v.survivor_id === survivorId, '$.survivor_id', 'unexpected survivor');
  exact(v.scope, ['roots', 'members', 'records', 'contacts', 'projects'], '$.scope');
  rows(v.scope.roots, '$.scope.roots', (row, path) => profile(row, v.kind, path, true));
  ids(v.scope.members, '$.scope.members', { min: 2 });
  rows(v.scope.records, '$.scope.records', (row, path) => profile(row, v.kind, path));
  rows(v.scope.contacts, '$.scope.contacts', contact); rows(v.scope.projects, '$.scope.projects', project);
  const canonical = v.kind === 'client' ? full.clients : full.people;
  const roots = canonical.filter(row => v.source_ids.includes(row.id));
  requireValue(roots.length === v.source_ids.length, '$.source_ids', 'only canonical roots may be selected');
  const members = roots.flatMap(row => row.member_ids), memberSet = new Set(members);
  const records = (v.kind === 'client' ? full.source_clients : full.source_people).filter(row => memberSet.has(row.id));
  const contacts = full.source_contacts.filter(row => memberSet.has(v.kind === 'client' ? row.client_id : row.person_id));
  const contactSet = new Set(contacts.map(row => row.id));
  const projects = full.projects.filter(row => v.kind === 'client' ? memberSet.has(row.client_id) : contactSet.has(row.contact_id));
  sameRows(v.scope.roots, roots, '$.scope.roots'); sameIDs(v.scope.members, members, '$.scope.members');
  sameRows(v.scope.records, records, '$.scope.records'); sameRows(v.scope.contacts, contacts, '$.scope.contacts');
  sameRows(v.scope.projects, projects, '$.scope.projects');
  array(v.conflicts, '$.conflicts');
  const conflictFields = new Set();
  for (const [i, conflict] of v.conflicts.entries()) {
    const path = '$.conflicts[' + i + ']'; exact(conflict, ['field', 'values'], path);
    requireValue(PROFILE_FIELDS[v.kind].includes(conflict.field) && !conflictFields.has(conflict.field), path, 'unknown or duplicate conflict');
    conflictFields.add(conflict.field); array(conflict.values, path + '.values');
    const sources = new Set();
    for (const value of conflict.values) {
      exact(value, ['source_id', 'value'], path + '.values'); uuid(value.source_id, path + '.values.source_id');
      requireValue(typeof value.value === 'string' && !sources.has(value.source_id), path + '.values', 'duplicate or non-text conflict value');
      sources.add(value.source_id);
    }
  }
  const expected = expectedConflicts(roots, v.kind);
  requireValue(v.conflicts.length === expected.length, '$.conflicts', 'missing or extra conflict');
  for (const conflict of v.conflicts) {
    const match = expected.find(row => row.field === conflict.field);
    requireValue(match && conflict.values.length === match.values.length && conflict.values.every(row => match.values.some(e => equal(e, row))), '$.conflicts', 'conflict values differ from roots');
  }
  freeze(v); previews.set(v, { ownerId, directory: full }); return v;
}
function resolutionsShape(raw, type, sourceIDs, path) {
  exact(raw, PROFILE_FIELDS[type], path);
  for (const field of PROFILE_FIELDS[type]) {
    uuid(raw[field], path + '.' + field);
    requireValue(sourceIDs.includes(raw[field]), path + '.' + field, 'resolution must select a source root');
  }
}
export function validateMergeResolutions(raw, preview) {
  requireValue(previews.has(preview), 'context.preview', 'validated comparison preview required');
  const v = jsonClone(raw); resolutionsShape(v, preview.kind, preview.source_ids, '$'); return freeze(v);
}
function preparedShape(v, ownerId, requestId) {
  exact(v, PREPARED_KEYS, '$'); owner(v, ownerId); selection(v, '$');
  uuid(v.request_id, '$.request_id'); uuid(requestId, 'context.requestId');
  requireValue(v.request_id === requestId, '$.request_id', 'request mismatch');
  uuid(v.plan_id, '$.plan_id');
  ids(v.member_ids, '$.member_ids', { min: 2, sorted: true });
  requireValue(v.source_ids.every(id => v.member_ids.includes(id)), '$.member_ids', 'source root missing from members');
  digest(v.snapshot_digest, '$.snapshot_digest'); digest(v.plan_digest, '$.plan_digest');
  resolutionsShape(v.resolutions, v.kind, v.source_ids, '$.resolutions'); timestamp(v.expires_at, '$.expires_at');
  requireValue(v.state === 'prepared', '$.state');
}
// Core recovery deliberately carries no preview or business-field values.
// Decoding alone never authorizes a confirm attempt.
export function decodePreparedPlanCore(raw, { ownerId, requestId } = {}) {
  const v = jsonClone(raw); preparedShape(v, ownerId, requestId);
  freeze(v); plans.set(v, { ownerId, preview: null }); return v;
}
/** Bind the immutable prepared plan to the exact preview and field choices. */
export function validatePreparedPlan(raw, { ownerId, requestId, preview, resolutions } = {}) {
  previewContext(preview, ownerId);
  const chosen = validateMergeResolutions(resolutions, preview), v = jsonClone(raw);
  preparedShape(v, ownerId, requestId);
  requireValue(v.kind === preview.kind && equal(v.source_ids, preview.source_ids) && v.survivor_id === preview.survivor_id
    && v.snapshot_digest === preview.snapshot_digest && equal(v.resolutions, chosen), '$', 'prepared plan differs from intent');
  sameIDs(v.member_ids, preview.scope.members, '$.member_ids');
  requireValue(Date.parse(v.expires_at) > Date.parse(preview.server_now), '$.expires_at', 'plan already expired at preview');
  freeze(v); plans.set(v, { ownerId, preview }); return v;
}
function planContext(plan, ownerId) {
  requireValue(plans.has(plan) && plans.get(plan).ownerId === ownerId, 'context.plan', 'validated immutable prepared plan required');
  return plans.get(plan).preview;
}
/** Confirm is explicit: callers invoke this immediately before their RPC. */
export function assertPreparedPlanCurrent(plan, { ownerId, now } = {}) {
  const preview = planContext(plan, ownerId);
  requireValue(preview !== null, 'context.preview', 'fresh comparison binding required before confirmation');
  timestamp(now, 'context.now');
  requireValue(Date.parse(now) < Date.parse(plan.expires_at), '$.expires_at', 'prepared plan expired');
  return plan;
}
export function validateMergeReceipt(raw, { ownerId, plan } = {}) {
  planContext(plan, ownerId); const v = jsonClone(raw);
  exact(v, RECEIPT_KEYS, '$'); owner(v, ownerId);
  for (const key of ['request_id', 'plan_id', 'survivor_id']) uuid(v[key], '$.' + key);
  kind(v.kind, '$.kind'); digest(v.plan_digest, '$.plan_digest'); revision(v.canonical_revision, '$.canonical_revision');
  ids(v.member_ids, '$.member_ids', { min: 2, sorted: true }); timestamp(v.applied_at, '$.applied_at');
  requireValue(v.state === 'applied' && ['request_id', 'plan_id', 'kind', 'survivor_id', 'plan_digest'].every(key => v[key] === plan[key]), '$', 'receipt differs from prepared plan');
  requireValue(equal(v.member_ids, plan.member_ids), '$.member_ids', 'receipt membership differs from plan'); return freeze(v);
}
/** found:false is an observation, never proof that an in-flight request rolled back. */
export function validateMergeStatus(raw, { ownerId, requestId, preview, resolutions, plan } = {}) {
  const v = jsonClone(raw);
  exact(v, ['schema_version', 'owner_id', 'request_id', 'found', 'state', 'plan', 'result'], '$');
  owner(v, ownerId); uuid(requestId, 'context.requestId'); uuid(v.request_id, '$.request_id');
  requireValue(v.request_id === requestId && typeof v.found === 'boolean', '$', 'request mismatch');
  if (!v.found) {
    requireValue(v.state === null && v.plan === null && v.result === null, '$', 'inconsistent absent receipt');
    return freeze(v);
  }
  requireValue(v.state === 'prepared' || v.state === 'applied', '$.state');
  if (plan !== undefined) {
    const boundPreview = planContext(plan, ownerId);
    if (preview === undefined) preview = boundPreview;
    if (resolutions === undefined) resolutions = plan.resolutions;
  }
  const parsedPlan = preview !== undefined && preview !== null
    ? validatePreparedPlan(v.plan, { ownerId, requestId, preview, resolutions: resolutions ?? v.plan?.resolutions })
    : decodePreparedPlanCore(v.plan, { ownerId, requestId });
  if (plan !== undefined) requireValue(equal(parsedPlan, plan), '$.plan', 'immutable plan changed');
  if (v.state === 'prepared') requireValue(v.result === null, '$.result', 'prepared request has applied result');
  else v.result = validateMergeReceipt(v.result, { ownerId, plan: parsedPlan });
  v.plan = parsedPlan; return freeze(v);
}
