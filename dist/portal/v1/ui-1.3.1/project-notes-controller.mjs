import {createProjectNotesData,normalizeProjectNoteInput,decodeProjectNotesIntent,projectNotesReceiptMatches} from './project-notes-data.mjs';
import {renderProjectNotesView} from './project-notes-view.mjs?v=1.3.10';

const FIRMS=new Set(['vision_accounts','legalkey','northreach','amplify','smartketing','umber']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id=value=>typeof value==='string'&&UUID.test(value);
const ledgerKey=owner=>'unara-project-notes:v1:'+owner;
const MAX_LEDGER=262144,copy=value=>structuredClone(value);
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const initial=()=>({phase:'idle',scope:null,snapshot:null,selectedThreadId:null,mode:'list',draftKey:null,message:'',view:{query:'',page:1}});

/** One internal project/company scope. Every write uses the original draft
 * revision and a durable request reference. Opening never retries a write. */
export function createProjectNotesHost({client,storage,getContext,onChange,onDenied,onConvertTask,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de notas internas.');
 const api=createProjectNotesData(client,{waitForAuthorization}),drafts=new Map();
 let disposed=false,entry=null,generation=0,renderGeneration=0,busy=false,pending=null,pendingRaw=null,storageFault=false,deniedSignalled=false,state=initial();
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const valid=c=>c.allowed===true&&id(c.owner)&&Number.isSafeInteger(c.epoch)&&c.epoch>=0&&id(c.projectId)&&FIRMS.has(c.firmKey)&&(c.accessRevisionKey===undefined||typeof c.accessRevisionKey==='string'&&c.accessRevisionKey.length<=16384);
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&valid(c)&&c.owner===captured.owner&&c.epoch===captured.epoch&&c.projectId===captured.project&&c.firmKey===captured.firm&&(c.accessRevisionKey||'')===captured.accessKey;};
 const signal=(fn,value)=>{if(typeof fn==='function')try{fn(value);}catch{}};
 const notify=()=>{if(current())signal(onChange);};
 function reset(){++generation;++renderGeneration;entry=null;busy=false;pending=null;pendingRaw=null;storageFault=false;deniedSignalled=false;state=initial();drafts.clear();}
 function restore(){
  pending=null;pendingRaw=null;storageFault=false;
  try{if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function')throw Error();
   const raw=storage.getItem(ledgerKey(entry.owner));if(raw===null)return;
   if(typeof raw!=='string'||raw.length>MAX_LEDGER)throw Error();
   pending=decodeProjectNotesIntent(JSON.parse(raw),entry.owner);pendingRaw=raw;
  }catch{storageFault=true;}
 }
 function adopt(){const c=context();if(disposed||!valid(c)){if(entry)reset();return false;}if(current())return true;reset();entry=Object.freeze({owner:c.owner,epoch:c.epoch,project:c.projectId,firm:c.firmKey,accessKey:c.accessRevisionKey||''});restore();return true;}
 function retireStored(record){try{const key=ledgerKey(record.intent.owner_id);if(storage.getItem(key)!==record.raw)return false;storage.removeItem(key);return storage.getItem(key)===null;}catch{return false;}}
 function retire(record){const done=retireStored(record);if(pending?.request_id===record.intent.request_id){if(done){pending=null;pendingRaw=null;storageFault=false;}else storageFault=true;}return done;}
 function persist(value){
  if(!current()||pending||storageFault)throw Error('Hay un guardado anterior pendiente de confirmar.');
  const intent=decodeProjectNotesIntent(value,entry.owner),raw=JSON.stringify(intent),record={intent,raw};
  if(raw.length>MAX_LEDGER)throw Error('La referencia del mensaje supera el límite de recuperación.');
  if(storage.getItem(ledgerKey(entry.owner))!==null)throw Error('Hay otro guardado pendiente de esta cuenta.');
  try{storage.setItem(ledgerKey(entry.owner),raw);if(storage.getItem(ledgerKey(entry.owner))!==raw)throw Error('No se pudo conservar la referencia del mensaje.');}
  catch(error){error.notAttempted=true;error.preparedRecord=record;throw error;}
  pending=intent;pendingRaw=raw;return record;
 }
 const samePendingScope=()=>pending?.firm_key===entry?.firm&&pending?.project_id===entry?.project;
 const readable=()=>current()&&!busy&&!context().busy&&state.scope?.can_read===true&&state.snapshot!==null&&['ready','draft_stale'].includes(state.phase);
 const writable=()=>readable()&&!context().blocked&&!pending&&!storageFault&&state.phase==='ready'&&state.scope.can_comment===true;
 function deny(error){
  state.scope=null;state.snapshot=null;state.phase=pending?'unknown':'error';state.message=error?.message||'No se pudo comprobar el acceso a estas notas internas.';
  if(error?.denied){drafts.clear();state.mode='list';state.draftKey=null;if(!deniedSignalled){deniedSignalled=true;signal(onDenied,{projectId:entry.project,firmKey:entry.firm});}}
 }
 function activeDraft(){return state.draftKey?drafts.get(state.draftKey)||null:null;}
 function draftStale(draft,snapshot=state.snapshot){
  if(!draft||!snapshot)return false;
  if(draft.operation!=='thread_create'&&!snapshot.threads.some(t=>t.id===draft.threadId))return true;
  if(draft.operation==='post_update'){const row=snapshot.posts.find(p=>p.id===draft.postId&&p.thread_id===draft.threadId);return !row||row.revision!==draft.expectedRevision||row.author_id!==entry.owner;}
  return false;
 }
 function install(snapshot){
  state.snapshot=snapshot;state.phase='ready';
  if(state.selectedThreadId&&!snapshot.threads.some(t=>t.id===state.selectedThreadId)){state.selectedThreadId=null;if(state.mode!=='thread_create'){state.mode='list';state.draftKey=null;}}
  if(draftStale(activeDraft(),snapshot)){state.phase='draft_stale';state.message='El mensaje cambió. Conservamos tu borrador anterior; revísalo o descártalo antes de guardar.';}
 }
 function acknowledge(record,receipt){
  const retired=retire(record),key=record.intent.operation==='thread_create'?'thread:new':record.intent.operation==='reply_create'?'reply:'+record.intent.payload.thread_id:'edit:'+record.intent.payload.id;
  drafts.delete(key);state.mode='list';state.draftKey=null;state.selectedThreadId=receipt.thread.id;
  state.scope=null;state.snapshot=null;state.phase='applied_stale';state.message='Mensaje guardado y confirmado; falta actualizar la lectura.';
  return retired;
 }
 async function readAfterReceipt(record,receipt,retired,live){
  const scope=await api.self(entry.owner,entry.firm,entry.project,live);if(!live())return false;
  state.scope=scope;if(!scope.can_read){state.phase='applied_stale';state.message='El mensaje está confirmado, pero su lectura ya no está disponible.';return false;}
  const snapshot=await api.read(scope,live);if(!live())return false;
  if(!projectNotesReceiptMatches(snapshot,receipt,record.intent)){state.snapshot=null;state.phase='applied_stale';state.message='El mensaje quedó confirmado; falta comprobar su versión vigente. Actualiza antes de editar.';return false;}
  const newer=snapshot.posts.find(p=>p.id===receipt.post.id)?.revision>receipt.post.revision;
  state.message=newer?'Guardado confirmado. Se muestra una versión posterior del mensaje.':retired?'Mensaje guardado y confirmado.':'Mensaje confirmado; falta retirar su referencia local. Actualiza antes de editar.';
  install(snapshot);return true;
 }
 async function load(){
  if(!adopt()||busy||context().busy)return false;restore();
  if(pending&&!samePendingScope()){state={...initial(),phase:'pending_other',message:'Hay un guardado pendiente en otro proyecto o equipo. Vuelve a su sección de origen para consultar el resultado.'};notify();return false;}
  if(storageFault){state={...initial(),phase:'error',message:'No se pudo validar la referencia local. No enviaremos otro mensaje hasta revisar la recuperación.'};notify();return false;}
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;let receipt=null;
  busy=true;state.phase='loading';state.scope=null;state.snapshot=null;state.message='Consultando las notas internas…';notify();
  try{
   const scope=await api.self(captured.owner,captured.firm,captured.project,live);if(!live())return false;state.scope=scope;
   if(!scope.can_read){state.phase='disabled';state.message='Las notas no están disponibles con el acceso actual a este equipo.';return false;}
   if(pending){
    const record={intent:pending,raw:pendingRaw},result=await api.status(record.intent,scope,live);if(!live())return false;
    if(!result.found){state.phase='unknown';state.message='El servidor todavía no confirmó el resultado. Conservamos la referencia; no se reenviará automáticamente.';return false;}
    receipt=result.result;const retired=acknowledge(record,receipt);if(!live())return true;
    await readAfterReceipt(record,receipt,retired,live);return true;
   }
   const snapshot=await api.read(scope,live);if(!live())return false;state.message='';install(snapshot);return true;
  }catch(error){if(live()){if(receipt){state.scope=null;state.snapshot=null;state.phase='applied_stale';state.message='El mensaje original está confirmado; falta recuperar la lectura autorizada.';if(error.denied&&!deniedSignalled){deniedSignalled=true;signal(onDenied);}}else deny(error);}return Boolean(receipt);}
  finally{if(live()){busy=false;notify();}}
 }
 function open(){if(!adopt())return false;if(state.phase==='idle'&&!busy&&!context().busy)void load();return true;}
 function selectThread(threadId){if(!readable()||!state.snapshot.threads.some(t=>t.id===threadId))return false;state.selectedThreadId=threadId;state.mode='list';state.draftKey=null;state.phase='ready';state.message='';notify();return true;}
 function composeThread(){
  if(!writable())return false;const key='thread:new';
  if(!drafts.has(key))drafts.set(key,{operation:'thread_create',threadId:globalThis.crypto.randomUUID(),postId:globalThis.crypto.randomUUID(),expectedRevision:0,threadBase:null,postBase:null,input:{title:'',body:'',mention_user_ids:[]}});
  state.mode='thread_create';state.draftKey=key;state.phase='ready';state.message='';notify();return true;
 }
 function composeReply(threadId=state.selectedThreadId){
  if(!writable())return false;const thread=state.snapshot.threads.find(t=>t.id===threadId);if(!thread)return false;
  const key='reply:'+threadId;if(!drafts.has(key))drafts.set(key,{operation:'reply_create',threadId,postId:globalThis.crypto.randomUUID(),expectedRevision:0,threadBase:copy(thread),postBase:null,input:{body:'',mention_user_ids:[]}});
  state.selectedThreadId=threadId;state.mode='reply_create';state.draftKey=key;state.phase='ready';state.message='';notify();return true;
 }
 function editPost(postId){
  if(!writable())return false;const post=state.snapshot.posts.find(p=>p.id===postId&&p.author_id===entry.owner),thread=state.snapshot.threads.find(t=>t.id===post?.thread_id);if(!post||!thread)return false;
  const key='edit:'+postId;if(!drafts.has(key))drafts.set(key,{operation:'post_update',threadId:thread.id,postId,expectedRevision:post.revision,threadBase:copy(thread),postBase:copy(post),input:{body:post.body,mention_user_ids:post.mentions.map(m=>m.user_id).sort()}});
  state.selectedThreadId=thread.id;state.mode='post_update';state.draftKey=key;state.phase=draftStale(activeDraft())?'draft_stale':'ready';state.message=state.phase==='draft_stale'?'El mensaje cambió. Tu borrador anterior se conserva.':'';notify();return true;
 }
 function rememberDraft(value){
  if(!current()||busy||context().busy||context().blocked||pending||storageFault||!['ready','draft_stale'].includes(state.phase))return false;
  const draft=activeDraft();if(!draft||!value||value.operation!==draft.operation||value.postId!==draft.postId||value.threadId!==draft.threadId||value.expectedRevision!==draft.expectedRevision||!value.input||!Array.isArray(value.input.mention_user_ids)||value.input.mention_user_ids.length>20)return false;
  if(typeof value.input.body!=='string'||draft.operation==='thread_create'&&typeof value.input.title!=='string')return false;
  draft.input={...(draft.operation==='thread_create'?{title:value.input.title}:{}),body:value.input.body,mention_user_ids:[...value.input.mention_user_ids]};return true;
 }
 function makeIntent(draft){
  if(!writable()||!draft||draftStale(draft))throw Error('Actualiza el mensaje y revisa su borrador antes de guardar.');
  const input=normalizeProjectNoteInput(draft.input,{thread:draft.operation==='thread_create'}),allowed=new Set(state.snapshot.mention_options.map(m=>m.user_id));
  if(input.mention_user_ids.some(user=>!allowed.has(user)))throw Error('Quita las menciones que ya no están disponibles o selecciona integrantes activos de este equipo.');
  const payload=draft.operation==='thread_create'?{id:draft.threadId,post_id:draft.postId,input}:draft.operation==='reply_create'?{id:draft.postId,thread_id:draft.threadId,input}:{id:draft.postId,thread_id:draft.threadId,expected_revision:draft.expectedRevision,input};
  return decodeProjectNotesIntent({version:1,owner_id:entry.owner,firm_key:entry.firm,project_id:entry.project,permission_fingerprint:state.scope.permission_fingerprint,request_id:globalThis.crypto.randomUUID(),operation:draft.operation,payload,previous:draft.operation==='thread_create'?null:{thread:draft.threadBase,post:draft.postBase}},entry.owner);
 }
 async function save(value=null){
  if(!writable())return false;if(value!==null&&!rememberDraft(value))return false;
  let record;try{record=persist(makeIntent(activeDraft()));}catch(error){if(error.preparedRecord)retireStored(error.preparedRecord);restore();state.message=error.message||'Revisa el mensaje antes de enviarlo.';if(pending||storageFault){state.scope=null;state.snapshot=null;state.phase=pending?'unknown':'error';}notify();return false;}
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;let receipt=null;busy=true;state.phase='saving';state.message='Guardando y confirmando el mensaje…';notify();
  try{receipt=await api.save(record.intent,live);if(!live())return false;const retired=acknowledge(record,receipt);if(!live())return true;await readAfterReceipt(record,receipt,retired,live);return true;}
  catch(error){
   if(!live()){if(!receipt&&(error.notAttempted||error.confirmedRejection))retireStored(record);return false;}
   if(receipt){state.scope=null;state.snapshot=null;state.phase='applied_stale';state.message='El mensaje se confirmó; falta actualizar su lectura.';return true;}
   if(error.notAttempted||error.confirmedRejection){const retired=retire(record);state.phase=retired?'error':'unknown';state.scope=null;state.snapshot=null;state.message=(error.message||'El servidor rechazó el cambio.')+' Conservamos tu borrador.';}
   else{state.phase='unknown';state.scope=null;state.snapshot=null;state.message='No se confirmó el resultado. Consulta su estado antes de guardar otro mensaje.';}
   if(error.denied&&!deniedSignalled){deniedSignalled=true;signal(onDenied);}return false;
  }finally{if(live()){busy=false;notify();}}
 }
 function discard(){if(!readable()||context().blocked||pending||storageFault)return false;if(state.draftKey)drafts.delete(state.draftKey);state.mode='list';state.draftKey=null;state.phase='ready';state.message='';notify();return true;}
 async function retryPending(){
  if(!adopt()||busy||context().busy||context().blocked)return false;restore();if(!pending||storageFault||!samePendingScope())return false;
  const record={intent:pending,raw:pendingRaw},captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;let receipt=null;
  busy=true;state.scope=null;state.snapshot=null;state.phase='checking';state.message='Consultando la referencia original…';notify();
  try{
   let scope=await api.self(captured.owner,captured.firm,captured.project,live);if(!live())return false;state.scope=scope;
   const response=await api.status(record.intent,scope,live);if(!live())return false;
   if(response.found)receipt=response.result;
   else{
    scope=await api.self(captured.owner,captured.firm,captured.project,live);if(!live())return false;state.scope=scope;
    if(scope.permission_fingerprint!==record.intent.permission_fingerprint||response.permission_fingerprint!==record.intent.permission_fingerprint||!scope.can_read||!scope.can_comment){state.phase='unknown';state.message='La autorización cambió. Conservamos la referencia y solo consultaremos el resultado histórico.';return false;}
    if(storage.getItem(ledgerKey(captured.owner))!==record.raw){storageFault=true;state.phase='unknown';state.message='La referencia local cambió. No se reenviará otro mensaje.';return false;}
    state.phase='saving';state.message='Reintentando únicamente el guardado original solicitado…';notify();receipt=await api.save(record.intent,live);if(!live())return false;
   }
   const retired=acknowledge(record,receipt);if(!live())return true;await readAfterReceipt(record,receipt,retired,live);return true;
  }catch(error){if(live()){state.scope=null;state.snapshot=null;state.phase=receipt?'applied_stale':'unknown';state.message=receipt?'El guardado original está confirmado; falta actualizar la lectura.':'No se confirmó el resultado original. Conservamos su referencia; no se creó otro guardado.';if(error.denied&&!deniedSignalled){deniedSignalled=true;signal(onDenied);}}return Boolean(receipt);}
  finally{if(live()){busy=false;notify();}}
 }
 function convertPost(postId){
  if(!writable()||typeof onConvertTask!=='function')return false;const post=state.snapshot.posts.find(p=>p.id===postId),thread=state.snapshot.threads.find(t=>t.id===post?.thread_id);if(!post||!thread)return false;
  signal(onConvertTask,{projectId:entry.project,firmKey:entry.firm,title:thread.title,body:post.body,source:{threadId:thread.id,postId:post.id}});return true;
 }
 function getState(){
  const admitted=adopt()&&current(),safe=admitted?state:initial(),draft=admitted?activeDraft():null;
  return freeze({phase:safe.phase,busy:admitted&&(busy||context().busy===true),pending:admitted&&(Boolean(pending)||storageFault),hasPending:admitted&&(Boolean(pending)||storageFault),pendingProjectId:admitted?pending?.project_id??null:null,pendingFirmKey:admitted?pending?.firm_key??null:null,storageFault:admitted&&storageFault,canRead:admitted&&safe.scope?.can_read===true,canComment:admitted&&writable(),projectId:admitted?entry.project:null,firmKey:admitted?entry.firm:null,ownerId:admitted?entry.owner:null,selectedThreadId:safe.selectedThreadId,mode:safe.mode,message:safe.message,view:copy(safe.view),scope:safe.scope,snapshot:safe.snapshot,draft:draft?copy(draft):null,canRetryPending:admitted&&!busy&&!context().busy&&!context().blocked&&!storageFault&&samePendingScope()&&safe.scope?.can_comment===true&&safe.scope.permission_fingerprint===pending?.permission_fingerprint});
 }
 function render({document}={}){
  const admitted=adopt(),captured=entry,rendered=++renderGeneration,live=()=>admitted&&current(captured)&&renderGeneration===rendered,safe=getState();
  return renderProjectNotesView({document,state:safe,isCurrent:live,onRefresh:()=>void load(),onNew:composeThread,onSelectThread:selectThread,onReply:composeReply,onEditPost:editPost,onDraft:rememberDraft,onSave:value=>void save(value),onDiscard:discard,onRetry:()=>void retryPending(),onConvert:convertPost,onViewChange:value=>{if(live()&&typeof value?.query==='string'&&value.query.length<=240&&Number.isSafeInteger(value.page)&&value.page>0)state.view={query:value.query,page:value.page};}});
 }
 return Object.freeze({open,load,refresh:load,render,getState,selectThread,composeThread,composeReply,editPost,rememberDraft,save,discard,retryPending,requestStatus:load,convertPost,reset,dispose(){if(disposed)return;reset();disposed=true;}});
}
