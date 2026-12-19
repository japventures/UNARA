import {checkProject} from './duplicate-guard.mjs?v=1.3.12.5';
import {FIRMS} from '../1.3.0/model.mjs';
import {createCompanyOperationsData,decodeCompanyOperationsIntent,normalizeCompanyOperationInput,companyOperationBinding,companyOperationReceiptMatches} from './company-operations-data.mjs?v=1.3.12.3';
import {createCompanyRecordsController} from './company-records-controller.mjs?v=1.3.12.5';
import {renderCompanyOperations} from './company-operations-view.mjs?v=1.3.6';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,id=v=>typeof v==='string'&&v.length===36&&UUID.test(v),key=owner=>'unara-company-operations-v1:'+owner,MAX_JOURNAL=262144;
const fresh=()=>({phase:'idle',scope:null,snapshot:null,screen:'projects',mode:'browse',selectedId:null,message:''});
/** Dedicated firm-scoped project/task metadata UI. The NEW gateways alone
 * authorize management; this controller never uses legacy/global writers. */
export function createCompanyOperationsController({client,storage,getContext,onChange,onClose,onDenied,onSaved,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de administración de empresa.');
 const api=createCompanyOperationsData(client,{waitForAuthorization}),drafts=new Map();let disposed=false,entry=null,generation=0,renderGeneration=0,busy=false,pending=null,pendingRaw=null,storageFault=false,state=fresh(),focusTarget=null;
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const candidate=c=>c.allowed===true&&c.adminCandidate===true&&id(c.owner)&&Number.isSafeInteger(c.epoch)&&c.epoch>=0&&Object.hasOwn(FIRMS,c.firmKey)&&typeof c.accessRevisionKey==='string'&&c.accessRevisionKey.length>0&&c.accessRevisionKey.length<=16384;
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&candidate(c)&&c.owner===captured.owner&&c.epoch===captured.epoch&&c.firmKey===captured.firm&&c.accessRevisionKey===captured.accessKey;};
 const notify=()=>{if(current())try{onChange();}catch{}};
 const signal=(fn,...args)=>{if(typeof fn==='function')try{fn(...args);}catch{}};
 let intake=null;
 function clearIntake(){const old=intake;intake=null;old?.dispose();}
 function reset(){clearIntake();++generation;++renderGeneration;entry=null;busy=false;pending=null;pendingRaw=null;storageFault=false;state=fresh();focusTarget=null;drafts.clear();}
 function restore(){pending=null;pendingRaw=null;storageFault=false;if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'){storageFault=true;return;}try{const raw=storage.getItem(key(entry.owner));if(raw===null)return;if(typeof raw!=='string'||raw.length>MAX_JOURNAL)throw Error();pending=decodeCompanyOperationsIntent(JSON.parse(raw),entry.owner);pendingRaw=raw;}catch{storageFault=true;}}
 function adopt(){const c=context();if(disposed||!candidate(c)){if(entry)reset();return false;}if(current())return true;reset();entry=Object.freeze({owner:c.owner,epoch:c.epoch,firm:c.firmKey,accessKey:c.accessRevisionKey});restore();return true;}
 function persist(value){if(!current()||pending||storageFault)throw Error('Falta confirmar una referencia anterior de esta cuenta.');const intent=decodeCompanyOperationsIntent(value,entry.owner),raw=JSON.stringify(intent);if(raw.length>MAX_JOURNAL)throw Error('La operación supera el límite de recuperación de esta pestaña.');if(storage.getItem(key(entry.owner))!==null)throw Error('Hay otro guardado de empresa pendiente en esta pestaña.');const record={intent,raw};try{storage.setItem(key(entry.owner),raw);if(storage.getItem(key(entry.owner))!==raw)throw Error('No se pudo conservar la referencia del guardado.');}catch(e){e.preparedRecord=record;e.notAttempted=true;throw e;}pending=intent;pendingRaw=raw;return record;}
 function retireStored(record){try{if(storage.getItem(key(record.intent.owner_id))!==record.raw)return false;storage.removeItem(key(record.intent.owner_id));return storage.getItem(key(record.intent.owner_id))===null;}catch{return false;}}
 function retire(record){const ok=retireStored(record);if(pending?.request_id===record.intent.request_id){if(ok){pending=null;pendingRaw=null;storageFault=false;}else storageFault=true;}return ok;}
 const hasManagement=()=>state.scope?.can_manage_projects===true||state.scope?.can_manage_tasks===true;
 const navigable=()=>current()&&!busy&&!context().busy&&!context().blocked&&!pending&&!storageFault&&['ready','draft_stale'].includes(state.phase)&&state.snapshot!==null&&hasManagement();
 const available=()=>navigable()&&state.phase==='ready';
 const editable=kind=>available()&&state.scope?.[kind==='task'?'can_manage_tasks':'can_manage_projects']===true;
 function deny(e){state.scope=null;state.snapshot=null;state.phase=pending?'unknown':'error';state.message=e.message||'No se pudo comprobar el acceso de empresa.';if(e.denied){drafts.clear();signal(onDenied);}}
 const matchesCurrentRead=(snapshot,receipt,intent)=>(intent.operation.startsWith('task_')?snapshot.tasks:snapshot.projects).find(row=>row.id===intent.payload.id)?.revision===receipt.record.revision&&companyOperationReceiptMatches(snapshot,receipt,intent);
 const draftKey=()=>state.mode==='new'?state.screen+':new':state.screen+':'+state.selectedId;
 function adoptRead(snapshot,{receipt=null,intent=null}={}){state.snapshot=snapshot;state.phase='ready';if(receipt&&intent){const task=intent.operation.startsWith('task_');drafts.delete((task?'tasks':'projects')+':'+(intent.previous===null?'new':intent.payload.id));state.screen=task?'tasks':'projects';state.mode='edit';state.selectedId=intent.payload.id;}else if(state.mode==='edit'&&state.selectedId){const row=snapshot[state.screen].find(r=>r.id===state.selectedId),draft=drafts.get(draftKey());if(!row){state.mode='browse';state.selectedId=null;}else if(draft&&draft.revision!==row.revision){state.phase='draft_stale';state.message='El registro cambió. Conservamos tu borrador anterior hasta que lo revises o descartes.';}}}
 function acknowledge(record,receipt){
  const captured=entry,retired=retire(record),isTask=record.intent.operation.startsWith('task_');drafts.delete((isTask?'tasks':'projects')+':'+(record.intent.previous===null?'new':record.intent.payload.id));state.screen=isTask?'tasks':'projects';state.mode='edit';state.selectedId=record.intent.payload.id;state.snapshot=null;state.phase='applied_stale';state.message='Guardado confirmado; falta actualizar la lectura.';notify();if(current(captured))signal(onSaved,{firmKey:record.intent.firm_key,operation:record.intent.operation,id:record.intent.payload.id,revision:receipt.record.revision});return retired;
 }
 function appliedReadFailure(e){state.snapshot=null;state.phase='applied_stale';state.message='Guardado confirmado; falta actualizar la lectura.';if(e?.denied){state.scope=null;drafts.clear();signal(onDenied);}}
 async function load(){
  if(!adopt()||busy||context().busy)return false;restore();const captured=entry,ticket=++generation,live=()=>current(captured)&&generation===ticket;
  if(pending&&pending.firm_key!==captured.firm){state={...fresh(),phase:'pending_other',message:'Hay un guardado pendiente de '+FIRMS[pending.firm_key]+'. Vuelve a esa empresa para consultar su resultado.'};notify();return false;}
  if(storageFault){state={...fresh(),phase:'error',message:'No se pudo validar la referencia de esta pestaña. No se enviará otra operación.'};notify();return false;}
  let confirmed=null;busy=true;state.scope=null;state.snapshot=null;state.phase='loading';state.message='Comprobando el acceso a '+FIRMS[captured.firm]+'…';notify();
  try{const scope=await api.self(captured.owner,captured.firm,live);if(!live())return false;state.scope=scope;
   if(pending){const record={intent:pending,raw:pendingRaw},result=await api.status(record.intent,scope,live);if(!live())return false;if(!result.found){state.phase='unknown';state.message='El resultado sigue pendiente. Consulta su estado; no se enviará otra operación.';return false;}confirmed=result.result;const retired=acknowledge(record,confirmed);if(!live())return true;const snapshot=await api.read(scope,live);if(!live())return true;if(!matchesCurrentRead(snapshot,confirmed,record.intent)){state.phase='applied_stale';state.message='Guardado confirmado; el registro actual cambió después. Actualiza antes de editar.';return true;}adoptRead(snapshot,{receipt:confirmed,intent:record.intent});state.message=retired?'Guardado confirmado. Se muestra la información vigente.':'Guardado confirmado; falta retirar la referencia local. Actualiza antes de editar.';return true;}
   if(!hasManagement()){state.phase='disabled';state.message='La administración de proyectos y tareas todavía no está habilitada para esta empresa.';return true;}
   const snapshot=await api.read(scope,live);if(!live())return false;state.message='';adoptRead(snapshot);return true;
  }catch(e){if(live()){if(confirmed)appliedReadFailure(e);else deny(e);}return Boolean(confirmed);}finally{if(live()){busy=false;notify();}}
 }
 function browse(screen=state.screen){if(!navigable()||!['projects','tasks'].includes(screen))return;state.phase='ready';state.screen=screen;state.mode='browse';state.selectedId=null;state.message='';notify();}
 function select(kind,recordId){if(!editable(kind))return;const screen=kind==='task'?'tasks':'projects',row=state.snapshot[screen].find(r=>r.id===recordId);if(!row)return;state.screen=screen;state.selectedId=row.id;state.mode='edit';const d=drafts.get(draftKey());state.phase=d&&d.revision!==row.revision?'draft_stale':'ready';state.message=state.phase==='draft_stale'?'El registro cambió. Conservamos tu borrador anterior.':'';notify();}
 function create(kind){if(!editable(kind))return;state.screen=kind==='task'?'tasks':'projects';state.mode='new';state.selectedId=null;if(!drafts.has(draftKey()))drafts.set(draftKey(),kind==='task'?{kind:'task',id:null,revision:0,title:'',projectId:'',serviceId:'',stageId:'',starts_on:null,due_on:null,assignee:{kind:'unassigned'}}:{kind:'project',id:null,revision:0,title:'',development_route:null,disposition:'undecided',bindingMode:'select',rawClientId:'',rawContactId:null});state.message='';notify();}
 function rememberDraft(value){if(!available()||!['new','edit'].includes(state.mode)||!value||value.kind!==(state.screen==='tasks'?'task':'project'))return;const row=state.mode==='edit'?state.snapshot[state.screen].find(r=>r.id===state.selectedId):null;if(value.id!==(row?.id??null)||value.revision!==(row?.revision??0))return;drafts.set(draftKey(),structuredClone(value));}
 function openRecord(kind){
  if(intake||!editable('project')||state.mode!=='new'||state.screen!=='projects')return;
  const captured=entry,key=draftKey(),draft=drafts.get(key);
  if(!draft||!['client','contact'].includes(kind))return;
  const choice=state.snapshot.client_choices.find(c=>c.raw_client_id===draft.rawClientId);
  if(kind==='contact'&&!choice)return;
  const clientId=kind==='contact'?choice.canonical_client_id:null;
  let controller;
  const active=()=>current(captured)&&intake===controller&&drafts.get(key)===draft;
  const finish=async result=>{
   if(!active())return;
   clearIntake();
   if(!result){notify();return;}
   // Only use current project choices, never a person ID as a contact ID.
   const loading=load(),ticket=generation;
   const refreshed=await loading;
   if(!refreshed||!current(captured)||generation!==ticket||!editable('project')||
      state.mode!=='new'||state.screen!=='projects'||drafts.get(key)!==draft)return;
   const target=state.snapshot.client_choices.find(c=>c.canonical_client_id===result.clientId&&
    c.raw_client_id===(clientId?choice.raw_client_id:result.clientId));
   const link=target?.contacts.find(c=>c.canonical_person_id===result.personId&&result.ids?.includes(c.raw_contact_id));
   if(target&&(!clientId||link)){
    draft.rawClientId=target.raw_client_id;
    draft.rawContactId=link?.raw_contact_id??null;
    state.message=link?'Contacto vinculado y seleccionado.':'Cliente creado y seleccionado.';
   }else{
    state.message='Registro guardado. Actualiza y revisa la selección antes de crear el proyecto.';
   }
   notify();
  };
  controller=createCompanyRecordsController({client,storage,waitForAuthorization,onDenied,
   getContext:()=>({...context(),allowed:active(),panel:'crm',projectId:null}),
   onChange:()=>{if(active())notify();},projectEntry:{clientId,finish}});
  intake=controller;
  void controller.openForProject();
 }
 function discard(){if(!navigable())return;drafts.delete(draftKey());if(state.mode==='new'){state.mode='browse';state.selectedId=null;}state.phase='ready';state.message='';notify();}
 function makeIntent(model){
  const kind=state.screen==='tasks'?'task':'project',old=state.mode==='edit'?state.snapshot[state.screen].find(r=>r.id===state.selectedId):null;
  if(!editable(kind)||!['new','edit'].includes(state.mode)||model?.kind!==kind||model.id!==(old?.id??null)||model.revision!==(old?.revision??0))throw Error('Vuelve a seleccionar el registro vigente.');
  const payload={id:old?.id??globalThis.crypto.randomUUID(),input:normalizeCompanyOperationInput(model,kind)};
  if(kind==='project')checkProject(state.snapshot.projects,payload.input.title,old?.id);
  if(kind==='task'){
   const project=state.snapshot.projects.find(r=>r.id===(old?.project_id??model.projectId)),service=state.snapshot.services.find(r=>r.id===(old?.service_id??model.serviceId)),stage=state.snapshot.stages.find(r=>r.id===(old?.stage_id??model.stageId));
   if(!project||project.status!=='active'||!service||!service.active||service.project_id!==project.id||!stage||stage.service_id!==service.id||old&&!old.editability.metadata)throw Error('Selecciona una etapa activa de esta empresa.');
   Object.assign(payload,{project_id:project.id,service_id:service.id,stage_id:stage.id,assignee:structuredClone(model.assignee)});
   if(payload.assignee?.kind==='keep'){if(!old)throw Error('Selecciona una asignación válida.');}
   else if(!state.snapshot.assignee_options.some(a=>a.kind===payload.assignee?.kind&&(a.kind!=='user'||a.user_id===payload.assignee.user_id)))throw Error('Selecciona una asignación vigente de esta empresa.');
   if(payload.assignee?.kind==='client'&&project.client_id===null)throw Error('Este proyecto no tiene cliente para asignar la tarea.');
   if(old)payload.expected_revision=old.revision;
  }else{
   if(old&&!old.can_edit)throw Error('Este proyecto requiere permisos sobre todas sus empresas.');
   if(model.bindingMode==='keep'&&old)payload.binding={mode:'keep'};
   else{const choice=state.snapshot.client_choices.find(c=>c.raw_client_id===model.rawClientId);if(!choice)throw Error('Selecciona un cliente disponible para esta empresa.');payload.binding=companyOperationBinding(choice,model.rawContactId??null);}
   if(old)Object.assign(payload,{expected_revision:old.revision,expected_scope_epoch:old.scope_epoch,expected_scope_digest:old.scope_digest,expected_permission_digest:old.permission_digest});
  }
  return {version:1,owner_id:entry.owner,firm_key:entry.firm,permission_fingerprint:state.scope.permission_fingerprint,request_id:globalThis.crypto.randomUUID(),operation:kind+(old?'_update':'_create'),payload,previous:old??null,project_client_id:kind==='task'?state.snapshot.projects.find(p=>p.id===payload.project_id).client_id:null};
 }
 async function save(model){
  if(!available())return false;let record;try{const intent=makeIntent(model);rememberDraft(model);record=persist(intent);}catch(e){if(e.preparedRecord)retireStored(e.preparedRecord);restore();if(pending||storageFault){state.phase=pending?(pending.firm_key===entry.firm?'unknown':'pending_other'):'error';}state.message=(e.notAttempted?'No se envió el cambio. ':'')+e.message;notify();return false;}
  const captured=entry,scope=state.scope,ticket=++generation,live=()=>current(captured)&&generation===ticket;let receipt=null;busy=true;state.phase='saving';state.message='Guardando y confirmando el registro de esta empresa…';notify();
  try{receipt=await api.save(record.intent,live);if(!live())return false;const retired=acknowledge(record,receipt);if(!live())return true;const snapshot=await api.read(scope,live);if(!live())return true;if(!matchesCurrentRead(snapshot,receipt,record.intent)){state.phase='applied_stale';state.message='Guardado confirmado; el registro actual cambió después. Actualiza antes de editar.';return true;}adoptRead(snapshot,{receipt,intent:record.intent});state.message=retired?'Guardado confirmado.':'Guardado confirmado; falta retirar la referencia local. Actualiza antes de editar.';return true;}
  catch(e){if(receipt){if(live())appliedReadFailure(e);return true;}if(!live()){if(!receipt&&(e.notAttempted||e.confirmedRejection))retireStored(record);return false;}if(!receipt&&(e.notAttempted||e.confirmedRejection)){const retired=retire(record);state.phase=retired?'ready':'unknown';state.message=(e.message||'El servidor no aceptó el guardado.')+(retired?' Conservamos tu borrador.':' Conservamos la referencia pendiente.');if(retired&&e.code==='PT409'){state.phase='error';state.scope=null;state.snapshot=null;}}else{state.phase='unknown';state.snapshot=null;state.message='Falta confirmar el resultado del guardado. Consulta su estado antes de continuar.';}if(e.denied)deny(e);return false;}
  finally{if(live()){busy=false;notify();}}
 }
 function close(){if(!current()||busy||context().busy)return;reset();signal(onClose);}
 function render(document){const admitted=adopt()&&current(),captured=entry,revision=++renderGeneration,isCurrent=()=>admitted&&current(captured)&&renderGeneration===revision;if(admitted&&intake)return intake.render(document);return renderCompanyOperations({document,onProjectRecord:openRecord,focusTarget,firmKey:admitted?captured.firm:null,state:admitted?state:fresh(),draft:admitted?drafts.get(draftKey())??null:null,busy:busy||context().busy===true,blocked:context().blocked===true,canEdit:available(),isCurrent,onClose:close,onReload:()=>{void load();},onBrowse:browse,onSelect:select,onNew:create,onDraft:rememberDraft,onDiscard:discard,onSave:model=>{void save(model);}});}
 return Object.freeze({open(){if(adopt()){focusTarget=null;void load();}},async openEdit(kind,recordId,{projectId=null,serviceId=null}={}){if(!['project','task'].includes(kind)||!id(recordId)||projectId!==null&&!id(projectId)||serviceId!==null&&!id(serviceId)||!adopt()||busy||context().busy)return false;const captured=entry;focusTarget={kind,id:recordId,projectId,serviceId};await load();if(!current(captured)||!state.snapshot)return false;const row=state.snapshot[kind==='task'?'tasks':'projects'].find(r=>r.id===recordId);if(!row||projectId!==null&&(kind==='project'?row.id:row.project_id)!==projectId||serviceId!==null&&row.service_id!==serviceId)return false;select(kind,recordId);return state.mode==='edit'&&state.selectedId===recordId;},async openCreate(kind){if(adopt()&&['project','task'].includes(kind)){const captured=entry;await load();if(current(captured))create(kind);}},load:()=>intake?intake.load():load(),render,reset,getState(){const admitted=adopt()&&current(),crm=intake?.projectState();return Object.freeze({phase:admitted?state.phase:'idle',firmKey:admitted?entry.firm:null,busy:admitted&&(busy||crm?.busy===true),pending:admitted&&(Boolean(pending)||storageFault||crm?.pending===true),pendingFirm:admitted?pending?.firm_key??null:null,authorized:admitted&&state.scope!==null,permissionFingerprint:admitted?state.scope?.permission_fingerprint??null:null,canManageTasks:admitted&&state.scope?.can_manage_tasks===true,canManageProjects:admitted&&state.scope?.can_manage_projects===true,canEdit:admitted&&available()});},dispose(){if(disposed)return;reset();disposed=true;}});
}
