// Equipo: ordinary authenticated Edge transport. No API keys, direct Auth writes,
// automatic retries, or role grants. The reviewed UUID remains the caller's intent.
const FUNCTION='unara-team-invites';
const DEADLINE_MS=45000, ERROR_LIMIT=16384;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATES=new Set(['prepared','sending','sent','needs_review']);
const CODES=new Set(['invalid_request','unauthorized','forbidden','expired_session','not_configured','conflict','account_exists','unavailable','delivery_unconfirmed']);
const REJECTIONS=new Set(['invalid_request','account_exists','not_configured','forbidden','unauthorized']);
const DENIED=new Set(['unauthorized','forbidden','expired_session']);
const REJECTION_STATUS={invalid_request:new Set([400,405,413,415]),account_exists:new Set([409]),not_configured:new Set([503]),forbidden:new Set([403]),unauthorized:new Set([401])};
class TeamInvitesError extends Error{}
const MESSAGE={
 invalid_request:'Revisa los datos de la invitación.',
 unauthorized:'Inicia sesión para continuar.',
 forbidden:'Se requiere una cuenta Admin con sesión verificada vigente.',
 expired_session:'La sesión de Admin venció. Inicia sesión de nuevo.',
 not_configured:'El envío de invitaciones está pendiente de configurar y verificar.',
 conflict:'La solicitud cambió o pertenece a otro contexto. Actualiza antes de continuar.',
 account_exists:'La cuenta ya está registrada. Búscala en Equipo para revisar su acceso.',
 unavailable:'No se pudo consultar la invitación. Actualiza su estado.',
 delivery_unconfirmed:'No se pudo confirmar el envío. Conserva esta solicitud y actualiza su estado antes de crear otra.',
 timeout:'Se agotó el tiempo de la consulta. Actualiza el estado de la misma solicitud.',
 stale:'Cambió la sesión o la vista. No se mostró el resultado de la operación.'
};
const obj=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const keys=(value,wanted)=>obj(value)&&Object.keys(value).length===wanted.length&&wanted.every(key=>Object.hasOwn(value,key));
const asId=value=>typeof value==='string'&&UUID.test(value)?value.toLowerCase():null;
const normalEmail=value=>{
 if(typeof value!=='string')return null;const email=value.trim().toLowerCase();
 return [...email].length<=254&&/^\S+@\S+\.\S+$/.test(email)&&!/[\x00-\x1f\x7f]/.test(email)?email:null;
};
const timestamp=value=>typeof value==='string'&&value.length<=40&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:?\d{2})$/.test(value)&&Number.isFinite(Date.parse(value));
const messageText=value=>typeof value==='string'&&value.length>0&&value.length<=500&&!/[\x00-\x1f\x7f]/.test(value);
const now=()=>globalThis.performance?.now?.()??Date.now();
const ignored=()=>{};
function safeRequest(value,expected){
 if(!keys(value,['request_id','actor_id','email','state','revision','user_id','error_code','created_at','updated_at']))return null;
 const requestId=asId(value.request_id),actorId=asId(value.actor_id),email=normalEmail(value.email),userId=value.user_id===null?null:asId(value.user_id);
 if(!requestId||requestId!==expected.requestId||!actorId||actorId!==expected.ownerId||!email||email!==value.email||
    (expected.email!==null&&email!==expected.email)||!STATES.has(value.state)||
    !Number.isSafeInteger(value.revision)||value.revision<1||
    (value.user_id!==null&&!userId)||(value.state==='sent'&&!userId)||
    !(value.error_code===null||typeof value.error_code==='string'&&/^[a-z0-9_]{1,80}$/.test(value.error_code))||
    !timestamp(value.created_at)||!timestamp(value.updated_at)||Date.parse(value.updated_at)<Date.parse(value.created_at))return null;
 return Object.freeze({request_id:requestId,actor_id:actorId,email,state:value.state,revision:value.revision,user_id:userId,
    error_code:value.error_code,created_at:value.created_at,updated_at:value.updated_at});
}
function goodMessage(ready,request){
 if(!request)return ready?'El envío está habilitado. Cada invitación requiere una acción explícita de Admin.':MESSAGE.not_configured;
 if(request.state==='sent')return 'El servicio de correo aceptó la invitación. Esta solicitud no habilita permisos; revisa el acceso en Equipo.';
 if(request.state==='prepared')return 'Invitación preparada; todavía no se ha solicitado el correo.';
 if(request.state==='sending')return 'El envío está en proceso. Consulta el estado de esta solicitud sin reenviarla.';
 return 'No se confirmó el envío. Esta solicitud requiere revisión; consulta su estado y la cuenta antes de continuar.';
}
function safeEnvelope(value,expected){
 if(!keys(value,['ready','message','request','requested_access','access_granted_by_invite'])||
    typeof value.ready!=='boolean'||!messageText(value.message)||value.requested_access!=='overview'||value.access_granted_by_invite!==false)return null;
 const request=value.request===null?null:safeRequest(value.request,expected);
 if(value.request!==null&&!request)return null;
 if(expected.action==='invite'&&!request||expected.requestId===null&&request)return null;
 return Object.freeze({ready:value.ready,message:goodMessage(value.ready,request),request,
    requested_access:'overview',access_granted_by_invite:false});
}
function safeError(value,expected){
 if(!(keys(value,['error'])||keys(value,['error','request']))||
    !keys(value.error,['code','message','retryable','unconfirmed'])||!CODES.has(value.error.code)||
    !messageText(value.error.message)||typeof value.error.retryable!=='boolean'||typeof value.error.unconfirmed!=='boolean')return null;
 const request=!Object.hasOwn(value,'request')||value.request===null?null:safeRequest(value.request,expected);
 if(Object.hasOwn(value,'request')&&value.request!==null&&!request)return null;
 return {code:value.error.code,unconfirmed:value.error.unconfirmed,request};
}
function issue(code,context,{denied=false,stale=false,uncertain=false,confirmedRejection=false,serverUnconfirmed=false,request=null}={}){
 const unconfirmed=Boolean(serverUnconfirmed||context?.attempted&&!confirmedRejection);
 const deniedFlag=Boolean(denied||DENIED.has(code));
 const failure=new TeamInvitesError(stale?MESSAGE.stale:unconfirmed&&!deniedFlag?MESSAGE.delivery_unconfirmed:MESSAGE[code]||MESSAGE.unavailable);
 failure.name='TeamInvitesError';
 Object.assign(failure,{code,denied:deniedFlag,stale:Boolean(stale),unconfirmed,
  uncertain:Boolean(uncertain||unconfirmed),confirmedRejection:Boolean(confirmedRejection),request,
  requestId:context?.expected?.requestId??null,retryable:false});
 return failure;
}
function guard(context){
 let good=false;try{good=context.isCurrent()===true;}catch{}
 if(!good)throw issue('stale',context,{stale:true});
 if(context.dead||now()>=context.deadline)throw issue('timeout',context,{uncertain:true});
}
async function verifyOwner(client,context){
 guard(context);
 let result;
 try{result=await client.auth.getUser();}
 catch{guard(context);throw issue('unavailable',context,{uncertain:true});}
 guard(context);
 if(result?.error){
  const denied=[401,403].includes(Number(result.error.status));
  throw issue(denied?'unauthorized':'unavailable',context,{denied,uncertain:!denied});
 }
 if(asId(result?.data?.user?.id)!==context.expected.ownerId||result?.data?.user?.is_anonymous!==false)
  throw issue('forbidden',context,{denied:true,stale:true});
}
// SDK FunctionsHttpError.context is the original Response. Read only bounded,
// structured JSON; never pass the provider body, headers or message to UI.
async function boundedErrorJson(error,context){
 const response=error?.context;
 if(typeof Response==='undefined'||!(response instanceof Response)||response.bodyUsed||!response.body)return null;
 if(error?.name!=='FunctionsHttpError'||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')){
  try{Promise.resolve(response.body.cancel()).catch(ignored);}catch{}return null;
 }
 const declared=response.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>ERROR_LIMIT)){
  try{Promise.resolve(response.body.cancel()).catch(ignored);}catch{}return null;
 }
 const reader=response.body.getReader(),parts=[];let length=0,complete=false;
 try{
  for(;;){
   guard(context);
   const part=await Promise.race([reader.read(),context.timeout]);
   guard(context);
   if(part.done){complete=true;break;}
   if(!(part.value instanceof Uint8Array))return null;
   length+=part.value.byteLength;if(length>ERROR_LIMIT)return null;
   parts.push(part.value);
  }
  const bytes=new Uint8Array(length);let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }catch(error){
  if(error instanceof TeamInvitesError)throw error;
  return null;
 }finally{
  if(!complete)try{Promise.resolve(reader.cancel()).catch(ignored);}catch{}
  try{reader.releaseLock();}catch{}
 }
}
async function runOperation(client,expected,isCurrent){
 const context={expected,isCurrent,attempted:false,deadline:now()+DEADLINE_MS,dead:false,timeout:null};
 let timer;if(typeof AbortController!=='function')throw issue('unavailable',context);
 const controller=new AbortController();
 context.timeout=new Promise((_,reject)=>{
  timer=setTimeout(()=>{context.dead=true;try{controller.abort();}catch{}reject(issue('timeout',context,{uncertain:true}));},DEADLINE_MS);
 });
 const operation=async()=>{
  await verifyOwner(client,context);
  guard(context);
  const body=expected.action==='status'?{action:'status',...(expected.requestId!==null?{request_id:expected.requestId}:{})}:
   {action:'invite',request_id:expected.requestId,email:expected.email};
  let result,threw=false;
  context.attempted=expected.action==='invite';
  try{
   result=await client.functions.invoke(FUNCTION,{body,signal:controller.signal,timeout:Math.max(1,Math.floor(context.deadline-now()))});
  }catch{threw=true;}
  guard(context);
  // Re-read the ordinary user even on a non-2xx response. A stale/changed actor
  // must not see another session's DTO.
  await verifyOwner(client,context);
  guard(context);
  if(threw||!obj(result))throw issue('unavailable',context,{uncertain:true});
  if(result.error){
   const decoded=await boundedErrorJson(result.error,context);
   guard(context);
   const details=safeError(decoded,expected);
   if(details){
    // An uncertain/in-progress/sent request must never be treated as safe to
    // resend. The UI keeps the same UUID and offers status only.
    const stopped=!details.request||details.request.state==='needs_review';
    const confirmedRejection=expected.action==='invite'&&REJECTIONS.has(details.code)&&
     REJECTION_STATUS[details.code]?.has(result.error.context.status)===true&&!details.unconfirmed&&stopped;
    throw issue(details.code,context,{confirmedRejection,serverUnconfirmed:details.unconfirmed,request:details.request});
   }
   const response=result.error.context;
   const denied=typeof Response!=='undefined'&&response instanceof Response&&[401,403].includes(response.status);
   throw issue(denied?'forbidden':'unavailable',context,{denied,uncertain:true});
  }
  const value=safeEnvelope(result.data,expected);
  if(!value)throw issue('unavailable',context,{uncertain:true});
  guard(context);
  return value;
 };
 try{return await Promise.race([operation(),context.timeout]);}
 catch(error){if(error instanceof TeamInvitesError)throw error;throw issue('unavailable',context,{uncertain:true});}
 finally{context.dead=true;clearTimeout(timer);}
}

export function createTeamInvitesData(client){
 if(typeof client?.auth?.getUser!=='function'||typeof client?.functions?.invoke!=='function')throw new TypeError('Falta el cliente autenticado.');
 async function call(action,requestId,email,ownerId,isCurrent){
  const expected={action,requestId:requestId===null?null:asId(requestId),email:action==='invite'?normalEmail(email):null,ownerId:asId(ownerId)};
  const context={expected,attempted:false};
  if(!expected.ownerId||typeof isCurrent!=='function'||requestId!==null&&!expected.requestId||
     action==='invite'&&(!expected.requestId||!expected.email))throw issue('invalid_request',context);
  return runOperation(client,expected,isCurrent);
 }
 return Object.freeze({
  status:(requestId,ownerId,isCurrent)=>call('status',requestId,null,ownerId,isCurrent),
  invite:(requestId,email,ownerId,isCurrent)=>call('invite',requestId,email,ownerId,isCurrent)
 });
}
