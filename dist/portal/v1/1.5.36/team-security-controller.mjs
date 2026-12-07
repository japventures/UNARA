import {createTeamSecurityData} from './team-security-data.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=v=>typeof v==='string'&&UUID.test(v),ops=new Set(['reset_password','reset_mfa']);
const blank=()=>({owner:null,epoch:null,userId:null,status:'idle',target:null,ready:{password_reset:false,mfa_reset:false},pending:null,request:null,missing:false,message:''});
export function createTeamSecurityController({client,storage,getContext,onChange,beginMutation,onDenied,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof beginMutation!=='function')throw new TypeError('Falta el contexto de seguridad.');
 let state=blank(),generation=0,read=0,disposed=false,writing=false;
 const key=owner=>'unara-team-security-v2:'+owner;
 const context=()=>{const c=getContext();return c?.allowed===true&&id(c.owner)?c:null;};
 const notify=()=>{if(!disposed)try{onChange?.();}catch{}};
 function journal(owner){
  try{const raw=storage?.getItem(key(owner));if(!raw)return null;if(raw.length>1000)throw 0;const p=JSON.parse(raw);
   if(p.version!==1||p.owner!==owner||!id(p.requestId)||!id(p.userId)||!ops.has(p.operation)||!Number.isSafeInteger(p.expectedRevision)||p.expectedRevision<0||p.expectedRevision>=2147483647||!['preparing','prepared','dispatching','uncertain'].includes(p.phase))throw 0;
   return p;
  }catch{return {invalid:true,owner};}
 }
 function saveJournal(owner,p){if(!storage)throw Error('No se pudo conservar la referencia de la acción.');const raw=JSON.stringify(p);storage.setItem(key(owner),raw);if(storage.getItem(key(owner))!==raw)throw Error('No se pudo conservar la referencia de la acción.');}
 function forget(owner){try{storage?.removeItem(key(owner));return !storage?.getItem(key(owner));}catch{return false;}}
 function adopt(c){if(state.owner!==c.owner||state.epoch!==c.epoch){++generation;++read;state={...blank(),owner:c.owner,epoch:c.epoch,pending:journal(c.owner)};}}
 function current(c,g,r=null){const n=context();return !disposed&&g===generation&&(r===null||r===read)&&n?.owner===c.owner&&n.epoch===c.epoch;}
 function accept(c,result){
  if(result.target&&result.target.user_id===state.userId)state.target=result.target;
  state.ready=result.ready;state.message=result.message||'';
  if(result.missing)state.missing=true;
  if(result.missing&&state.pending&&!state.pending.invalid){state.pending={...state.pending,phase:'preparing'};state.request=null;saveJournal(c.owner,state.pending);}
  if(result.request){
   state.missing=false;
   const p=state.pending;
   if(!p||p.invalid||p.requestId!==result.request.request_id||p.userId!==result.request.user_id||p.operation!==result.request.operation)throw Error('El resultado corresponde a otra acción.');
   state.request=result.request;
   if(['provider_accepted','rejected'].includes(result.request.state)){
    if(!forget(c.owner))throw Error('La referencia sigue pendiente. Consulta su estado antes de continuar.');
    state.pending=null;
   }else{
    state.pending={...p,phase:result.request.state==='prepared'?'prepared':'uncertain'};saveJournal(c.owner,state.pending);
   }
  }
 }
 async function select(userId){
  const c=context();if(!c||c.busy||writing||!id(userId))return;adopt(c);
  if(state.userId!==userId){++generation;++read;state={...blank(),owner:c.owner,epoch:c.epoch,userId,pending:journal(c.owner)};}
  const g=generation,r=++read,isCurrent=()=>current(c,g,r),api=createTeamSecurityData({client,ownerId:c.owner,epoch:c.epoch,isCurrent,waitForAuthorization});
  state.status='loading';state.missing=false;state.target=null;state.message='';notify();
  try{
   const result=await api.target(userId);if(!isCurrent())return;accept(c,result);state.status='ready';
   if(state.pending&&!state.pending.invalid){const seen=await api.status(state.pending.requestId);if(!isCurrent())return;accept(c,seen);}
   if(state.pending?.invalid)state.message='No se pudo leer la referencia anterior. Requiere revisión antes de otra acción.';
  }catch(e){if(!isCurrent())return;state.status='error';state.message=e.message||'No se pudo consultar la cuenta.';if(e.denied)try{onDenied?.();}catch{}}
  finally{if(isCurrent())notify();}
 }
 async function status(){
  const c=context();if(!c||c.busy||writing)return;adopt(c);const p=state.pending||journal(c.owner);if(!p||p.invalid){if(p?.invalid){state.pending=p;state.message='La referencia de seguridad requiere revisión.';notify();}return;}
  state.pending=p;const g=generation,r=++read,isCurrent=()=>current(c,g,r),api=createTeamSecurityData({client,ownerId:c.owner,epoch:c.epoch,isCurrent,waitForAuthorization});state.status='loading';state.missing=false;notify();
  try{const result=await api.status(p.requestId);if(!isCurrent())return;accept(c,result);state.status='ready';}
  catch(e){if(!isCurrent())return;state.status='error';state.message=e.message||'No se pudo confirmar el estado.';if(e.denied)try{onDenied?.();}catch{}}
  finally{if(isCurrent())notify();}
 }
 // Only call in response to an explicit, target-specific confirmed user action.
 async function send({userId,operation,expectedRevision}={}){
  const c=context();if(!c||c.busy||writing||!id(userId)||!ops.has(operation)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=2147483647)return;adopt(c);
  if(state.userId!==userId||state.status!=='ready'||state.target?.user_id!==userId)return;
  let p=state.pending||journal(c.owner);
  if(p&&(p.invalid||p.userId!==userId||p.operation!==operation||p.expectedRevision!==expectedRevision)){state.pending=p;state.message='Consulta y resuelve la acción pendiente antes de iniciar otra.';notify();return;}
  const flag=operation==='reset_password'?'password_reset':'mfa_reset';
  if(state.ready[flag]!==true||!p&&state.target.eligibility?.[operation]?.allowed!==true)return;
  if(p&&!resumeInfo())return;
  const g=generation,isCurrent=()=>current(c,g),api=createTeamSecurityData({client,ownerId:c.owner,epoch:c.epoch,isCurrent,waitForAuthorization});let release;
  try{
   if(!p){p={version:1,owner:c.owner,requestId:globalThis.crypto.randomUUID(),userId,operation,expectedRevision,phase:'preparing'};saveJournal(c.owner,p);}
   state.pending=p;
   release=beginMutation(c);if(typeof release!=='function'){state.message='No se pudo iniciar la acción. Consulta su estado.';notify();return;}
   writing=true;state.status='sending';state.message='Procesando la acción confirmada…';notify();
   let result;
   if(p.phase==='preparing')result=await api.prepare({requestId:p.requestId,userId,operation,expectedRevision});
   else result=await api.status(p.requestId);
   if(!isCurrent())return;accept(c,result);
   if(result.missing){result=await api.prepare({requestId:p.requestId,userId,operation,expectedRevision});if(!isCurrent())return;accept(c,result);}
   if(!state.pending||result.request.state!=='prepared'){state.status='ready';return;}
   // Persist the sole dispatch attempt before the network boundary.
   p={...p,phase:'dispatching'};saveJournal(c.owner,p);state.pending=p;
   const sent=await api.dispatch({requestId:p.requestId,expectedRevision:result.request.revision});
   if(!isCurrent())return;accept(c,sent);state.status='ready';
  }catch(e){
   if(!isCurrent())return;
   const stored=journal(c.owner);state.pending=stored||p;
   if(state.pending&&!state.pending.invalid){state.pending={...state.pending,phase:'uncertain'};try{saveJournal(c.owner,state.pending);}catch{}}
   state.status='error';state.message=e.message||'El resultado requiere revisión. Consulta su estado; no se repetirá automáticamente.';
   if(e.denied)try{onDenied?.();}catch{}
  }finally{writing=false;try{release?.();}catch{}if(isCurrent())notify();}
 }
 function resumeInfo(){
  const c=context(),p=state.pending;if(!c||c.busy||writing||state.status!=='ready'||state.owner!==c.owner||state.epoch!==c.epoch||!p||p.invalid||p.userId!==state.userId||state.target?.user_id!==p.userId||state.target.revision!==p.expectedRevision)return null;
  const ready=p.operation==='reset_password'?state.ready.password_reset:state.ready.mfa_reset;
  const knownPrepared=state.request?.request_id===p.requestId&&state.request.user_id===p.userId&&state.request.operation===p.operation&&state.request.state==='prepared'&&Date.parse(state.request.expires_at)>Date.now();
  const knownMissing=state.missing===true&&!state.request&&state.target.eligibility?.[p.operation]?.allowed===true;
  return ready===true&&(knownPrepared||knownMissing)?{userId:p.userId,operation:p.operation,expectedRevision:p.expectedRevision}:null;
 }
 return Object.freeze({
  select,getState:()=>{const resume=resumeInfo();return structuredClone({...state,canResume:!!resume,resume});},send,status,
  reset(){++generation;++read;state=blank();},
  dispose(){disposed=true;++generation;++read;state=blank();}
 });
}
