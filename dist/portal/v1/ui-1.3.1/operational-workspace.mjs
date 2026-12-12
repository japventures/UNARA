import {createOperationalTasksController} from './operational-controller.mjs';
import {renderOperationalTasks} from './operational-ui.mjs';

const FIRMS=Object.freeze({vision_accounts:'Vision Accounts',legalkey:'LegalKey',northreach:'Northreach',amplify:'Amplify',smartketing:'Smartketing',umber:'Umber'});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id=value=>typeof value==='string'&&UUID.test(value);
const text=value=>typeof value==='string'?value:'';
const clone=value=>structuredClone(value);
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const assignment=value=>value?.kind==='user'?{kind:'user',user_id:value.user_id}:value?.kind==='client'?{kind:'client'}:value?.kind==='unassigned'?{kind:'unassigned'}:{kind:''};
const sameAssignment=(a,b)=>a?.kind===b?.kind&&(a?.kind!=='user'||a.user_id===b.user_id);

/** Shared SA/scoped host. No global/legacy API, client IDs or implicit firm choice.
 * Context: {allowed,owner,epoch,busy,blocked,firmKeys,accessRevisionKey}.
 * ensureLoaded() schedules one FULL authorized read per firm's idle controller.
 * datasets() returns only ready, matching proof/snapshot rows. Filtering by
 * project is presentation only; readers retain a complete firm workspace.
 * Route state is separate from data. openCreate({firmKey?,projectId?}) requires
 * an explicit firm selection when more than one firm is assigned. openTask(id,
 * firmKey?) resolves canonical rows rather than trusting an old task object.
 * render(document, options) renders an open editor/picker, otherwise firm lists.
 * onChange must be connected to the parent's current-auth render guard.
 */
export function createOperationalWorkspace({client,storage,getContext,onChange,onDenied,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto del espacio de tareas operativas.');
 const records=new Map();let disposed=false,entry=null,route=null,routeRevision=0,progressQueued=false,notifyQueued=false;
 const signal=(fn,value)=>{if(typeof fn==='function')try{fn(value);}catch{}};
 function context(){
  let raw;try{raw=getContext()||{};}catch{raw={};}
  const firmKeys=Object.keys(FIRMS).filter(key=>Array.isArray(raw.firmKeys)&&raw.firmKeys.includes(key));
  const valid=raw.allowed===true&&id(raw.owner)&&Number.isSafeInteger(raw.epoch)&&raw.epoch>=0&&typeof raw.accessRevisionKey==='string'&&raw.accessRevisionKey.length>0&&raw.accessRevisionKey.length<=16384;
  return {valid,owner:raw.owner,epoch:raw.epoch,accessRevisionKey:raw.accessRevisionKey,busy:raw.busy===true,blocked:raw.blocked===true,firmKeys,key:valid?JSON.stringify([raw.owner,raw.epoch,raw.accessRevisionKey,firmKeys]):null};
 }
 const current=(captured=entry)=>!disposed&&captured!==null&&entry===captured&&context().key===captured.key;
 function sync(){
  const c=context();if(disposed)return c;
  if(c.key!==(entry?.key??null)){
   for(const record of records.values())record.controller.dispose();records.clear();
   route=null;routeRevision++;entry=c.valid?Object.freeze({key:c.key,owner:c.owner,epoch:c.epoch,accessRevisionKey:c.accessRevisionKey,firmKeys:Object.freeze([...c.firmKeys])}):null;
  }
  return c;
 }
 const recordCurrent=record=>current(record.entry)&&records.get(record.firm)===record&&record.entry.firmKeys.includes(record.firm);
 function notify(){if(disposed)return;signal(onChange);}
 function queuedNotify(){if(disposed||notifyQueued)return;notifyQueued=true;queueMicrotask(()=>{notifyQueued=false;if(!disposed){sync();notify();}});}
 function controllerContext(record){const c=context();return {allowed:recordCurrent(record),owner:record.entry.owner,epoch:record.entry.epoch,firmKey:record.firm,accessRevisionKey:record.entry.accessRevisionKey,busy:c.busy,blocked:c.blocked};}
 function getRecord(firm){
  sync();if(!current()||!entry.firmKeys.includes(firm))return null;
  if(records.has(firm))return records.get(firm);
  const record={entry,firm,controller:null,scheduled:false,query:'',filter:'all',statusDrafts:new Map(),editBases:new Map(),createDraftIds:new Set(),message:''};
  records.set(firm,record);
  try{
   record.controller=createOperationalTasksController({client,storage,getContext:()=>controllerContext(record),waitForAuthorization,
    onChange:()=>{if(recordCurrent(record)){scheduleProgress();notify();}},
    onDenied:()=>{if(recordCurrent(record))signal(onDenied,{firmKey:firm});},
    onSaved:value=>{
     if(!recordCurrent(record))return;
     record.statusDrafts.delete(value.id);record.editBases.delete(value.id);record.message='';
     if(route&&route.entry===entry&&route.firm===firm&&value.operation!=='status'){route.kind='task';route.taskId=value.id;route.prepared=true;route.failed=false;route.message='';}
     scheduleProgress();
    }
   });
  }catch(error){records.delete(firm);throw error;}
  return record;
 }
 function stateOf(record){return recordCurrent(record)&&record.controller?record.controller.getState():null;}
 function verified(record,{readyOnly=false}={}){
  const state=stateOf(record),scope=state?.scope,snapshot=state?.snapshot;
  if(!state||state.busy||!scope||!snapshot||state.canRead!==true||scope.can_read!==true||snapshot.complete!==true||scope.owner_id!==record.entry.owner||snapshot.owner_id!==record.entry.owner||scope.firm_key!==record.firm||snapshot.firm_key!==record.firm||scope.permission_fingerprint!==snapshot.permission_fingerprint||!(readyOnly?state.phase==='ready':['ready','draft_stale'].includes(state.phase)))return null;
  return {state,scope,snapshot};
 }
 function states(){sync();const result={};if(current())for(const firm of entry.firmKeys){const record=getRecord(firm);result[firm]=stateOf(record);}return result;}
 function anyPending(){return [...records.values()].some(record=>recordCurrent(record)&&stateOf(record)?.pending===true);}
 function ensureLoaded(){
  const c=sync();if(!current())return false;
  for(const firm of entry.firmKeys){
   const record=getRecord(firm),state=stateOf(record);
   if(c.busy||record.scheduled||state?.busy||state?.phase!=='idle')continue;
   record.scheduled=true;
   queueMicrotask(()=>{
    record.scheduled=false;if(!recordCurrent(record)||context().busy)return;
    const fresh=stateOf(record);if(fresh?.busy||fresh?.phase!=='idle')return;
    // load() is intentionally FULL firm scope; never open({projectId}).
    void record.controller.load();
   });
  }
  scheduleProgress();return true;
 }
 /** Explicit read/status recovery only. Never calls retryPending or a writer. */
 async function refresh({firmKey=null}={}){
  const c=sync();if(!current()||c.busy||firmKey!==null&&!entry.firmKeys.includes(firmKey))return false;
  const captured=entry,firms=firmKey!==null?[firmKey]:[...entry.firmKeys];
  // Resolve an existing same-owner reference before reading other firms. This
  // ordering never changes the selected UI firm or creates another intent.
  firms.sort((a,b)=>Number(stateOf(getRecord(b))?.pendingFirm===b)-Number(stateOf(getRecord(a))?.pendingFirm===a));
  let loaded=false;for(const firm of firms){
   if(!current(captured)||context().busy)return false;
   const record=getRecord(firm);if(!record||stateOf(record)?.busy)continue;
   if(route?.firm===firm){route.failed=false;route.message='';}
   loaded=await record.controller.requestStatus()||loaded;
  }
  if(current(captured))scheduleProgress();return current(captured)&&loaded;
 }
 function canonical(taskId,firm=null){
  if(!id(taskId))return null;const matches=[];
  for(const record of records.values()){
   if(firm!==null&&record.firm!==firm)continue;
   const read=verified(record);if(!read)continue;
   const row=read.snapshot.tasks.find(value=>value.id===taskId&&value.task_kind==='operational'&&value.firm_key===record.firm&&read.snapshot.projects.some(project=>project.id===value.project_id));
   if(row)matches.push({record,row});
  }
  return matches.length===1?matches[0]:null;
 }
 function setRoute(value){route={...value,entry,prepared:false,failed:false,message:''};routeRevision++;scheduleProgress();notify();}
 function openCreate({firmKey=null,projectId=null,title='',prefill=null}={}){
  const c=sync();if(!current()||c.busy||projectId!==null&&!id(projectId)||firmKey!==null&&!entry.firmKeys.includes(firmKey))return false;
  ensureLoaded();const firm=firmKey!==null?firmKey:entry.firmKeys.length===1?entry.firmKeys[0]:null;
  const requestedTitle=text(title)||text(prefill?.title),prefillTitle=requestedTitle.trim();
  setRoute({kind:'create',firm,projectId,taskId:null,prefillTitle:[...prefillTitle].length<=500&&!/[\u0000-\u001f\u007f]/.test(prefillTitle)?prefillTitle:''});return true;
 }
 function openTask(taskId,firmKey=null){
  const c=sync();if(!current()||c.busy||!id(taskId)||firmKey!==null&&!entry.firmKeys.includes(firmKey))return false;
  ensureLoaded();const found=canonical(taskId,firmKey);
  setRoute({kind:'task',firm:firmKey??found?.record.firm??null,projectId:found?.row.project_id??null,taskId});return true;
 }
 function close(){sync();if(!current()||context().busy)return false;const record=route?.firm?records.get(route.firm):null;if(record&&stateOf(record)?.busy)return false;route=null;routeRevision++;notify();return true;}
 function captureBase(record,row,draft){
  if(!row||!draft)return;
  const prior=record.editBases.get(row.id);
  if(row.revision===draft.revision&&(!prior||prior.revision!==draft.revision))record.editBases.set(row.id,{revision:row.revision,project_id:row.project_id,assignment:clone(row.assignment)});
 }
 function scheduleProgress(){
  if(disposed||progressQueued)return;progressQueued=true;
  queueMicrotask(()=>{progressQueued=false;progressRoute();});
 }
 function progressRoute(){
  sync();if(!route||route.entry!==entry||!current()||context().busy||route.prepared||route.failed)return;
  if(route.kind==='create'&&route.firm===null)return;
  if(route.kind==='task'&&route.firm===null){
   const found=canonical(route.taskId);
   if(found){route.firm=found.record.firm;route.projectId=found.row.project_id;}
   else{
    const all=[...records.values()].filter(recordCurrent).map(stateOf);
    if(all.length===entry.firmKeys.length&&all.every(state=>!['idle','loading','saving'].includes(state?.phase))){route.failed=true;route.message='No se pudo confirmar esta tarea en las empresas asignadas. Actualiza la lectura antes de continuar.';queuedNotify();}
    return;
   }
  }
  const record=getRecord(route.firm),state=stateOf(record),read=verified(record);
  if(!state||state.busy||['idle','loading','saving'].includes(state.phase))return;
  if(!read){route.failed=true;route.message=state.message||'Actualiza para comprobar el acceso a esta empresa.';queuedNotify();return;}
  if(route.kind==='create'){
   if(anyPending()||!state.canManage){route.failed=true;route.message='La creación no está disponible con el acceso o el estado actual de esta empresa.';queuedNotify();return;}
   if(route.projectId!==null&&!read.snapshot.projects.some(project=>project.id===route.projectId)){route.failed=true;route.message='El proyecto ya no está disponible en esta empresa.';queuedNotify();return;}
   route.prepared=true;
   if(!record.controller.create(route.projectId)){route.prepared=false;route.failed=true;route.message='No se pudo preparar el borrador. Revisa el acceso y las operaciones pendientes.';}
   else{
    const opened=stateOf(record),value=opened?.draft,known=value&&record.createDraftIds.has(value.id);
    if(value){record.createDraftIds.add(value.id);if(!known&&!opened.dirty&&!value.title&&route.prefillTitle)record.controller.rememberDraft({...clone(value),title:route.prefillTitle});}
   }
  }else{
   const row=read.snapshot.tasks.find(value=>value.id===route.taskId&&value.firm_key===route.firm);
   if(!row){route.failed=true;route.message='La tarea ya no está disponible en esta empresa.';queuedNotify();return;}
   route.projectId=row.project_id;route.prepared=true;
   if(!record.controller.select(row.id)){route.prepared=false;route.failed=true;route.message='Actualiza la lectura antes de abrir esta tarea.';}
   else captureBase(record,row,stateOf(record)?.draft);
  }
  queuedNotify();
 }
 function datasets(){
  sync();const projects=new Map(),tasks=new Map(),conflicts=new Set(),resultStates={};
  if(current())for(const firm of entry.firmKeys){
   const record=getRecord(firm),read=verified(record,{readyOnly:true});resultStates[firm]=stateOf(record);if(!read)continue;
   for(const project of read.snapshot.projects){
    if(!id(project.id)||typeof project.title!=='string')continue;
    const prior=projects.get(project.id);
    if(prior){prior.firms.push(firm);prior.can_assign_client=prior.can_assign_client&&project.can_assign_client===true;}
    else projects.set(project.id,{id:project.id,title:project.title,status:'active',firms:[firm],can_assign_client:project.can_assign_client===true});
   }
   for(const task of read.snapshot.tasks){
    if(task.task_kind!=='operational'||task.firm_key!==firm||!read.snapshot.projects.some(project=>project.id===task.project_id)||conflicts.has(task.id))continue;
    if(tasks.has(task.id)){tasks.delete(task.id);conflicts.add(task.id);continue;}
    const row={};for(const key of ['id','task_kind','project_id','firm_key','title','status','starts_on','due_on','optional','revision','created_at','updated_at','completed_at'])row[key]=task[key];
    row.assignment=clone(task.assignment);row.source='operational';row.assignee_label=task.assignment.label||(task.assignment.kind==='client'?'Cliente':'Sin asignar');tasks.set(row.id,row);
   }
  }
  return freeze({projects:[...projects.values()],tasks:[...tasks.values()],states:resultStates});
 }
 function uiDraft(record,state){
  if(!state.draft)return null;const value=state.draft,row=state.snapshot?.tasks.find(task=>task.id===value.id);
  if(state.mode==='edit')captureBase(record,row,value);
  const base=record.editBases.get(value.id);
  const selected=value.assignee?.kind==='keep'?(base?.revision===value.revision?base.assignment:row?.revision===value.revision?row.assignment:null):value.assignee;
  return {...clone(value),firm_key:record.firm,task_kind:'operational',optional:false,status:state.mode==='create'?'pending':row?.status||'pending',assignment:assignment(selected)};
 }
 function controllerDraft(record,value){
  const state=stateOf(record),existing=state?.draft;if(!existing||value.id!==existing.id||value.revision!==existing.revision||value.firm_key!==record.firm||value.task_kind!=='operational'||value.optional!==false)return null;
  const base=record.editBases.get(existing.id),chosen=assignment(value.assignment);
  const assignee=state.mode==='edit'&&base?.revision===existing.revision&&sameAssignment(chosen,base.assignment)?{kind:'keep'}:chosen;
  if(!['keep','unassigned','client','user'].includes(assignee.kind))return null;
  return {id:value.id,project_id:value.project_id,revision:value.revision,title:value.title,starts_on:value.starts_on,due_on:value.due_on,assignee};
 }
 function renderLists(document,{projectId=null,firmKey=null,onCreate=null}={}){
  ensureLoaded();const root=document.createElement('section');root.className='operational-workspace-lists';root.setAttribute('aria-label','Tareas operativas por empresa');
  const firms=firmKey!==null?[firmKey]:current()?[...entry.firmKeys]:[];
  if(!firms.length){root.append(renderOperationalTasks({document,firmKey,projectId,read:null,scope:null,onRefresh:ensureLoaded}));return root;}
  for(const firm of firms){const record=getRecord(firm);root.append(renderOne(document,record,{firmKey:firm,projectId,onCreate}));}
  return root;
 }
 function renderOne(document,record,{firmKey=record?.firm??null,projectId=null,onCreate=null,editor=false}={}){
  const captured=entry,revision=routeRevision,wrapped=document.createElement('section');wrapped.className='operational-workspace-firm';
  const live=()=>current(captured)&&(!record||recordCurrent(record))&&(!editor||routeRevision===revision&&route?.entry===captured&&route.firm===firmKey);
  const state=record?stateOf(record):null,read=record?verified(record):null;
  const prepared=!editor||route?.prepared===true;
  const usable=prepared?read:null,mode=editor&&prepared?(state.mode==='create'?'create':state.mode==='edit'?'edit':'list'):editor&&route?.kind==='create'?'create':'list';
  const guarded=fn=>(...args)=>live()&&!context().busy?fn(...args):false;
  const uiScope=usable?{...usable.scope,can_manage_operational_tasks:usable.scope.can_manage_operational_tasks&&!state.writeBlocked,can_change_status:usable.scope.can_change_status&&!state.writeBlocked}:null;
  const localStatuses={...(state?.statusDrafts||{})};if(record)for(const [key,value]of record.statusDrafts)localStatuses[key]={revision:value.revision,status:value.status};
  wrapped.append(renderOperationalTasks({document,firmKey,projectId,read:usable?.snapshot??null,scope:uiScope,busy:context().busy||state?.busy===true,pending:anyPending()||state?.pending===true,
   message:editor&&route?.message||record?.message||state?.message||'',mode,draft:record&&state?uiDraft(record,state):null,query:record?.query||'',statusFilter:record?.filter||'all',statusDrafts:localStatuses,isCurrent:live,
   onCreate:guarded(()=>typeof onCreate==='function'?onCreate({firmKey,projectId}):openCreate({firmKey,projectId})),
   onEdit:guarded(task=>openTask(task.id,firmKey)),onBack:guarded(close),
   onQuery:guarded(value=>{if(record)record.query=value;}),onFilter:guarded(value=>{if(record)record.filter=value;}),
   onDraft:guarded(value=>{if(!record)return false;const mapped=controllerDraft(record,value);return mapped?record.controller.rememberDraft(mapped):false;}),
   onSave:guarded(value=>{
    if(!record)return false;const mapped=controllerDraft(record,value),fresh=stateOf(record),row=fresh?.snapshot?.tasks.find(task=>task.id===value.id);
    if(!mapped||fresh.mode==='edit'&&(!row||row.revision!==value.revision)){record.message='La tarea cambió. Conservamos tu borrador; revisa la lectura antes de guardar.';notify();return false;}
    return record.controller.save(mapped);
   }),
   onStatusDraft:guarded((task,value)=>{if(record&&id(task.id)&&value.revision===task.revision&&['pending','in_progress','blocked','completed'].includes(value.status))record.statusDrafts.set(task.id,{id:task.id,project_id:task.project_id,firm_key:firmKey,revision:value.revision,status:value.status});}),
   onStatus:guarded((task,next)=>{
    if(!record)return false;const found=canonical(task.id,firmKey),remembered=record.statusDrafts.get(task.id);
    if(!found||found.row.revision!==task.revision||found.row.project_id!==task.project_id||task.firm_key!==firmKey||remembered&&(remembered.revision!==task.revision||remembered.status!==next)){record.message='La tarea cambió. Conservamos el estado elegido; actualiza y revísalo antes de guardar.';notify();return false;}
    return record.controller.setStatus(task,next);
   }),
   onRefresh:guarded(()=>{if(record){record.message='';if(editor&&route){route.failed=false;route.message='';}void record.controller.requestStatus();}else ensureLoaded();})
  }));
  if(record){
   const actions=document.createElement('div');actions.className='uot-form-actions';
   const add=(label,callback,disabled)=>{const b=document.createElement('button');b.type='button';b.className='uot-button';b.textContent=label;b.disabled=disabled;b.setAttribute('aria-disabled',String(disabled));b.addEventListener('click',()=>{if(!b.disabled&&live())callback();});actions.append(b);};
   const blocked=context().busy||state?.busy===true;
   if(editor)add('Volver',close,blocked);
   if(state?.pending||['unknown','pending_other','applied_stale'].includes(state?.phase)){
    add('Consultar resultado',()=>void record.controller.requestStatus(),blocked||Boolean(state.pendingFirm&&state.pendingFirm!==firmKey));
    add('Reintentar operación original',()=>void record.controller.retryPending(),blocked||state.canRetryPending!==true||typeof record.controller.retryPending!=='function');
   }
   const staleStatuses=[...record.statusDrafts].filter(([key,value])=>state?.snapshot?.tasks.find(task=>task.id===key)?.revision!==value.revision);
   if(state?.phase==='draft_stale'||staleStatuses.length){
    add('Descartar cambios locales',()=>{for(const [key]of staleStatuses){record.statusDrafts.delete(key);record.controller.discard(key);}if(stateOf(record)?.phase==='draft_stale')record.controller.discard();record.message='';notify();},blocked||state.pending===true);
   }
   if(actions.childNodes.length)wrapped.append(actions);
  }
  return wrapped;
 }
 function render(document,{projectId=null,firmKey=null}={}){
  if(!document?.createElement)throw TypeError('Falta el documento del espacio de tareas operativas.');
  ensureLoaded();if(!route)return renderLists(document,{projectId,firmKey});
  if(route.firm!==null)return renderOne(document,getRecord(route.firm),{firmKey:route.firm,projectId:route.projectId,editor:true});
  const root=document.createElement('section');root.className='unara-operational-tasks uot';const heading=document.createElement('header');heading.className='uot-heading';const title=document.createElement('h2');title.textContent=route.kind==='create'?'Nueva tarea operativa':'Abrir tarea operativa';heading.append(title);root.append(heading);
  const message=document.createElement('p');message.className='uot-notice';message.setAttribute('role','status');message.textContent=route.message||(route.kind==='create'?'Selecciona explícitamente la empresa responsable.':'Consultando la tarea en las empresas asignadas…');root.append(message);
  const list=document.createElement('div');list.className='uot-form-grid';const captured=entry,revision=routeRevision;
  for(const [firm,label]of Object.entries(FIRMS)){
   const record=getRecord(firm),state=record?stateOf(record):null,button=document.createElement('button');button.type='button';button.className='uot-button';button.textContent=label;
   const hasProject=route.projectId===null||Boolean(record&&verified(record)?.snapshot.projects.some(project=>project.id===route.projectId));
   button.disabled=route.kind!=='create'||!record||!hasProject||context().busy||anyPending()||state?.canManage!==true;button.setAttribute('aria-disabled',String(button.disabled));if(button.disabled){
    const reason=!record?'Empresa fuera de tu alcance':state?.busy?'Consultando acceso':state?.phase==='error'?'Error de consulta. Usa Actualizar':!hasProject?'Proyecto sin asignar a esta empresa':state?.canManage!==true?'Creación de tareas sin habilitar':'Hay una operación pendiente';
    button.title=reason;button.textContent=label+' · '+reason;
   }
   button.addEventListener('click',()=>{if(!button.disabled&&current(captured)&&routeRevision===revision&&route?.kind==='create'){route.firm=firm;route.failed=false;route.prepared=false;route.message='';routeRevision++;scheduleProgress();notify();}});list.append(button);
  }
  root.append(list);const footer=document.createElement('footer');footer.className='uot-form-actions';
  for(const [label,callback]of [['Actualizar',()=>{for(const record of records.values())if(recordCurrent(record)&&!stateOf(record)?.busy)void record.controller.requestStatus();}],['Volver',close]]){const b=document.createElement('button');b.type='button';b.className='uot-button';b.textContent=label;b.disabled=context().busy;b.addEventListener('click',()=>{if(!b.disabled&&current(captured)&&routeRevision===revision)callback();});footer.append(b);}root.append(footer);return root;
 }
 function getState(){
  const c=sync(),all=states(),selected=route?.firm?all[route.firm]:null;
  const pending=Object.values(all).some(state=>state?.pending);
  return freeze({isOpen:Boolean(route),open:Boolean(route),firmKey:route?.firm??null,projectId:route?.projectId??null,taskId:route?.taskId??null,mode:route?.kind??'list',phase:selected?.phase??(Object.values(all).some(state=>state?.busy)?'loading':'idle'),status:selected?.phase??(Object.values(all).some(state=>state?.busy)?'loading':'idle'),busy:c.busy||Object.values(all).some(state=>state?.busy),pending,hasPending:pending,firmKeys:current()?[...entry.firmKeys]:[],states:all,controllerState:selected??null,message:route?.message||''});
 }
 // Unified task lists dispatch the original typed row, never a bare ID or a
 // freshly substituted revision. Status and metadata remain separate writes.
 function statusTarget(task){
  const c=sync();if(!current()||c.busy||c.blocked||anyPending()||!task||task.task_kind!=='operational'||!entry.firmKeys.includes(task.firm_key))return null;
  const found=canonical(task.id,task.firm_key),state=found?stateOf(found.record):null;
  if(!found||state?.canChangeStatus!==true||found.row.project_id!==task.project_id||found.row.revision!==task.revision||found.row.status!==task.status)return null;
  return found;
 }
 function canChangeStatus(task){return Boolean(statusTarget(task));}
 function setStatus(task,next){
  const found=statusTarget(task);if(!found||!['pending','in_progress','blocked','completed'].includes(next))return false;
  return found.record.controller.setStatus(task,next);
 }
 function reset(){for(const record of records.values())record.controller.dispose();records.clear();entry=null;route=null;routeRevision++;}
 function dispose(){if(disposed)return;reset();disposed=true;}
 return Object.freeze({ensureLoaded,refresh,requestStatus:firmKey=>refresh({firmKey:firmKey??null}),datasets,isOpen(){sync();return Boolean(route);},openCreate,openTask,canChangeStatus,setStatus,close,render,renderLists,getState,reset,dispose});
}
