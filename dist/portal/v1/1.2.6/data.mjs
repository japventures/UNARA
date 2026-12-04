import {title,STATUSES,FIRMS} from './model.mjs';
const PREFIX='unara_v1_';
const FIELDS={projects:'id,title,status,development_route,disposition,created_at',services:'id,project_id,firm_key,title,start_month,end_month,active,created_at',stages:'id,service_id,title,position',tasks:'id,stage_id,title,position,status,due_on,assignee_label,revision'};
function taskDetails(input) {
  const normalizedTitle=title(input?.title,500);
  if(input.assignee_label!=null&&typeof input.assignee_label!=='string')throw new Error('Escribe un responsable válido.');
  const assignee_label=input.assignee_label?.trim()||null;
  if(assignee_label&&assignee_label.length>240)throw new Error('El responsable debe tener hasta 240 caracteres.');
  if(input.due_on!=null&&typeof input.due_on!=='string')throw new Error('Escribe una fecha válida.');
  const due_on=input.due_on?.trim()||null;
  if(due_on) {
    const date=/^\d{4}-\d{2}-\d{2}$/.test(due_on)?new Date(due_on+'T00:00:00Z'):null;
    if(!date||!Number.isFinite(date.getTime())||date.getUTCFullYear()<1||date.toISOString().slice(0,10)!==due_on)throw new Error('Escribe una fecha válida.');
  }
  return {title:normalizedTitle,due_on,assignee_label};
}
export function createData(client) {
  if(typeof client?.from!=='function') throw new TypeError('Falta el cliente de datos.');
  async function read(result) {
    const r=await result;
    if(r.error) throw new Error('No se pudo confirmar la operación. Actualiza antes de intentarlo otra vez.');
    return r.data;
  }
  const table=name=>client.from(PREFIX+name);
  const add=(name,row)=>read(table(name).insert(row).select(FIELDS[name]).single());
  return {
    async isAdmin(userId){return Boolean(await read(table('admins').select('user_id').eq('user_id',userId).eq('active',true).maybeSingle()));},
    async load(){
      const names=['projects','services','stages','tasks'];
      const lists=await Promise.all(names.map(n=>read(table(n).select(FIELDS[n]).order(n==='projects'||n==='services'?'created_at':'position'))));
      if(lists.some(a=>!Array.isArray(a)))throw new Error('Respuesta de datos incompleta.');
      if(lists.some(rows=>rows.some(r=>!r||typeof r.id!=='string'||typeof r.title!=='string')) || lists[1].some(s=>!Object.hasOwn(FIRMS,s.firm_key)||typeof s.active!=='boolean') || lists[3].some(t=>!Object.hasOwn(STATUSES,t.status)||!Number.isSafeInteger(t.revision)||t.revision<1))throw new Error('Respuesta de datos incompleta.');
      return Object.fromEntries(names.map((n,i)=>[n,lists[i]]));
    },
    createProject(input,{id=crypto.randomUUID()}={}){if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw new Error('Referencia de proyecto no válida.');return add('projects',{id,title:title(input.title,240),development_route:input.development_route||null,disposition:input.disposition||'undecided'});},
    updateProject(project,input){return read(table('projects').update({title:title(input.title,240),development_route:input.development_route||null,disposition:input.disposition||'undecided'}).eq('id',project.id).select(FIELDS.projects).single());},
    createService(input){return add('services',{id:crypto.randomUUID(),project_id:input.project_id,firm_key:input.firm_key,title:title(input.title,240),start_month:input.start_month,end_month:input.end_month});},
    createStage(input){return add('stages',{id:crypto.randomUUID(),service_id:input.service_id,title:title(input.title,240),position:input.position});},
    createTask(input){return add('tasks',{id:crypto.randomUUID(),stage_id:input.stage_id,position:input.position,...taskDetails(input)});},
    async updateTask(task,status){
      if(!Object.hasOwn(STATUSES,status))throw new Error('Estado no válido.');
      if(!Number.isSafeInteger(task.revision)||task.revision<1)throw new Error('Actualiza la tarea antes de guardar.');
      const row=await read(table('tasks').update({status,revision:task.revision+1}).eq('id',task.id).eq('revision',task.revision).select().maybeSingle());
      if(!row)throw new Error('La tarea cambió. Actualiza para ver la versión actual.');
      return row;
    },
    async updateTaskDetails(task,input){
      const details=taskDetails(input);
      if(!Number.isSafeInteger(task.revision)||task.revision<1)throw new Error('Actualiza la tarea antes de guardar.');
      const row=await read(table('tasks').update({...details,revision:task.revision+1}).eq('id',task.id).eq('revision',task.revision).select(FIELDS.tasks).maybeSingle());
      if(!row)throw new Error('La tarea cambió. Actualiza para ver la versión actual.');
      return row;
    },
    async archiveProject(project){return read(table('projects').update({status:'archived'}).eq('id',project.id).select().single());}
  };
}
