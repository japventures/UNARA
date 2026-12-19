/** PRIVATE phase-56 project facade. The host supplies only its current global
 * Administrator context and confirmed CRM installation. This module never
 * grants access, edits raw CRM IDs, or invokes legacy project writers.
 * The parent portal owns its own busy flag; our lock is independent because
 * old save/writeWorkspace set that flag BEFORE invoking the facade.
 */
import {createCanonicalProjectData} from './project-canonical-data.mjs?v=1.3.12.3';
import {createCanonicalProjectProjection,projectCanonicalPickerValue,canonicalPickerValueForRawTuple,canonicalProjectBindingOptions,prepareCanonicalProjectIntent,decodeCanonicalProjectIntent,assertCanonicalProjectIntentCurrent,classifyCanonicalProjectReadback} from './project-canonical-adapter.mjs?v=1.3.12.3';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id=v=>typeof v==='string'&&UUID.test(v);
const has=(v,k)=>v!==null&&typeof v==='object'&&Object.hasOwn(v,k);
const storageKey=owner=>'unara-crm-project-v2:'+owner;
const MAX_JOURNAL=16384;
function localError(code,message,{unknown=false}={}){
 const e=Error(message);e.code=code;e.notAttempted=true;e.confirmedRejection=!unknown;e.unconfirmed=unknown;return e;
}
const summaryOf=intent=>intent?Object.freeze({request_id:intent.request_id,project_id:intent.project_id,kind:intent.kind,expected_revision:intent.expected_project_revision}):null;

export function createCanonicalProjectController({client,storage,getContext,isInstalled,waitForAuthorization,getBinding,onChange,onReceipt,onDenied}={}){
 if(typeof getContext!=='function'||typeof isInstalled!=='function')throw TypeError('Falta el contexto de administración y el estado de instalación.');
 const api=createCanonicalProjectData(client,{isInstalled,waitForAuthorization});
 let disposed=false,entry=null,active=null,generation=0,projection=null,pending=null,storageFault=false,message='',lastReceipt=null;
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const allowed=c=>!disposed&&c.allowed===true&&id(c.owner)&&Number.isSafeInteger(c.epoch);
 const installed=owner=>{try{return isInstalled(owner)===true;}catch{return false;}};
 const current=(captured=entry)=>{const c=context();return Boolean(captured&&entry===captured&&allowed(c)&&c.owner===captured.owner&&c.epoch===captured.epoch);};
 function safeCallback(fn,...args){try{fn?.(...args);}catch{/* Host callbacks cannot strand our busy lock. */}}
 const notify=()=>{if(current())safeCallback(onChange);};
 function invalidate(){++generation;active=null;entry=null;projection=null;pending=null;storageFault=false;message='';lastReceipt=null;}
 function restore(){
  pending=null;storageFault=false;
  if(!entry||typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'){storageFault=true;return;}
  try{
   const raw=storage.getItem(storageKey(entry.owner));if(raw===null)return;
   if(typeof raw!=='string'||raw.length>MAX_JOURNAL)throw Error();
   pending=decodeCanonicalProjectIntent(JSON.parse(raw),{ownerId:entry.owner});
   message='Hay un cambio de proyecto pendiente de confirmar. Consulta su resultado antes de editar otro proyecto.';
  }catch{storageFault=true;message='No se pudo recuperar la referencia de esta pestaña. La edición de proyectos está bloqueada.';}
 }
 function adoptOwner(){
  const c=context();
  if(!allowed(c)){if(entry)invalidate();return false;}
  if(entry?.owner===c.owner&&entry.epoch===c.epoch)return true;
  invalidate();entry=Object.freeze({owner:c.owner,epoch:c.epoch});restore();
  return true;
 }
 function persist(intent,captured){
  if(!current(captured)||pending||storageFault||intent.owner_id!==captured.owner)throw localError('journal','No se pudo preparar la referencia del proyecto.');
  const raw=JSON.stringify(intent);if(raw.length>MAX_JOURNAL)throw localError('journal','La referencia del proyecto excede el tamaño permitido.');
  try{
   // A second pending request in this tab is never overwritten.
   if(storage.getItem(storageKey(captured.owner))!==null)throw Error();
   storage.setItem(storageKey(captured.owner),raw);
   if(storage.getItem(storageKey(captured.owner))!==raw)throw Error();
   pending=intent;lastReceipt=null;
  }catch{storageFault=true;message='No se pudo conservar la referencia. No se envió el guardado.';throw localError('journal',message);}
 }
 function retire(captured,intent){
  if(!current(captured)||pending!==intent)return false;
  try{
   const expected=JSON.stringify(intent),raw=storage.getItem(storageKey(captured.owner));
   if(raw!==expected)throw Error();
   storage.removeItem(storageKey(captured.owner));
   if(storage.getItem(storageKey(captured.owner))!==null)throw Error();
   pending=null;storageFault=false;return true;
  }catch{storageFault=true;message='El resultado fue confirmado, pero no se pudo retirar la referencia local. Actualiza esta pestaña.';return false;}
 }
 function adoptDirectory(raw){
  if(!adoptOwner())return false;
  const captured=entry;
  if(!installed(captured.owner)){projection=null;message='La gestión canónica de proyectos todavía no está habilitada.';notify();return false;}
  try{
   const next=createCanonicalProjectProjection(raw,{ownerId:captured.owner});
   if(!current(captured))return false;
   projection=next;
   if(storageFault&&!pending)restore();
   if(!pending&&!storageFault&&!active)message='';
   // A fresh directory never rewrites a frozen pending intent.
   notify();return true;
  }catch(error){
   if(current(captured)){projection=null;message=error.message||'No se pudo confirmar el directorio del proyecto.';notify();}
   return false;
  }
 }
 function getProjection(){
  if(!adoptOwner()||!installed(entry.owner)||!projection)return null;
  return projection;
 }
 function requireProjection(){
  const p=getProjection();if(!p)throw localError('stale','Actualiza la lectura canónica del directorio antes de continuar.');
  return p;
 }
 function binding(options,key){
  if(has(options,'rawContactId'))return options.rawContactId;
  return typeof getBinding==='function'?getBinding(options?.bindingKey||key):undefined;
 }
 function assertWritable(){
  if(!adoptOwner()||!installed(entry.owner))throw localError('not_installed','La gestión canónica de proyectos no está habilitada.');
  if(active)throw localError('busy','Hay una operación de proyecto en curso.');
  if(pending)throw localError('pending','Hay un cambio de proyecto pendiente. Consulta su resultado antes de editar otro.',{unknown:true});
  if(storageFault)throw localError('journal','No se confirmó la referencia local de proyectos.');
  // Do not consult context().busy here. writeWorkspace/save owns that lock
  // already; this controller uses its own active token and owner epoch.
  return entry;
 }
 function tokenFor(captured,intent,mode){
  const token=Object.freeze({captured,intent,mode,generation:++generation});active=token;
  return token;
 }
 const live=token=>active===token&&token.generation===generation&&current(token.captured);
 function recordReceipt(token,receipt){
  if(!live(token)||pending!==token.intent)return false;
  lastReceipt=Object.freeze({intent:token.intent,receipt});
  const removed=retire(token.captured,token.intent);
  // A terminal receipt is not a fresh directory/core read. Require the
  // host to adopt the newly loaded canonical directory before another write.
  projection=null;
  message=removed?'El servidor confirmó la solicitud. Se consultará la ficha vigente.':'El servidor confirmó la solicitud; la referencia local aún requiere actualización.';
  safeCallback(onReceipt,lastReceipt);
  return live(token);
 }
 async function dispatch(intent,captured){
  const token=tokenFor(captured,intent,'save');
  message='Guardando y confirmando el proyecto…';notify();
  try{
   const receipt=await api.save(intent,captured.owner,()=>live(token));
   if(!live(token)||!recordReceipt(token,receipt))throw localError('stale','La sesión cambió. Consulta el resultado antes de continuar.',{unknown:true});
   // Return only the canonical server receipt's actual project record.
   // The host must refresh both readers and compare the raw tuple/readback;
   // it must never replace its core snapshot with presentation picker IDs.
   return receipt.record;
  }catch(error){
   if(live(token)){
    // dispatch() is only used for the first submission, never a replay.
    // A definite first rejection or proven pre-dispatch failure can retire;
    // timeout/ACK decode/unknown outcomes keep the same immutable UUID.
    if(pending===intent&&(error?.confirmedRejection===true||error?.notAttempted===true)&&error?.unconfirmed!==true)retire(captured,intent);
    if(!storageFault)message=pending?'No se pudo confirmar el guardado. Conserva la referencia y consulta el resultado.':error?.message||'No se pudo guardar el proyecto.';
    if(error?.denied){projection=null;safeCallback(onDenied);}
   }
   throw error;
  }finally{
   if(active===token){active=null;notify();}
  }
 }
 async function createProject(input,options={}){
  const captured=assertWritable(),p=requireProjection(),projectId=options.id;
  if(!id(projectId))throw localError('invalid','Falta la referencia estable del nuevo proyecto.');
  if(!id(input?.client_id))throw localError('invalid','Selecciona un cliente antes de crear el proyecto.');
  const intent=prepareCanonicalProjectIntent(p,{requestId:crypto.randomUUID(),projectId,values:input,rawContactId:binding(options,'project:new')});
  assertCanonicalProjectIntentCurrent(p,intent,null);
  if(!current(captured))throw localError('stale','La sesión cambió antes de guardar.');
  persist(intent,captured);return dispatch(intent,captured);
 }
 async function updateProject(rawProject,input,options={}){
  const captured=assertWritable(),p=requireProjection(),projectId=rawProject?.id;
  if(!id(projectId))throw localError('invalid','Falta el proyecto vigente.');
  if((input?.client_id===null||input?.client_id===undefined||input?.client_id==='')&&(rawProject.client_id!==null||rawProject.contact_id!==null))throw localError('invalid','Selecciona un cliente vigente; no se puede desvincular un proyecto asignado.');
  const intent=prepareCanonicalProjectIntent(p,{requestId:crypto.randomUUID(),projectId,project:rawProject,values:input,rawContactId:binding(options,'project:'+projectId+':edit')});
  assertCanonicalProjectIntentCurrent(p,intent,rawProject);
  if(!current(captured))throw localError('stale','La sesión cambió antes de guardar.');
  persist(intent,captured);return dispatch(intent,captured);
 }
 /** Explicit READ-ONLY status consultation. There is no replay entrypoint.
  * A missing ledger receipt is not proof of failure or permission to create
  * a fresh request. An earlier uncertain write is never retired on a later
  * rejection of this read.
  */
 async function queryPending(){
  if(!adoptOwner()||!installed(entry.owner)||active)return null;
  const captured=entry;
  if(storageFault&&!pending)restore();
  if(!pending)return null;
  const intent=pending,token=tokenFor(captured,intent,'status');
  message='Consultando el resultado del proyecto…';notify();
  try{
   const status=await api.status(intent,captured.owner,()=>live(token));
   if(!live(token))return null;
   if(status.found&&!recordReceipt(token,status.result))return null;
   else if(!status.found)message='Todavía no existe un recibo confirmado para esta solicitud. No se enviará un nuevo guardado automáticamente.';
   return live(token)?status:null;
  }catch(error){
   if(live(token)){message='No se pudo confirmar la solicitud. Conserva la referencia y vuelve a consultar.';if(error?.denied){projection=null;safeCallback(onDenied);}}
   throw error;
  }finally{
   if(active===token){active=null;notify();}
  }
 }
 function pickerValues(rawProject){return projectCanonicalPickerValue(requireProjection(),rawProject);}
 function pickerValuesForRawTuple(tuple){return canonicalPickerValueForRawTuple(requireProjection(),tuple);}
 function bindingOptions(values){return canonicalProjectBindingOptions(requireProjection(),values);}
 function receiptForProject(projectId){return current()&&lastReceipt?.intent.project_id===projectId?lastReceipt:null;}
 function readback(rawProject){
  const receipt=receiptForProject(rawProject?.id);return receipt?classifyCanonicalProjectReadback(requireProjection(),receipt.intent,rawProject,receipt.receipt):'unknown';
 }
 function getState(){
  if(!adoptOwner())return Object.freeze({busy:false,blocked:true,pending:null,hasProjection:false,message:'No se confirmó el acceso de administración.'});
  return Object.freeze({busy:Boolean(active),blocked:Boolean(active||pending||storageFault||!projection||!installed(entry.owner)),pending:summaryOf(pending),hasProjection:Boolean(projection),message});
 }
 return Object.freeze({adoptDirectory,getProjection,pickerValues,pickerValuesForRawTuple,bindingOptions,createProject,updateProject,queryPending,receiptForProject,readback,getState,reset:invalidate,dispose(){if(disposed)return;disposed=true;invalidate();}});
}
