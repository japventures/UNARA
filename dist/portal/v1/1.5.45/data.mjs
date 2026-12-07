import {title,STATUSES,FIRMS} from '../1.5.43/model.mjs';
const PREFIX='unara_v1_';
const FIELDS={projects:'id,title,status,development_route,disposition,client_id,contact_id,revision,created_at',services:'id,project_id,firm_key,title,start_month,end_month,start_on,end_on,template_id,revision,active,created_at',stages:'id,service_id,title,position,start_on,end_on,template_key',tasks:'id,stage_id,title,position,status,starts_on,due_on,assignee_label,template_key,optional,revision,predecessor_id,dependency_blocked,resolved_at'};
function taskDetails(input) {
  const normalizedTitle=title(input?.title,500);
  if(input.assignee_label!=null&&typeof input.assignee_label!=='string')throw new Error('Selecciona un responsable válido.');
  const assignee_label=input.assignee_label||null;
  if(assignee_label&&assignee_label.length>240)throw new Error('El responsable debe tener hasta 240 caracteres.');
  if(input.due_on!=null&&typeof input.due_on!=='string')throw new Error('Escribe una fecha válida.');
  const due_on=input.due_on?.trim()||null;
  if(due_on) {
    const date=/^\d{4}-\d{2}-\d{2}$/.test(due_on)?new Date(due_on+'T00:00:00Z'):null;
    if(!date||!Number.isFinite(date.getTime())||date.getUTCFullYear()<1||date.toISOString().slice(0,10)!==due_on)throw new Error('Escribe una fecha válida.');
  }
  const starts_on=input.starts_on?.trim()||null;if(starts_on&&(!/^\d{4}-\d{2}-\d{2}$/.test(starts_on)||!Number.isFinite(Date.parse(starts_on+'T00:00:00Z'))||new Date(starts_on+'T00:00:00Z').toISOString().slice(0,10)!==starts_on))throw Error('Escribe una fecha de inicio válida.');if(starts_on&&due_on&&due_on<starts_on)throw Error('El vencimiento no puede ser anterior al inicio.');return {title:normalizedTitle,starts_on,due_on,assignee_label};
}
export function createData(client) {
  if(typeof client?.from!=='function') throw new TypeError('Falta el cliente de datos.');
  async function read(result) {
    const r=await result;
    if(r.error){const error=Error(r.error.code==='40001'?'La información cambió. Actualiza antes de guardar.':['22023','23514','23503','P0001'].includes(r.error.code)?r.error.message||'Revisa la dependencia de la tarea.':'No se pudo confirmar la operación. Actualiza antes de intentarlo otra vez.');error.confirmedRejection=['42501','40001','22023','23514','23503','23505','P0001','40P01'].includes(r.error.code);throw error;}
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
    createProject(input,{id=crypto.randomUUID()}={}){return read(client.rpc('unara_v1_create_project_v2',{p_id:id,p_input:{title:title(input.title,240),development_route:input.development_route||null,disposition:input.disposition||'undecided',client_id:input.client_id||null,contact_id:input.contact_id||null}}));},
    updateProject(project,input){return read(client.rpc('unara_v1_update_project_v2',{p_id:project.id,p_expected_revision:project.revision,p_input:{title:title(input.title,240),development_route:input.development_route||null,disposition:input.disposition||'undecided',client_id:input.client_id||null,contact_id:input.contact_id||null}}));},
    createService(input){return add('services',{id:crypto.randomUUID(),project_id:input.project_id,firm_key:input.firm_key,title:title(input.title,240),start_month:input.start_month,end_month:input.end_month});},
    createStage(input){return add('stages',{id:crypto.randomUUID(),service_id:input.service_id,title:title(input.title,240),position:input.position});},
    createTask(input){return add('tasks',{id:input.id||crypto.randomUUID(),stage_id:input.stage_id,position:input.position,...taskDetails(input)});},
    async updateTask(task,status){
      if(!Object.hasOwn(STATUSES,status))throw new Error('Estado no válido.');
      if(!Number.isSafeInteger(task.revision)||task.revision<1)throw new Error('Actualiza la tarea antes de guardar.');
      const row=await read(table('tasks').update({status,revision:task.revision+1}).eq('id',task.id).eq('revision',task.revision).select().maybeSingle());
      if(!row)throw new Error('La tarea cambió. Actualiza para ver la versión actual.');
      return row;
    },
    async updateTaskWithDetails(task,input){
      if(!Object.hasOwn(STATUSES,input.status)||!Number.isSafeInteger(task.revision))throw Error('Actualiza la tarea antes de guardar.');
      const row=await read(table('tasks').update({...taskDetails(input),status:input.status,revision:task.revision+1}).eq('id',task.id).eq('revision',task.revision).select(FIELDS.tasks).maybeSingle());
      if(!row)throw Error('La tarea cambió. Actualiza antes de guardar.');return row;
    },
    async updateTaskDetails(task,input){
      const details=taskDetails({starts_on:task.starts_on,...input});
      if(!Number.isSafeInteger(task.revision)||task.revision<1)throw new Error('Actualiza la tarea antes de guardar.');
      const row=await read(table('tasks').update({...details,revision:task.revision+1}).eq('id',task.id).eq('revision',task.revision).select(FIELDS.tasks).maybeSingle());
      if(!row)throw new Error('La tarea cambió. Actualiza para ver la versión actual.');
      return row;
    },
    async archiveProject(project){return read(table('projects').update({status:'archived'}).eq('id',project.id).select().single());}
  };
}
