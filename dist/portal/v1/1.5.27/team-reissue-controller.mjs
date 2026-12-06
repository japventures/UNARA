import {createTeamReissueData} from './team-reissue-data.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const empty=()=>({owner:null,epoch:null,checks:{},status:'idle',requestId:null,request:null,message:'',blocked:false});
/** Host-owned Admin context plus a durable opaque request reference. Never replay a send. */
export function createTeamReissueController({client,storage,getContext,onChange,beginMutation,onSent}={}){
 if(typeof getContext!=='function'||typeof beginMutation!=='function')throw new TypeError('Falta el contexto de invitaciones.');
 const api=createTeamReissueData(client);let state=empty(),generation=0,statusRead=0,disposed=false;const checks=new Map();
 const context=()=>{const c=getContext();return c&&typeof c.owner==='string'&&UUID.test(c.owner)?c:null;};
 const key=owner=>'unara-team-reissue-v1:'+owner;
 const readId=owner=>{try{const value=storage?.getItem(key(owner));return typeof value==='string'&&UUID.test(value)?value.toLowerCase():null;}catch{return null;}};
 function writeId(owner,value){if(!storage||typeof storage.setItem!=='function')throw Error('No se pudo conservar la solicitud en esta pestaña.');storage.setItem(key(owner),value);if(storage.getItem(key(owner))!==value)throw Error('No se pudo conservar la solicitud en esta pestaña.');}
 function clearId(owner){try{storage?.removeItem(key(owner));}catch{}}
 const current=(scope,ticket)=>{const c=context();return !disposed&&ticket===generation&&c?.allowed===true&&c.owner===scope.owner&&c.epoch===scope.epoch;};
 function notify(){if(disposed)return;try{onChange?.();}catch{}}
 function adopt(c){if(state.owner!==c.owner||state.epoch!==c.epoch){++generation;++statusRead;checks.clear();state={...empty(),owner:c.owner,epoch:c.epoch,requestId:readId(c.owner)};}}
 function receipt(result){const r=result.request;state={...state,status:r?.state==='sent'?'ready':r?.state==='needs_review'?'uncertain':r?'pending':'uncertain',requestId:state.requestId,request:r||null,message:result.message,blocked:r?.state!=='sent'};}
 async function status(){
  const scope=context();if(!scope?.allowed||scope.busy)return;adopt(scope);const requestId=readId(scope.owner)||state.requestId;
  if(!requestId){state={...state,status:'ready',requestId:null,request:null,blocked:false};notify();return;}
  const ticket=generation,read=++statusRead,isCurrent=()=>current(scope,ticket)&&read===statusRead;
  state={...state,status:'loading',requestId,blocked:true,message:'Consultando el resultado de la solicitud…'};notify();
  try{const result=await api.status(requestId,scope.owner,isCurrent);if(!isCurrent())return;receipt(result);}
  catch(error){if(!isCurrent())return;state={...state,status:'uncertain',requestId,blocked:true,message:error.message||'No se pudo confirmar el envío. Consulta esta misma solicitud.'};}
  finally{if(isCurrent())notify();}
 }
 async function check(input){
  const scope=context();if(!scope?.allowed||scope.busy||scope.blocked)return;adopt(scope);
  const persisted=readId(scope.owner);
  if(persisted&&state.request?.state!=='sent'){state={...state,requestId:persisted,blocked:true,message:'Consulta el resultado pendiente antes de preparar otro envío.'};notify();return;}
  if((persisted||state.requestId)&&state.request?.state==='sent'){clearId(scope.owner);state={...state,requestId:null,request:null,status:'ready',blocked:false,message:''};}
  const ticket=generation,read=(checks.get(input.user_id)||0)+1;checks.set(input.user_id,read);
  const isCurrent=()=>current(scope,ticket)&&checks.get(input.user_id)===read;
  state={...state,checks:{...state.checks,[input.user_id]:{status:'loading',value:null,message:''}}};notify();
  try{const value=await api.eligibility(input,scope.owner,isCurrent);if(!isCurrent())return;state={...state,checks:{...state.checks,[input.user_id]:{status:'ready',value,message:''}}};}
  catch(error){if(!isCurrent())return;state={...state,checks:{...state.checks,[input.user_id]:{status:'error',value:null,message:error.message}}};}
  finally{if(isCurrent())notify();}
 }
 async function send(input){
  const scope=context();if(!scope?.allowed||scope.busy||scope.blocked)return;adopt(scope);
  if(readId(scope.owner)||state.requestId||state.blocked)return;
  const checked=state.checks[input.user_id],value=checked?.value;
  if(checked?.status!=='ready'||value?.ready!==true||value.eligible!==true||value.user_id!==input.user_id||value.email!==input.email||value.invited_at!==input.expected_invited_at)return;
  const ticket=generation,isCurrent=()=>current(scope,ticket);let requestId,release,accepted=false;
  try{
   requestId=globalThis.crypto.randomUUID();writeId(scope.owner,requestId);
   state={...state,status:'sending',requestId,request:null,blocked:true,message:'Solicitando un nuevo enlace individual…'};
   release=beginMutation(scope);if(typeof release!=='function'){clearId(scope.owner);state={...state,status:'error',requestId:null,blocked:false,message:'No se pudo iniciar la operación. Comprueba la cuenta de nuevo.'};notify();return;}
   notify();
   const result=await api.reissue({request_id:requestId,user_id:input.user_id,email:input.email,expected_invited_at:input.expected_invited_at},scope.owner,isCurrent);
   if(!isCurrent())return;receipt(result);state={...state,checks:{...state.checks,[input.user_id]:{status:'idle',value:null,message:''}}};accepted=result.request?.state==='sent';
  }catch(error){
   if(!isCurrent())return;
   const rejected=error.confirmedRejection===true&&error.unconfirmed!==true&&!error.request;
   if(rejected){clearId(scope.owner);state={...state,status:'error',requestId:null,request:null,blocked:false,message:error.message,checks:{...state.checks,[input.user_id]:{status:'idle',value:null,message:''}}};}
   else state={...state,status:requestId?'uncertain':'error',requestId:requestId||null,request:error.request||null,blocked:Boolean(requestId),message:error.message||'No se pudo confirmar el envío. Consulta el resultado antes de continuar.'};
  }finally{
   try{release?.();}catch{}
   if(isCurrent()){notify();if(accepted)try{onSent?.();}catch{}}
  }
 }
 return Object.freeze({
  getState(){const c=context();if(c)adopt(c);return {...state,checks:{...state.checks}};},
  restore(){const c=context();if(!c?.allowed||c.busy)return;adopt(c);if(state.status==='idle'&&state.requestId)void status();else if(state.status==='idle'){state={...state,status:'ready'};}},
  check,send,status,
  reset(){++generation;++statusRead;checks.clear();state=empty();},
  dispose(){if(disposed)return;disposed=true;++generation;++statusRead;checks.clear();state=empty();}
 });
}
