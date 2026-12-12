import {createArchiveData,archiveStateFor} from './archive-data.mjs';
import {validateDirectoryRead,validateMergePreview,validatePreparedPlan,validateMergeResolutions,assertPreparedPlanCurrent,validateMergeReceipt,validateMergeStatus,PROFILE_FIELDS} from './merge-dto.mjs';
import {decodeMergeCapabilities,normalizeMergeReason} from './merge-capabilities.mjs';
import {createMergeTransport} from './merge-data.mjs';
import {createMergeJournal} from './merge-journal.mjs';
import {initialMergeChoices} from './merge-view-model.mjs';
import {renderMergeWorkspace} from './merge-ui.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const freshView=()=>({query:'',sourceIds:[],survivorId:null,choices:{},reason:'',confirmed:false,pages:{}});
const freshState=()=>({phase:'idle',kind:'client',directory:null,archive:null,preview:null,plan:null,receipt:null,capabilities:null,pending:null,message:'',expired:false});
export function createCompanyMergeController({client,storage,transport,archiveTransport,getContext,onChange,onExit,onDenied,onApplied,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de la fusión CRM.');
 const api=transport,archiveApi=archiveTransport,journal=createMergeJournal(storage);
 if(!api||!archiveApi)throw TypeError('Falta el transporte de CRM por empresa.');
 let entry=null,disposed=false,generation=0,busy=false,storageFault=false,state=freshState(),view=freshView(),expiryTimer=null,clockServer=0,clockLocal=0,seedSelection=null;
 const monotonic=()=>globalThis.performance?.now?.()??Date.now();
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&captured===entry&&c.allowed===true&&c.owner===captured.owner&&c.epoch===captured.epoch;};
 const notify=()=>{if(current())try{onChange();}catch{}};
 const anchor=iso=>{clockServer=Date.parse(iso);clockLocal=monotonic();};
 const now=()=>new Date(clockServer+Math.max(0,monotonic()-clockLocal)).toISOString();
 function clearExpiry(){if(expiryTimer!==null)clearTimeout(expiryTimer);expiryTimer=null;}
 function reset(){++generation;clearExpiry();entry=null;busy=false;storageFault=false;state=freshState();view=freshView();clockServer=0;clockLocal=0;seedSelection=null;}
 function adopt(){
  const c=context();if(disposed||c.allowed!==true||typeof c.owner!=='string'||!UUID.test(c.owner)||!Number.isSafeInteger(c.epoch)||c.epoch<0){if(entry)reset();return false;}
  if(entry?.owner===c.owner&&entry.epoch===c.epoch)return true;
  reset();entry={owner:c.owner,epoch:c.epoch};
  try{state.pending=journal.read(c.owner);if(state.pending)state.phase='unknown';}catch{storageFault=true;state.phase='error';state.message='No se pudo comprobar la referencia pendiente de esta pestaña. No prepares otra fusión.';}
  return true;
 }
 const available=()=>adopt()&&current()&&!busy&&!context().busy&&context().blocked!==true&&!storageFault;
 function sourceAllowed(kind,id,directory=state.directory,index=state.archive){
  if(!current()||directory?.owner_id!==entry?.owner||index?.owner_id!==entry?.owner)return false;
  const roots=kind==='client'?directory.clients:kind==='person'?directory.people:null,root=roots?.find(row=>row.id===id),archived=archiveStateFor(index,kind,id);
  return Boolean(root&&archived?.archived===false&&archived.canonical_revision===root.revision);
 }
 function selectionAllowed(ids,survivor,kind=state.kind,directory=state.directory,index=state.archive){return Array.isArray(ids)&&ids.length>=2&&ids.length<=10&&ids.includes(survivor)&&ids.every(id=>sourceAllowed(kind,id,directory,index));}
 function assertSources(selection,directory,index){if(!selectionAllowed(selection.sourceIds,selection.survivorId,selection.kind,directory,index)){const error=Error('La selección incluye fichas archivadas o que ya no están disponibles. Actualiza el directorio y vuelve a comparar.');error.code='archive_selection';throw error;}}

 function fail(error,{unknown=false}={}){
  state.phase=unknown?'unknown':'error';state.message=error?.message||'No se pudo confirmar la operación. Vuelve a consultar.';state.preview=null;state.directory=null;state.archive=null;view.confirmed=false;clearExpiry();
  if(error?.denied){state.capabilities=null;if(typeof onDenied==='function')try{onDenied();}catch{}}
 }
 function retain(reference,{allowCommitRollback=false}={}){try{const saved=journal.write(reference,entry.owner,state.pending,{allowCommitRollback});state.pending=saved;return saved;}catch(error){storageFault=true;throw error;}}
 function retire(){
  if(!state.pending)return true;
  try{journal.clear(state.pending,entry.owner);state.pending=null;storageFault=false;return true;}catch{storageFault=true;return false;}
 }
 function watchExpiry(){
  clearExpiry();if(!current()||state.phase!=='prepared'||!state.plan)return;
  const remaining=Date.parse(state.plan.expires_at)-Date.parse(now());state.expired=remaining<=0;
  if(state.expired){view.confirmed=false;return;}
  const captured=entry,plan=state.plan;expiryTimer=setTimeout(()=>{expiryTimer=null;if(current(captured)&&state.phase==='prepared'&&state.plan===plan){state.expired=true;view.confirmed=false;notify();}},Math.min(2147483647,remaining+5));
 }
 async function recover(captured,ticket){
  const live=()=>current(captured)&&ticket===generation,reference=state.pending;
  const result=validateMergeStatus(await api.status(reference,captured.owner,live),{ownerId:captured.owner,requestId:reference.request_id});if(!live())return;
  if(!result.found){state.phase='unknown';state.message='Todavía no hay un resultado confirmado. Esta respuesta no demuestra que la operación haya fallado.';return;}
  if(reference.plan_id!==null&&(reference.plan_id!==result.plan.plan_id||reference.plan_digest!==result.plan.plan_digest))throw Error('El plan pendiente no coincide con la referencia de esta pestaña.');
  if(reference.plan_id===null)retain({...reference,plan_id:result.plan.plan_id,plan_digest:result.plan.plan_digest});
  state.plan=result.plan;state.kind=result.plan.kind;
  if(result.state==='applied'){
   state.receipt=result.result;state.phase='applied';state.preview=null;state.directory=null;state.archive=null;view=freshView();const cleared=retire();
   state.message=cleared?'Fusión confirmada por el servidor.':'La fusión está confirmada; no se pudo retirar su referencia de esta pestaña. Vuelve a consultar antes de preparar otra.';
   if(typeof onApplied==='function')try{onApplied(result.result);}catch{}return;
  }
  if(state.pending.operation==='commit'){
   state.phase='unknown';state.message='La confirmación de esta fusión sigue pendiente. Consulta su estado; no se reenviará automáticamente.';return;
  }
  const directory=validateDirectoryRead(await api.read(captured.owner,live),{ownerId:captured.owner});if(!live())return;anchor(directory.server_now);
  try{
   const archive=await archiveApi.read(captured.owner,live,directory);if(!live())return;anchor(archive.server_now);
   assertSources({kind:result.plan.kind,sourceIds:result.plan.source_ids,survivorId:result.plan.survivor_id},directory,archive);
   const preview=validateMergePreview(await api.preview({kind:result.plan.kind,sourceIds:result.plan.source_ids,survivorId:result.plan.survivor_id},captured.owner,live),{ownerId:captured.owner,directory,kind:result.plan.kind,sourceIds:result.plan.source_ids,survivorId:result.plan.survivor_id});if(!live())return;
   const plan=validatePreparedPlan(result.plan,{ownerId:captured.owner,requestId:reference.request_id,preview,resolutions:result.plan.resolutions});
   state.directory=directory;state.archive=archive;state.preview=preview;state.plan=plan;state.phase='prepared';state.message='Preparación recuperada. Revisa otra vez el impacto antes de confirmar.';
   view={...freshView(),sourceIds:[...plan.source_ids],survivorId:plan.survivor_id,choices:{...plan.resolutions}};watchExpiry();
  }catch(error){if(!live())return;if(error.denied||error.name!=='MergeDTOError'&&!['40001','PT409','P0001','archive_selection'].includes(error.code))throw error;state.directory=null;state.archive=null;state.preview=null;state.phase='stale';state.message='Esta preparación venció o las fichas cambiaron. No se enviará una orden de fusión. Descarta la preparación y vuelve a comparar.';}
 }
 async function load(){
  if(!adopt()||busy||context().busy)return false;
  if(storageFault){try{state.pending=journal.read(entry.owner);storageFault=false;}catch{notify();return false;}}
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;clearExpiry();busy=true;state.phase='loading';state.archive=null;state.message='';view.confirmed=false;notify();
  try{
   const caps=decodeMergeCapabilities(await api.capabilities(captured.owner,live),{ownerId:captured.owner});if(!live())return false;state.capabilities=caps;anchor(caps.server_now);
   if(state.pending)await recover(captured,ticket);
   else if(caps.can_preview){const directory=validateDirectoryRead(await api.read(captured.owner,live),{ownerId:captured.owner});if(!live())return false;const archive=await archiveApi.read(captured.owner,live,directory);if(!live())return false;anchor(archive.server_now);const kind=seedSelection?.kind||state.kind;state={...freshState(),kind,directory,archive,capabilities:caps,phase:'select'};view=freshView();if(seedSelection){if(seedSelection.sourceIds.every(id=>sourceAllowed(kind,id)))view.sourceIds=[...seedSelection.sourceIds];else state.message='La ficha seleccionada está archivada o cambió. Selecciona las fichas vigentes.';seedSelection=null;}}
   else{state.phase='disabled';state.directory=null;state.archive=null;state.preview=null;state.plan=null;}
   return true;
  }catch(error){if(live())fail(error,{unknown:Boolean(state.pending)});return false;}
  finally{if(live()){busy=false;notify();}}
 }
 function chooseKind(kind){if(!available()||state.pending||state.phase!=='select'||!['client','person'].includes(kind))return;state.kind=kind;view=freshView();notify();}
 function chooseQuery(query){if(!available()||state.pending||state.phase!=='select'||typeof query!=='string')return;view={...view,query:query.slice(0,500),pages:{...view.pages,selection:0}};}
 function toggleSource(id,checked){
  if(!available()||state.pending||state.phase!=='select'||typeof checked!=='boolean')return;
  const roots=state.kind==='client'?state.directory?.clients:state.directory?.people;if(!roots?.some(row=>row.id===id)||!sourceAllowed(state.kind,id))return;
  const selected=new Set(view.sourceIds);if(checked){if(selected.size>=10&&!selected.has(id))return;selected.add(id);}else selected.delete(id);
  view={...view,sourceIds:[...selected].sort(),survivorId:selected.has(view.survivorId)?view.survivorId:null};notify();
 }
 function chooseSurvivor(id){if(!available()||state.pending||state.phase!=='select'||!view.sourceIds.includes(id)||!sourceAllowed(state.kind,id))return;view={...view,survivorId:id};notify();}
 async function compare(){
  if(!available()||state.pending||state.phase!=='select'||!state.capabilities?.can_preview||view.sourceIds.length<2||view.sourceIds.length>10||!selectionAllowed(view.sourceIds,view.survivorId))return;
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation,selection=Object.freeze({kind:state.kind,sourceIds:Object.freeze([...view.sourceIds].sort()),survivorId:view.survivorId});busy=true;state.message='Consultando el impacto completo…';notify();
  try{
   const directory=validateDirectoryRead(await api.read(captured.owner,live),{ownerId:captured.owner});if(!live())return;
   const archive=await archiveApi.read(captured.owner,live,directory);if(!live())return;assertSources(selection,directory,archive);
   const preview=validateMergePreview(await api.preview(selection,captured.owner,live),{ownerId:captured.owner,directory,kind:selection.kind,sourceIds:selection.sourceIds,survivorId:selection.survivorId});if(!live())return;anchor(preview.server_now);
   state.directory=directory;state.archive=archive;state.preview=preview;state.plan=null;state.phase='preview';state.message='';view={...view,choices:{...initialMergeChoices(preview)},reason:'',confirmed:false,pages:{}};
  }catch(error){if(live())fail(error);}
  finally{if(live()){busy=false;notify();}}
 }
 function chooseField(field,sourceId){if(!available()||state.pending||state.phase!=='preview'||!PROFILE_FIELDS[state.kind].includes(field)||!state.preview.source_ids.includes(sourceId)||!sourceAllowed(state.kind,sourceId))return;view={...view,choices:{...view.choices,[field]:sourceId},confirmed:false};notify();}
 function chooseReason(reason){if(!available()||state.pending||state.phase!=='preview'||typeof reason!=='string')return;view={...view,reason:reason.slice(0,1000)};}
 async function prepare(){
  if(!available()||state.pending||state.phase!=='preview'||!state.capabilities?.can_prepare||!selectionAllowed(state.preview?.source_ids,state.preview?.survivor_id))return;
  let choices,reason;try{choices=validateMergeResolutions(view.choices,state.preview);reason=normalizeMergeReason(view.reason);}catch(error){state.message=error.message;notify();return;}
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation,preview=state.preview,requestId=globalThis.crypto.randomUUID(),intent=Object.freeze({requestId,kind:preview.kind,sourceIds:preview.source_ids,survivorId:preview.survivor_id,snapshotDigest:preview.snapshot_digest,resolutions:choices,reason});
  try{retain({version:1,owner_id:captured.owner,request_id:requestId,plan_id:null,plan_digest:null,operation:'prepare'});}catch(error){state.message=error.message;notify();return;}
  busy=true;state.message='Preparando el plan de fusión…';notify();
  try{
   const plan=validatePreparedPlan(await api.prepare(intent,captured.owner,live),{ownerId:captured.owner,requestId,preview,resolutions:choices});if(!live())return;
   retain({...state.pending,plan_id:plan.plan_id,plan_digest:plan.plan_digest});state.plan=plan;state.phase='prepared';state.message='El plan está preparado. La fusión todavía no se ha confirmado.';view={...view,confirmed:false};watchExpiry();
  }catch(error){
   if(!live())return;
   if(error.notAttempted||error.confirmedRejection){const cleared=retire();if(cleared)fail(error);else fail(Error('No se pudo retirar la referencia de la preparación rechazada.'),{unknown:true});}
   else fail(error,{unknown:true});
  }finally{if(live()){busy=false;notify();}}
 }
 function confirmChoice(checked){if(!available()||state.phase!=='prepared'||state.expired||typeof checked!=='boolean'||!selectionAllowed(state.plan?.source_ids,state.plan?.survivor_id))return;view={...view,confirmed:checked};notify();}
 async function confirm(){
  if(!available()||state.phase!=='prepared'||view.confirmed!==true||!state.capabilities?.enabled||!state.capabilities?.can_confirm||!state.pending||state.pending.operation!=='prepare'||!selectionAllowed(state.plan?.source_ids,state.plan?.survivor_id))return;
  try{assertPreparedPlanCurrent(state.plan,{ownerId:entry.owner,now:now()});}catch{state.expired=true;view.confirmed=false;state.message='El plan venció. Descarta la preparación y vuelve a comparar.';notify();return;}
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation,plan=state.plan;
  try{retain({...state.pending,operation:'commit'});}catch(error){state.message=error.message;notify();return;}
  clearExpiry();busy=true;view={...view,confirmed:false};state.message='Confirmando la fusión…';notify();
  try{
   const receipt=validateMergeReceipt(await api.confirm(plan,captured.owner,live),{ownerId:captured.owner,plan});if(!live())return;
   state.receipt=receipt;state.phase='applied';state.preview=null;state.directory=null;state.archive=null;view=freshView();state.message=retire()?'Fusión confirmada por el servidor.':'La fusión está confirmada; no se pudo retirar su referencia de esta pestaña. Vuelve a consultar antes de preparar otra.';
   if(typeof onApplied==='function')try{onApplied(receipt);}catch{}
  }catch(error){
   if(!live())return;
   if(error.notAttempted||error.confirmedRejection){try{retain({...state.pending,operation:'prepare'},{allowCommitRollback:true});if(error.denied)fail(error,{unknown:true});else{state.phase='stale';state.preview=null;state.directory=null;state.archive=null;state.message='El servidor no aceptó esta confirmación. Descarta la preparación y compara las fichas vigentes.';}}catch(storageError){fail(storageError,{unknown:true});}}
   else fail(error,{unknown:true});
  }finally{if(live()){busy=false;notify();}}
 }
 function discard(){
  if(!available()||state.pending?.operation==='commit')return;
  if(state.pending){if(!['prepared','stale'].includes(state.phase)||!retire()){state.message='No se pudo retirar la referencia pendiente. Vuelve a consultar.';notify();return;}state={...freshState(),kind:state.kind,capabilities:state.capabilities};view=freshView();void load();return;}
  if(state.phase==='preview'){state.phase='select';state.preview=null;state.plan=null;state.message='';view={...view,choices:{},reason:'',confirmed:false,pages:{}};notify();}
 }
 function impactPage(key,page){if(!available()||!['selection','records','contacts','projects','roles'].includes(key)||!Number.isSafeInteger(page)||page<0)return;view={...view,pages:{...view.pages,[key]:page}};notify();}
 function render(document){
  const allowed=adopt()&&current();return renderMergeWorkspace({document,state:allowed?state:{},view:allowed?view:{},contextReady:allowed,capabilities:allowed?state.capabilities:null,blocked:context().blocked===true,busy:busy||context().busy===true||storageFault,
   sourceAllowed:(kind,id)=>allowed&&sourceAllowed(kind,id),onExit:busy||state.pending||storageFault?undefined:()=>{reset();if(typeof onExit==='function')onExit();},onKind:chooseKind,onQuery:chooseQuery,onToggleSource:toggleSource,onSurvivor:chooseSurvivor,onPreview:()=>{void compare();},onChoice:chooseField,onReason:chooseReason,onPrepare:()=>{void prepare();},onConfirmChoice:confirmChoice,onConfirm:()=>{void confirm();},onConsult:()=>{void load();},onReload:()=>{void load();},onDiscard:discard,onImpactPage:impactPage});
 }
 function open(options={}){if(!adopt()||busy)return;if(!state.pending&&['client','person'].includes(options.kind)&&typeof options.sourceId==='string'&&UUID.test(options.sourceId))seedSelection=Object.freeze({kind:options.kind,sourceId:options.sourceId,sourceIds:Array.isArray(options.sourceIds)&&options.sourceIds.length>=1&&options.sourceIds.length<=10&&new Set(options.sourceIds).size===options.sourceIds.length&&options.sourceIds.every(id=>typeof id==='string'&&UUID.test(id))?[...options.sourceIds]:[options.sourceId]});void load();}
 return Object.freeze({open,load,render,reset,getState:()=>{const allowed=current();return Object.freeze({phase:allowed?state.phase:'idle',busy:allowed&&busy,pending:allowed&&(Boolean(state.pending)||storageFault),kind:allowed?state.kind:'client',canConfirm:allowed&&!busy&&!context().busy&&context().blocked!==true&&state.phase==='prepared'&&view.confirmed===true&&state.capabilities?.enabled===true&&state.capabilities.can_confirm===true&&!state.expired&&!storageFault&&selectionAllowed(state.plan?.source_ids,state.plan?.survivor_id)});},dispose(){reset();disposed=true;}});
}
