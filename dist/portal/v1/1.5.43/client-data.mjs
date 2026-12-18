import {FIRMS, STATUSES} from './model.mjs';

const PREFIX = 'unara_v1_';
const BUCKET = 'unara-v1-private';
const MAX_BYTES = 10 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEDIA_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
const FIELDS = Object.freeze({
  project_members: 'project_id,user_id,active',
  projects: 'id,title,status,development_route,disposition,created_at',
  services: 'id,project_id,firm_key,title,start_month,end_month,active,created_at',
  stages: 'id,service_id,title,position',
  tasks: 'id,stage_id,title,position,status,due_on,assignee_label,revision,dependency_blocked',
  client_task_shares: 'task_id,project_id,requires_client_action,active',
  documents: 'id,project_id,service_id,title,file_name,media_type,size_bytes,bucket_id,object_path,created_at,shared_with_client,active'
});
const empty = () => ({projects: [], services: [], stages: [], tasks: [], documents: [], taskShares: []});
const id = value => typeof value === 'string' && UUID.test(value);
const text = (value, max = 240) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const position = value => Number.isSafeInteger(value) && value >= 0;
const fail = () => { throw new Error('No se pudo confirmar la información del expediente. Vuelve a consultar.'); };
function uniqueRows(rows, key = 'id') {
  const seen = new Set();
  for (const row of rows) {
    if (!row || !id(row[key]) || seen.has(row[key])) fail();
    seen.add(row[key]);
  }
  return rows;
}
function validDate(value) {
  if (value === null) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() > 0 && date.toISOString().slice(0, 10) === value;
}
function validMonth(value) {
  if (value === null) return true;
  return (typeof value === 'number' || typeof value === 'string') && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 36;
}
function validDocument(row, projects, services) {
  if (!row || !id(row.id) || !projects.has(row.project_id) || !text(row.title) || (row.shared_with_client !== true || row.active !== true)) return false;
  if (row.service_id !== null && (!services.has(row.service_id) || services.get(row.service_id).project_id !== row.project_id)) return false;
  if (!text(row.file_name, 240) || /[\\/\x00-\x1f]/.test(row.file_name) || row.file_name === '.' || row.file_name === '..') return false;
  return row.bucket_id === BUCKET && MEDIA_TYPES.has(row.media_type)
    && Number.isSafeInteger(row.size_bytes) && row.size_bytes > 0 && row.size_bytes <= MAX_BYTES
    && row.object_path === `${row.project_id}/${row.id}/${row.file_name}`;
}

/** Read-only ordinary SDK adapter. RLS remains the authorization boundary. */
export function createClientData(client) {
  if (typeof client?.from !== 'function') throw new TypeError('Falta el cliente de datos.');
  let sequence = 0;
  let documents = new Map();
  const table = name => client.from(PREFIX + name).select(FIELDS[name]);
  async function read(query) {
    const result = await query;
    if (result?.error || !Array.isArray(result?.data)) fail();
    return result.data;
  }
  return Object.freeze({
    clear() {
      ++sequence;
      documents.clear();
    },
    async load(userId) {
      const current = ++sequence;
      documents = new Map();
      if (!id(userId)) fail();
      const members = await read(table('project_members').eq('user_id', userId).eq('active', true));
      if (members.some(row => !row || !id(row.project_id) || row.user_id !== userId || row.active !== true)) fail();
      const assigned = [...new Set(members.map(row => row.project_id))];
      if (!assigned.length) return empty();
      const projects = uniqueRows(await read(table('projects').in('id', assigned).eq('status', 'active').order('created_at')));
      if (projects.some(row => !assigned.includes(row.id) || !text(row.title) || row.status !== 'active' || ![null, 'shovel_ready', 'from_scratch'].includes(row.development_route) || !['undecided', 'sell', 'retain'].includes(row.disposition))) fail();
      if (!projects.length) return empty();
      const projectMap = new Map(projects.map(row => [row.id, row]));
      const projectIds = [...projectMap.keys()];
      const [services, taskShares, sharedDocuments] = await Promise.all([
        read(table('services').in('project_id', projectIds).eq('active', true).order('created_at')),
        read(table('client_task_shares').in('project_id', projectIds).eq('active', true)),
        read(table('documents').in('project_id', projectIds).eq('shared_with_client', true).eq('active', true).order('created_at'))
      ]);
      uniqueRows(services);
      if (services.some(row => !projectMap.has(row.project_id) || !text(row.title) || !Object.hasOwn(FIRMS, row.firm_key) || row.active !== true || !validMonth(row.start_month) || !validMonth(row.end_month) || (row.start_month !== null && row.end_month !== null && Number(row.end_month) < Number(row.start_month)))) fail();
      uniqueRows(taskShares, 'task_id');
      if (taskShares.some(row => !projectMap.has(row.project_id) || typeof row.requires_client_action !== 'boolean' || row.active !== true)) fail();
      const serviceMap = new Map(services.map(row => [row.id, row]));
      const stages = services.length ? uniqueRows(await read(table('stages').in('service_id', [...serviceMap.keys()]).order('position'))) : [];
      if (stages.some(row => !serviceMap.has(row.service_id) || !text(row.title) || !position(row.position))) fail();
      const stageMap = new Map(stages.map(row => [row.id, row]));
      const shareMap = new Map(taskShares.map(row => [row.task_id, row]));
      const tasks = stages.length && taskShares.length ? uniqueRows(await read(table('tasks').in('id', [...shareMap.keys()]).in('stage_id', [...stageMap.keys()]).order('position'))) : [];
      if (tasks.some(row => !stageMap.has(row.stage_id) || !shareMap.has(row.id) || shareMap.get(row.id).project_id !== serviceMap.get(stageMap.get(row.stage_id).service_id).project_id || !text(row.title, 500) || !position(row.position) || !Object.hasOwn(STATUSES, row.status) || typeof row.dependency_blocked !== 'boolean' || row.dependency_blocked && row.due_on !== null || !validDate(row.due_on) || (row.assignee_label !== null && !text(row.assignee_label)) || !Number.isSafeInteger(row.revision) || row.revision < 1)) fail();
      uniqueRows(sharedDocuments);
      if (sharedDocuments.some(row => !validDocument(row, projectMap, serviceMap))) fail();
      if (current !== sequence) fail();
      documents = new Map(sharedDocuments.map(row => [row.id, Object.freeze({...row})]));
      return {projects, services, stages, tasks, documents: sharedDocuments, taskShares: taskShares.filter(row => tasks.some(task => task.id === row.task_id))};
    },
    async downloadDocument(document) {
      const approved = documents.get(document?.id);
      if (!approved || Object.keys(approved).some(key => approved[key] !== document[key])) fail();
      if (typeof client.storage?.from !== 'function') throw new Error('La descarga privada no está disponible.');
      const current = sequence;
      // Recheck current visibility under RLS even if the portal still shows a stale row.
      const visible = await read(table('documents').eq('id', approved.id)
        .eq('project_id', approved.project_id).eq('active', true).eq('shared_with_client', true));
      if (sequence !== current || documents.get(approved.id) !== approved ||
          visible.length !== 1 || Object.keys(approved).some(key => visible[0]?.[key] !== approved[key])) fail();
      // QA enforces a second RLS check via its download gateway. Never fall back after denial.
      const gateway = client.supabaseUrl === 'https://wbdntytepknjmundveix.supabase.co';
      const result = gateway
        ? await client.functions.invoke('unara-client-download', {body:{id:approved.id}})
        : await client.storage.from(BUCKET).download(approved.object_path);
      if (current !== sequence || documents.get(approved.id) !== approved || result?.error) fail();
      const blob = result?.data;
      if (!(blob instanceof Blob) || blob.size !== approved.size_bytes) fail();
      return blob;
    }
  });
}
