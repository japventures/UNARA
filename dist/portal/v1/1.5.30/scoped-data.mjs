// Company-scoped portal transport. Ordinary authenticated RPCs only.
// This adapter never reads core tables, client directories, documents or finance.
const FIRMS=new Set(['vision_accounts','legalkey','northreach','amplify','smartketing','umber','casa_norte']);
const STATUSES=new Set(['pending','in_progress','blocked','completed','not_applicable']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMEOUT=45000,MAX_REVISION=2147483647;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>obj(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>typeof v==='string'&&UUID.test(v)?v.toLowerCase():null;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const position=v=>Number.isSafeInteger(v)&&v>=0;
const date=v=>{
 if(v===null)return true;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.getUTCFullYear()>0&&d.toISOString().slice(0,10)===v;
};
const month=v=>v===null||(typeof v==='number'||typeof v==='string')&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=36;
function failure(kind,{attempted=false,confirmedRejection=false}={}){
 const messages={access:'Tu acceso cambió. Actualiza el portal para confirmar tus permisos.',stale:'La sesión o la vista cambió. El resultado no se mostrará.',
  invalid:'Revisa la tarea y el estado seleccionado.',conflict:'La tarea cambió. Actualiza antes de guardar.',read:'No se pudo consultar tu espacio. Vuelve a actualizar.',
  uncertain:'No se confirmó el cambio. Actualiza antes de volver a editar.',timeout:'La consulta tardó demasiado. Vuelve a actualizar.'};
 const e=new Error(messages[kind]||messages.read);e.name='ScopedPortalDataError';e.code='scoped_'+kind;
 e.denied=kind==='access';e.stale=kind==='stale';e.uncertain=attempted&&!confirmedRejection;
 e.confirmedRejection=confirmedRejection;e.attempted=attempted;e.notAttempted=!attempted;e.retryable=false;return e;
}
const guard=current=>{let ok=false;try{ok=current()===true;}catch{}if(!ok)throw failure('stale');};
function budget(current){
 let timer;const controller=new AbortController(),deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(failure('timeout'));},TIMEOUT);});
 const run=async factory=>{guard(current);const value=await Promise.race([factory(controller.signal),deadline]);guard(current);return value;};
 return {run,check:()=>guard(current),close:()=>{clearTimeout(timer);controller.abort();}};
}
function queryError(error,{attempted=false}={}){
 if(error?.name==='ScopedPortalDataError')return error;
 const code=String(error?.code||''),status=Number(error?.status);
 if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||[401,403].includes(status))return failure('access',{attempted,confirmedRejection:true});
 if(['40001','40P01'].includes(code))return failure('conflict',{attempted,confirmedRejection:true});
 if(['22023','22003','22P02','23503','23505','23514','P0001'].includes(code))return failure('invalid',{attempted,confirmedRejection:true});
 return failure(attempted?'uncertain':'read',{attempted});
}
function decodeSelf(raw,owner){
 if(!exact(raw,['owner_id','mode','memberships','capabilities'])||id(raw.owner_id)!==owner||
  !['admin','scoped','shell','legacy'].includes(raw.mode)||!Array.isArray(raw.memberships)||
  !exact(raw.capabilities,['can_manage_team','can_view','can_edit_tasks'])||
  Object.values(raw.capabilities).some(v=>typeof v!=='boolean'))throw failure('read');
 const seen=new Set(),memberships=raw.memberships.map(row=>{
  if(!exact(row,['firm_key','role_key'])||!FIRMS.has(row.firm_key)||seen.has(row.firm_key)||![null,'viewer','operator'].includes(row.role_key))throw failure('read');
  seen.add(row.firm_key);return Object.freeze({firm_key:row.firm_key,role_key:row.role_key});
 });
 return Object.freeze({owner_id:owner,mode:raw.mode,memberships:Object.freeze(memberships),capabilities:Object.freeze({...raw.capabilities})});
}
export function scopedAccessFingerprint(self){
 return JSON.stringify([self.owner_id,self.mode,[...self.memberships].sort((a,b)=>a.firm_key.localeCompare(b.firm_key)).map(v=>[v.firm_key,v.role_key]),
  self.capabilities.can_manage_team,self.capabilities.can_view,self.capabilities.can_edit_tasks]);
}
function sameAccess(actual,expected){
 if(actual.mode!==expected.mode||scopedAccessFingerprint(actual)!==scopedAccessFingerprint(expected))throw failure('access');
}
export function scopedFirmKeys(self){
 return self?.mode==='scoped'&&self.capabilities?.can_view===true?self.memberships.filter(v=>v.role_key!==null).map(v=>v.firm_key):[];
}
function rows(values,key,decode){
 if(!Array.isArray(values))throw failure('read');const seen=new Set();return Object.freeze(values.map(value=>{
  const decoded=decode(value);if(!decoded[key]||seen.has(decoded[key]))throw failure('read');seen.add(decoded[key]);return Object.freeze(decoded);
 }));
}
function decodeWorkspace(raw,owner,firm,self){
 if(!exact(raw,['owner_id','firm_key','projects','services','stages','tasks','can_edit_tasks'])||
  id(raw.owner_id)!==owner||raw.firm_key!==firm||typeof raw.can_edit_tasks!=='boolean')throw failure('read');
 const role=self.memberships.find(v=>v.firm_key===firm)?.role_key;
 if(!scopedFirmKeys(self).includes(firm)||raw.can_edit_tasks&&(role!=='operator'||self.capabilities.can_edit_tasks!==true))throw failure('access');
 const projects=rows(raw.projects,'id',v=>{
  if(!exact(v,['id','title','status'])||!id(v.id)||!text(v.title,240)||!['active','archived'].includes(v.status))throw failure('read');
  return {id:id(v.id),title:v.title,status:v.status};
 }),projectMap=new Map(projects.map(v=>[v.id,v]));
 const services=rows(raw.services,'id',v=>{
  if(!exact(v,['id','project_id','firm_key','title','start_month','end_month','start_on','end_on'])||
   !id(v.id)||!projectMap.has(id(v.project_id))||v.firm_key!==firm||!text(v.title,240)||
   !month(v.start_month)||!month(v.end_month)||v.start_month!==null&&v.end_month!==null&&Number(v.end_month)<Number(v.start_month)||
   !date(v.start_on)||!date(v.end_on)||
   v.start_on&&v.end_on&&v.start_on>v.end_on)throw failure('read');
  return {...v,id:id(v.id),project_id:id(v.project_id)};
 }),serviceMap=new Map(services.map(v=>[v.id,v]));
 const stages=rows(raw.stages,'id',v=>{
  if(!exact(v,['id','service_id','title','position','start_on','end_on'])||
   !id(v.id)||!serviceMap.has(id(v.service_id))||!text(v.title,240)||!position(v.position)||
   !date(v.start_on)||!date(v.end_on)||v.start_on&&v.end_on&&v.start_on>v.end_on)throw failure('read');
  return {...v,id:id(v.id),service_id:id(v.service_id)};
 }),stageMap=new Map(stages.map(v=>[v.id,v]));
 const tasks=rows(raw.tasks,'id',v=>{
  if(!exact(v,['id','stage_id','title','position','status','due_on','starts_on','revision','optional'])||
   !id(v.id)||!stageMap.has(id(v.stage_id))||!text(v.title,500)||!position(v.position)||!STATUSES.has(v.status)||
   !date(v.due_on)||!date(v.starts_on)||v.starts_on&&v.due_on&&v.starts_on>v.due_on||
   !Number.isSafeInteger(v.revision)||v.revision<1||v.revision>MAX_REVISION||typeof v.optional!=='boolean')throw failure('read');
  return {...v,id:id(v.id),stage_id:id(v.stage_id)};
 });
 return Object.freeze({owner_id:owner,firm_key:firm,projects,services,stages,tasks,can_edit_tasks:raw.can_edit_tasks});
}
export function mergeScopedWorkspaces(workspaces){
 const projects=new Map(),seen={services:new Set(),stages:new Set(),tasks:new Set()};
 for(const w of workspaces){
  for(const p of w.projects){const prior=projects.get(p.id);if(prior&&(prior.title!==p.title||prior.status!==p.status))throw failure('read');projects.set(p.id,p);}
  for(const key of Object.keys(seen))for(const row of w[key]){if(seen[key].has(row.id))throw failure('read');seen[key].add(row.id);}
 }
 return Object.freeze({projects:Object.freeze([...projects.values()]),workspaces:Object.freeze([...workspaces])});
}
export function createScopedData(client){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw new TypeError('Falta el cliente autenticado.');
 async function own(owner,limit){
  const result=await limit.run(()=>client.auth.getUser()),u=result?.data?.user;
  if(result?.error||id(u?.id)!==owner||u.is_anonymous===true)throw failure('access');
 }
 async function rpc(name,args,limit){
  let result;try{result=await limit.run(signal=>client.rpc(name,args).abortSignal(signal));}catch(e){throw queryError(e);}
  if(!obj(result)||result.error)throw queryError(result?.error);return result.data;
 }
 async function selfRead(owner,limit){
  await own(owner,limit);const raw=await rpc('unara_v1_team_self_access',{},limit);
  const result=decodeSelf(raw,owner);await own(owner,limit);return result;
 }
 async function workspaceRead(self,firm,limit){
  const owner=self.owner_id;
  if(self.mode!=='scoped'||!scopedFirmKeys(self).includes(firm))throw failure('access');
  await own(owner,limit);
  const raw=await rpc('unara_v1_team_scoped_workspace',{p_firm_key:firm},limit);
  const result=decodeWorkspace(raw,owner,firm,self);await own(owner,limit);return result;
 }
 return Object.freeze({
  async self(ownerId,isCurrent){
   const owner=id(ownerId);if(!owner||typeof isCurrent!=='function')throw failure('invalid');const limit=budget(isCurrent);
   try{return await selfRead(owner,limit);}finally{limit.close();}
  },
  async load(self,isCurrent){
   const limit=budget(isCurrent);
   try{
    if(self?.mode!=='scoped'||!id(self.owner_id))throw failure('access');
    const current=await selfRead(self.owner_id,limit);sameAccess(current,self);
    const workspaces=await Promise.all(scopedFirmKeys(self).map(firm=>workspaceRead(self,firm,limit)));
    sameAccess(await selfRead(self.owner_id,limit),self);limit.check();return mergeScopedWorkspaces(workspaces);
   }finally{limit.close();}
  },
  async setTaskStatus({self,firmKey,task,status,isCurrent}){
   let limit=null,attempted=false,mutationRejected=false;
   try{
    limit=budget(isCurrent);
    if(self?.mode!=='scoped'||!id(self.owner_id)||!FIRMS.has(firmKey)||!id(task?.id)||
     !id(task?.stage_id)||!Number.isSafeInteger(task?.revision)||task.revision<1||task.revision>=MAX_REVISION||
     !STATUSES.has(status)||status===task.status)throw failure('invalid',{confirmedRejection:true});
    sameAccess(await selfRead(self.owner_id,limit),self);
    const before=await workspaceRead(self,firmKey,limit);
    const prior=before.tasks.find(v=>v.id===task.id&&v.stage_id===task.stage_id);
    if(!before.can_edit_tasks||self.memberships.find(v=>v.firm_key===firmKey)?.role_key!=='operator')throw failure('access',{confirmedRejection:true});
    if(!prior||prior.revision!==task.revision||prior.status!==task.status)throw failure('conflict',{confirmedRejection:true});
    if(status==='not_applicable'&&prior.optional!==true)throw failure('invalid',{confirmedRejection:true});
    attempted=true;let result;
    try{result=await limit.run(signal=>client.rpc('unara_v1_team_task_status_set',{
     p_task_id:task.id,p_status:status,p_expected_revision:task.revision}).abortSignal(signal));}
    catch(e){throw failure('uncertain',{attempted:true});}
    if(!obj(result)||result.error){const e=queryError(result?.error,{attempted:true});mutationRejected=e.confirmedRejection===true;throw e;}
    const ack=result.data;
    if(!exact(ack,['id','stage_id','status','revision'])||id(ack.id)!==task.id||id(ack.stage_id)!==task.stage_id||
     ack.status!==status||ack.revision!==task.revision+1)throw failure('uncertain',{attempted:true});
    const after=await workspaceRead(self,firmKey,limit),confirmed=after.tasks.find(v=>v.id===task.id);
    sameAccess(await selfRead(self.owner_id,limit),self);
    if(!confirmed||confirmed.stage_id!==task.stage_id||confirmed.status!==status||confirmed.revision!==ack.revision)throw failure('uncertain',{attempted:true});
    return after;
   }catch(e){
    if(e?.name==='ScopedPortalDataError'){
     e.attempted=attempted;e.notAttempted=!attempted;
     if(attempted&&!mutationRejected){e.uncertain=true;e.confirmedRejection=false;}
     throw e;
    }
    throw queryError(e,{attempted});
   }finally{limit?.close();}
  }
 });
}
