import {FIRMS} from '../1.3.0/model.mjs';
import {createCompanyAdminData,decodeCompanyAdminIntent,normalizeCompanyCatalogTemplate,companyCatalogReceiptMatches} from './company-admin-data.mjs';
import {renderCompanyAdmin} from './company-admin-view.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id=v=>typeof v==='string'&&v.length===36&&UUID.test(v);
const MAX_JOURNAL=524288,key=owner=>'unara-company-catalog-v1:'+owner;
const fresh=()=>({phase:'idle',scope:null,snapshot:null,screen:'home',mode:'browse',selectedId:null,message:''});
/** Dedicated company Admin surface. The host supplies the conservative routing
 * floor; only the NEW server gateway admits catalog authority. No legacy/global
 * Admin calls, capability promotion, provider, project, billing or CRM API.
 */
export function createCompanyAdminController({client,storage,getContext,onChange,onClose,onDenied,onSaved,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de administración de empresa.');
 const api=createCompanyAdminData(client,{waitForAuthorization}),drafts=new Map();
 let disposed=false,entry=null,generation=0,renderGeneration=0,busy=false,pending=null,pendingRaw=null,storageFault=false,state=fresh();
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const candidate=c=>c.allowed===true&&c.adminCandidate===true&&id(c.owner)&&Number.isSafeInteger(c.epoch)&&c.epoch>=0&&Object.hasOwn(FIRMS,c.firmKey)&&typeof c.accessRevisionKey==='string'&&c.accessRevisionKey.length>0&&c.accessRevisionKey.length<=16384;
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&candidate(c)&&c.owner===captured.owner&&c.epoch===captured.epoch&&c.firmKey===captured.firm&&c.accessRevisionKey===captured.accessKey;};
 const notify=()=>{if(current())try{onChange();}catch{}};
 const signal=(fn,...args)=>{if(typeof fn==='function')try{fn(...args);}catch{}};
 function reset(){++generation;++renderGeneration;entry=null;busy=false;pending=null;pendingRaw=null;storageFault=false;state=fresh();drafts.clear();}
 function restore(){
  pending=null;pendingRaw=null;storageFault=false;
  if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'){storageFault=true;return;}
  try{const raw=storage.getItem(key(entry.owner));if(raw===null)return;if(typeof raw!=='string'||raw.length>MAX_JOURNAL)throw Error();pending=decodeCompanyAdminIntent(JSON.parse(raw),entry.owner);pendingRaw=raw;}catch{storageFault=true;}
 }
 function adopt(){const c=context();if(disposed||!candidate(c)){if(entry)reset();return false;}if(current())return true;reset();entry=Object.freeze({owner:c.owner,epoch:c.epoch,firm:c.firmKey,accessKey:c.accessRevisionKey});restore();return true;}
 function persist(intent){
  if(!current()||pending||storageFault)throw Error('Falta confirmar una referencia anterior de esta cuenta.');
  const value=decodeCompanyAdminIntent(intent,entry.owner),raw=JSON.stringify(value);if(raw.length>MAX_JOURNAL)throw Error('La plantilla supera el límite de recuperación de esta pestaña.');
  // Owner-wide CAS: another live company controller cannot replace an unknown request.
  if(storage.getItem(key(entry.owner))!==null)throw Error('Hay otro guardado de empresa pendiente en esta pestaña.');
  const record={intent:value,raw};try{storage.setItem(key(entry.owner),raw);if(storage.getItem(key(entry.owner))!==raw)throw Error('No se pudo conservar la referencia del guardado.');}catch(e){e.preparedRecord=record;e.notAttempted=true;throw e;}pending=value;pendingRaw=raw;return record;
 }
 function retireStored(record){try{if(storage.getItem(key(record.intent.owner_id))!==record.raw)return false;storage.removeItem(key(record.intent.owner_id));return storage.getItem(key(record.intent.owner_id))===null;}catch{return false;}}
 function retire(record){const ok=retireStored(record);if(pending?.request_id===record.intent.request_id){if(ok){pending=null;pendingRaw=null;storageFault=false;}else storageFault=true;}return ok;}
 const navigable=()=>current()&&!busy&&!context().busy&&!context().blocked&&!pending&&!storageFault&&['ready','draft_stale'].includes(state.phase)&&state.scope?.can_manage_catalog===true&&state.snapshot!==null;
 const available=()=>navigable()&&state.phase==='ready';
 function deny(error){state.scope=null;state.snapshot=null;state.phase=pending?'unknown':'error';state.message=error.message||'No se pudo comprobar el acceso de empresa.';if(error.denied){drafts.clear();signal(onDenied);}}
 const matchesCurrentRead=(snapshot,receipt,intent)=>snapshot.templates.find(row=>row.id===intent.template_id)?.revision===receipt.result.template.revision&&companyCatalogReceiptMatches(snapshot,receipt,intent);
 function adoptRead(snapshot,{receipt=null,intent=null}={}){
  state.snapshot=snapshot;state.phase='ready';
  if(receipt&&intent){drafts.delete(intent.expected_revision===0?'new':intent.template_id);state.screen='catalog';state.mode='edit';state.selectedId=intent.template_id;}
  if(!receipt&&state.mode==='edit'&&state.selectedId){const row=snapshot.templates.find(row=>row.id===state.selectedId),draft=drafts.get(state.selectedId);if(!row){state.mode='browse';state.selectedId=null;}else if(draft&&draft.revision!==row.revision){state.phase='draft_stale';state.message='La plantilla cambió. Conservamos tu borrador anterior para que decidas antes de continuar.';}}
 }
 function acknowledge(record,receipt){
  const captured=entry,retired=retire(record);drafts.delete(record.intent.expected_revision===0?'new':record.intent.template_id);state.screen='catalog';state.mode='edit';state.selectedId=record.intent.template_id;state.snapshot=null;state.phase='applied_stale';state.message='Guardado confirmado; falta actualizar la lectura.';notify();if(current(captured))signal(onSaved,{firmKey:record.intent.firm_key,templateId:record.intent.template_id,revision:receipt.result.template.revision});return retired;
 }
 function appliedReadFailure(error){state.snapshot=null;state.phase='applied_stale';state.message='Guardado confirmado; falta actualizar la lectura.';if(error?.denied){state.scope=null;drafts.clear();signal(onDenied);}}
 async function load(){
  if(!adopt()||busy||context().busy)return false;restore();const captured=entry,ticket=++generation,live=()=>current(captured)&&generation===ticket;
  if(pending&&pending.firm_key!==captured.firm){state={...fresh(),phase:'pending_other',message:'Hay un guardado pendiente de '+FIRMS[pending.firm_key]+'. Vuelve a esa empresa para consultar su resultado.'};notify();return false;}
  if(storageFault){state={...fresh(),phase:'error',message:'No se pudo validar la referencia de esta pestaña. No se enviará otro guardado.'};notify();return false;}
  let confirmed=null;busy=true;state.scope=null;state.snapshot=null;state.phase='loading';state.message='Comprobando el acceso a '+FIRMS[captured.firm]+'…';notify();
  try{
   const scope=await api.self(captured.owner,captured.firm,live);if(!live())return false;state.scope=scope;
   if(pending){
    const record={intent:pending,raw:pendingRaw},result=await api.status(record.intent,scope,live);if(!live())return false;
    if(!result.found){state.phase='unknown';state.message='El resultado de este guardado sigue pendiente. Consulta su estado; no se enviará otra operación.';return false;}
    confirmed=result.result;const retired=acknowledge(record,confirmed);if(!live())return true;
    const snapshot=await api.read(scope,live);if(!live())return true;
    if(!matchesCurrentRead(snapshot,confirmed,record.intent)){state.phase='applied_stale';state.message='Guardado confirmado; la plantilla actual cambió después. Actualiza antes de editar.';return true;}
    adoptRead(snapshot,{receipt:confirmed,intent:record.intent});state.message=retired?'Guardado confirmado. Se muestra el catálogo vigente.':'Guardado confirmado; falta retirar la referencia local. Actualiza antes de editar.';return true;
   }
   const snapshot=await api.read(scope,live);if(!live())return false;state.message='';adoptRead(snapshot);return true;
  }catch(error){if(live()){if(confirmed)appliedReadFailure(error);else deny(error);}return Boolean(confirmed);}
  finally{if(live()){busy=false;notify();}}
 }
 function openCatalog(){if(!available())return;state.screen='catalog';state.mode='browse';state.selectedId=null;state.message='';notify();}
 function browse(){if(!navigable())return;state.phase='ready';state.mode='browse';state.selectedId=null;state.message='';notify();}
 function home(){if(!navigable())return;state.phase='ready';state.screen='home';state.mode='browse';state.selectedId=null;state.message='';notify();}
 function select(templateId){if(!available())return;const row=state.snapshot.templates.find(row=>row.id===templateId&&row.firm_key===entry.firm);if(!row)return;state.screen='catalog';state.selectedId=templateId;state.mode='edit';const draft=drafts.get(templateId);state.phase=draft&&draft.revision!==row.revision?'draft_stale':'ready';state.message=state.phase==='draft_stale'?'La plantilla cambió. Conservamos tu borrador anterior para que decidas antes de continuar.':'';notify();}
 function create(){if(!available())return;if(!drafts.has('new'))drafts.set('new',{id:null,revision:0,firm_key:entry.firm,code:'',title:'',duration_days:null,stages:[],active:true,published:false});state.screen='catalog';state.mode='new';state.selectedId=null;state.message='';notify();}
 function rememberDraft(model){if(!available()||model?.firm_key!==entry.firm)return;const wanted=state.mode==='new'?null:state.selectedId,expected=state.mode==='new'?0:state.snapshot.templates.find(row=>row.id===wanted)?.revision;if(!['new','edit'].includes(state.mode)||model.id!==wanted||model.revision!==expected)return;drafts.set(wanted===null?'new':wanted,structuredClone(model));}
 function discard(){if(!navigable())return;drafts.delete(state.mode==='new'?'new':state.selectedId);if(state.mode==='new'){state.mode='browse';state.selectedId=null;}state.phase='ready';state.message='';notify();}
 async function save(model){
  if(!available()||!['new','edit'].includes(state.mode)||model?.firm_key!==entry.firm)return false;
  const selected=state.mode==='edit'?state.snapshot.templates.find(row=>row.id===state.selectedId):null;
  if(state.mode==='edit'&&(!selected||model.id!==selected.id||model.revision!==selected.revision)||state.mode==='new'&&(model.id!==null||model.revision!==0))return false;
  let template;try{template=normalizeCompanyCatalogTemplate(model,entry.firm);}catch(error){state.message=error.message;notify();return false;}
  let record;try{record=persist({version:1,owner_id:entry.owner,firm_key:entry.firm,permission_fingerprint:state.scope.permission_fingerprint,request_id:globalThis.crypto.randomUUID(),template_id:selected?.id||globalThis.crypto.randomUUID(),expected_revision:selected?.revision||0,template});}catch(error){if(error.preparedRecord)retireStored(error.preparedRecord);restore();if(!pending&&!error.notAttempted)storageFault=true;state.phase=pending?(pending.firm_key===entry.firm?'unknown':'pending_other'):'error';state.message=(error.notAttempted?'No se envió el cambio. ':'')+error.message;notify();return false;}
  const captured=entry,scope=state.scope,ticket=++generation,live=()=>current(captured)&&generation===ticket;let receipt=null;busy=true;state.phase='saving';state.message='Guardando y confirmando el catálogo de esta empresa…';notify();
  try{
   receipt=await api.save(record.intent,live);if(!live())return false;const retired=acknowledge(record,receipt);if(!live())return true;
   const snapshot=await api.read(scope,live);if(!live())return true;
   if(!matchesCurrentRead(snapshot,receipt,record.intent)){state.phase='applied_stale';state.message='Guardado confirmado; la plantilla actual cambió después. Actualiza antes de editar.';return true;}
   adoptRead(snapshot,{receipt,intent:record.intent});state.message=retired?'Servicio guardado.':'Servicio guardado; falta retirar la referencia local. Actualiza antes de editar.';return true;
  }catch(error){
   if(receipt){if(live())appliedReadFailure(error);return true;}
   if(!live()){if(!receipt&&(error.notAttempted||error.confirmedRejection))retireStored(record);return false;}
   if(!receipt&&(error.notAttempted||error.confirmedRejection)){const retired=retire(record);state.phase=retired?'ready':'unknown';state.message=(error.message||'El servidor no aceptó el guardado.')+(retired?' Conservamos tu borrador.':' Conservamos la referencia pendiente.');if(retired&&error.code==='PT409'){state.phase='error';state.scope=null;state.snapshot=null;}}
   else{state.phase='unknown';state.snapshot=null;state.message='Falta confirmar el resultado del guardado. Consulta su estado antes de continuar.';}
   if(error.denied)deny(error);return false;
  }finally{if(live()){busy=false;notify();}}
 }
 function close(){if(!current()||busy)return;reset();signal(onClose);}
 function render(document){
  const admitted=adopt()&&current(),captured=entry,revision=++renderGeneration,viewCurrent=()=>admitted&&current(captured)&&renderGeneration===revision;
  const draft=state.mode==='new'?drafts.get('new')||null:state.selectedId?drafts.get(state.selectedId)||null:null;
  return renderCompanyAdmin({document,firmKey:admitted?captured.firm:null,state:admitted?state:fresh(),draft:admitted?draft:null,busy:busy||context().busy===true,blocked:context().blocked===true,canEdit:available(),isCurrent:viewCurrent,onClose:close,onReload:()=>{void load();},onOpenCatalog:openCatalog,onHome:home,onBrowse:browse,onSelect:select,onNew:create,onDraft:rememberDraft,onSave:model=>{void save(model);},onDiscard:discard});
 }
 return Object.freeze({open(){if(adopt()){state.screen='catalog';void load();}},load,render,reset,getState(){const admitted=adopt()&&current();return Object.freeze({phase:admitted?state.phase:'idle',firmKey:admitted?entry.firm:null,busy:admitted&&busy,pending:admitted&&(Boolean(pending)||storageFault),pendingFirm:admitted?pending?.firm_key||null:null,authorized:admitted&&state.scope?.can_manage_catalog===true,permissionFingerprint:admitted?state.scope?.permission_fingerprint||null:null,canEdit:admitted&&available()});},dispose(){if(disposed)return;reset();disposed=true;}});
}
