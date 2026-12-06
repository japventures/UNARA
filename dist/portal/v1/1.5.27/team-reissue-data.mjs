// Ordinary authenticated Edge transport for explicit replacement invitations.
// No Auth admin client, keys, activation links, token bodies, automatic retries or role grants.
const FUNCTION='unara-team-invites',TIMEOUT=45000,ERROR_LIMIT=16384;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAMP=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:?\d{2})$/;
const CODE=/^[a-z0-9_]{1,80}$/;
const STATES=new Set(['prepared','sending','sent','needs_review']);
const REASONS=new Set(['not_managed','account_unavailable','expiry_unverified','pending_review','not_expired','not_configured']);
const CODES=new Set(['invalid_request','unauthorized','forbidden','expired_session','not_configured','conflict','account_exists','unavailable','delivery_unconfirmed']);
const MESSAGES={
 invalid_request:'Revisa el correo y la cuenta antes de continuar.',
 unauthorized:'Inicia sesión para continuar.',forbidden:'Se requiere una cuenta Admin con sesión verificada vigente.',
 expired_session:'La sesión de Admin venció. Inicia sesión de nuevo.',
 not_configured:'El envío de invitaciones no está habilitado.',
 conflict:'La cuenta o la solicitud cambió. Comprueba su estado antes de continuar.',
 account_exists:'La cuenta requiere revisión; no se ha habilitado un nuevo envío.',
 not_eligible:'Esta cuenta todavía no puede recibir un nuevo enlace.',
 unavailable:'No se pudo consultar el estado de la invitación.',
 delivery_unconfirmed:'No se pudo confirmar el envío. Consulta esta misma solicitud; no envíes otra.',
 timeout:'La consulta tardó demasiado. Consulta el estado de la misma solicitud.',
 stale:'La sesión o la vista cambió. No se utilizará el resultado anterior.'
};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const asId=v=>typeof v==='string'&&UUID.test(v)?v.toLowerCase():null;
const email=v=>typeof v==='string'&&v.trim().length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())&&!/[\x00-\x1f\x7f]/.test(v)?v.trim().toLowerCase():null;
const stamp=v=>typeof v==='string'&&v.length<=64&&STAMP.test(v)&&Number.isFinite(Date.parse(v));
const safeText=v=>typeof v==='string'&&v.length>0&&v.length<=500&&!/[\x00-\x1f\x7f]/.test(v);
const tick=()=>globalThis.performance?.now?.()??Date.now();
class TeamReissueError extends Error{}
function failure(code,context,{confirmedRejection=false,unconfirmed=false,request=null}={}){
 const uncertain=Boolean(unconfirmed||context?.attempted&&!confirmedRejection);
 const e=new TeamReissueError(MESSAGES[code]||(uncertain?MESSAGES.delivery_unconfirmed:MESSAGES.unavailable));e.name='TeamReissueError';
 Object.assign(e,{code,denied:['unauthorized','forbidden','expired_session'].includes(code),stale:code==='stale',unconfirmed:uncertain,uncertain,
  confirmedRejection,retryable:false,request,requestId:context?.expected?.requestId??null});return e;
}
function guard(context){
 let current=false;try{current=context.isCurrent()===true;}catch{}
 if(!current)throw failure('stale',context);
 if(context.closed||tick()>=context.deadline)throw failure('timeout',context);
}
function decodeRequest(raw,expected){
 if(!exact(raw,['request_id','actor_id','user_id','email','original_invited_at','state','revision','created_at','updated_at','invited_at','expires_at','error_code']))return null;
 const requestId=asId(raw.request_id),actor=asId(raw.actor_id),target=asId(raw.user_id),normalized=email(raw.email);
 if(requestId!==expected.requestId||actor!==expected.ownerId||!target||!normalized||raw.email!==normalized||
  expected.userId!==null&&target!==expected.userId||expected.email!==null&&normalized!==expected.email||
  !stamp(raw.original_invited_at)||expected.expectedInvitedAt!==null&&raw.original_invited_at!==expected.expectedInvitedAt||
  !STATES.has(raw.state)||!Number.isSafeInteger(raw.revision)||raw.revision<1||!stamp(raw.created_at)||!stamp(raw.updated_at)||Date.parse(raw.updated_at)<Date.parse(raw.created_at)||
  !(raw.invited_at===null||stamp(raw.invited_at))||!(raw.expires_at===null||stamp(raw.expires_at))||
  !(raw.error_code===null||typeof raw.error_code==='string'&&CODE.test(raw.error_code)))return null;
 if(raw.state==='sent'&&(!stamp(raw.invited_at)||!stamp(raw.expires_at)||Date.parse(raw.expires_at)<=Date.parse(raw.invited_at)))return null;
 return Object.freeze({request_id:requestId,actor_id:actor,user_id:target,email:normalized,original_invited_at:raw.original_invited_at,state:raw.state,revision:raw.revision,
  created_at:raw.created_at,updated_at:raw.updated_at,invited_at:raw.invited_at,expires_at:raw.expires_at,error_code:raw.error_code});
}
function decodeEligibility(raw,expected){
 if(!exact(raw,['schema_version','ready','eligible','user_id','email','invited_at','expires_at','reason','message'])||raw.schema_version!==1||
  typeof raw.ready!=='boolean'||typeof raw.eligible!=='boolean'||asId(raw.user_id)!==expected.userId||email(raw.email)!==expected.email||raw.email!==expected.email||
  !(raw.invited_at===null||stamp(raw.invited_at))||!(raw.expires_at===null||stamp(raw.expires_at))||
  !(raw.reason===null||REASONS.has(raw.reason))||!safeText(raw.message)||!raw.ready&&raw.eligible)return null;
 if(raw.eligible&&(!stamp(raw.invited_at)||!stamp(raw.expires_at)||Date.parse(raw.expires_at)<=Date.parse(raw.invited_at)))return null;
 return Object.freeze({schema_version:1,ready:raw.ready,eligible:raw.eligible,user_id:expected.userId,email:expected.email,invited_at:raw.invited_at,expires_at:raw.expires_at,reason:raw.reason,
  message:!raw.ready?MESSAGES.not_configured:raw.eligible?'El enlace venció y el servidor permite enviar uno nuevo.':'El servidor no permite enviar un nuevo enlace para esta cuenta.'});
}
function requestMessage(request){
 if(!request)return 'Todavía no hay un registro confirmado para esta solicitud. Consulta su estado sin reenviarla.';
 if(request.state==='sent')return 'El servicio de correo aceptó el nuevo enlace. No se concedieron permisos por este envío.';
 if(request.state==='prepared')return 'Solicitud preparada; conserva esta referencia y consulta su estado.';
 if(request.state==='sending')return 'El envío está en curso. Consulta el estado de esta misma solicitud.';
 return 'El resultado del envío requiere revisión. No envíes otra invitación.';
}
function decodeEnvelope(raw,expected){
 if(!exact(raw,['schema_version','ready','request','message','access_granted_by_invite'])||raw.schema_version!==1||typeof raw.ready!=='boolean'||!safeText(raw.message)||raw.access_granted_by_invite!==false)return null;
 const request=raw.request===null?null:decodeRequest(raw.request,expected);if(raw.request!==null&&!request||expected.action==='reissue'&&!request)return null;
 return Object.freeze({schema_version:1,ready:raw.ready,request,message:requestMessage(request),access_granted_by_invite:false});
}
async function readError(error,context){
 const response=error?.context;
 if(typeof Response==='undefined'||!(response instanceof Response)||error?.name!=='FunctionsHttpError'||response.bodyUsed||!response.body)return null;
 if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||'')){try{await response.body.cancel();}catch{}return null;}
 const declared=response.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>ERROR_LIMIT)){try{await response.body.cancel();}catch{}return null;}
 const reader=response.body.getReader(),chunks=[];let total=0,complete=false;
 try{
  for(;;){guard(context);const next=await Promise.race([reader.read(),context.timeout]);guard(context);if(next.done){complete=true;break;}if(!(next.value instanceof Uint8Array))return null;total+=next.value.byteLength;if(total>ERROR_LIMIT)return null;chunks.push(next.value);}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!(exact(raw,['error'])||exact(raw,['error','request']))||!exact(raw.error,['code','message','retryable','unconfirmed'])||
   !CODES.has(raw.error.code)||!safeText(raw.error.message)||typeof raw.error.retryable!=='boolean'||typeof raw.error.unconfirmed!=='boolean')return null;
  const request=raw.request===null||!Object.hasOwn(raw,'request')?null:decodeRequest(raw.request,context.expected);
  if(Object.hasOwn(raw,'request')&&raw.request!==null&&!request)return null;
  return {code:raw.error.code,unconfirmed:raw.error.unconfirmed,request,status:response.status};
 }catch(e){if(e instanceof TeamReissueError)throw e;return null;}
 finally{if(!complete)try{await reader.cancel();}catch{}try{reader.releaseLock();}catch{}}
}
export function createTeamReissueData(client){
 if(typeof client?.auth?.getUser!=='function'||typeof client?.functions?.invoke!=='function'||typeof AbortController!=='function')throw new TypeError('Falta el cliente autenticado de invitaciones.');
 async function execute(action,input,ownerId,isCurrent){
  const expected={action,ownerId:asId(ownerId),requestId:action==='reissue_eligibility'?null:asId(input?.request_id),userId:action==='reissue_status'?null:asId(input?.user_id),email:action==='reissue_status'?null:email(input?.email),
   expectedInvitedAt:action==='reissue'?input?.expected_invited_at:null};
  const context={expected,isCurrent,attempted:false,closed:false,deadline:tick()+TIMEOUT,timeout:null};
  if(!expected.ownerId||typeof isCurrent!=='function'||action!=='reissue_eligibility'&&!expected.requestId||action!=='reissue_status'&&(!expected.userId||!expected.email)||action==='reissue'&&!stamp(expected.expectedInvitedAt))throw failure('invalid_request',context,{confirmedRejection:true});
  const controller=new AbortController();let timer;
  context.timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{context.closed=true;controller.abort();reject(failure('timeout',context));},TIMEOUT);});
  async function ownUser(){
   guard(context);let result;try{result=await Promise.race([client.auth.getUser(),context.timeout]);}catch{guard(context);throw failure('unavailable',context);}
   guard(context);if(result?.error)throw failure([401,403].includes(Number(result.error.status))?'unauthorized':'unavailable',context);
   if(asId(result?.data?.user?.id)!==expected.ownerId||result?.data?.user?.is_anonymous===true)throw failure('stale',context);
  }
  const work=async()=>{
   await ownUser();guard(context);
   const body=action==='reissue_status'?{action,request_id:expected.requestId}:action==='reissue_eligibility'?{action,user_id:expected.userId,email:expected.email}:{action,request_id:expected.requestId,user_id:expected.userId,email:expected.email,expected_invited_at:expected.expectedInvitedAt};
   context.attempted=action==='reissue';let result;
   try{result=await client.functions.invoke(FUNCTION,{body,signal:controller.signal,timeout:Math.max(1,Math.floor(context.deadline-tick()))});}catch{guard(context);throw failure('unavailable',context);}
   guard(context);await ownUser();guard(context);
   if(!object(result))throw failure('unavailable',context);
   if(result.error){
    const parsed=await readError(result.error,context);guard(context);
    if(parsed){
     const definiteCodes=new Set(['invalid_request','unauthorized','forbidden','expired_session','not_configured','conflict','account_exists','not_eligible']);
     const confirmed=action==='reissue'&&!parsed.request&&!parsed.unconfirmed&&definiteCodes.has(parsed.code)&&[400,401,403,409,503].includes(parsed.status);
     throw failure(parsed.code,context,{confirmedRejection:confirmed,unconfirmed:parsed.unconfirmed,request:parsed.request});
    }
    throw failure('unavailable',context);
   }
   const decoded=action==='reissue_eligibility'?decodeEligibility(result.data,expected):decodeEnvelope(result.data,expected);
   if(!decoded)throw failure('unavailable',context);guard(context);return decoded;
  };
  try{return await Promise.race([work(),context.timeout]);}
  catch(e){if(e instanceof TeamReissueError)throw e;throw failure('unavailable',context);}
  finally{context.closed=true;clearTimeout(timer);controller.abort();}
 }
 return Object.freeze({
  eligibility:(input,ownerId,isCurrent)=>execute('reissue_eligibility',input,ownerId,isCurrent),
  reissue:(input,ownerId,isCurrent)=>execute('reissue',input,ownerId,isCurrent),
  status:(requestId,ownerId,isCurrent)=>execute('reissue_status',{request_id:requestId},ownerId,isCurrent)
 });
}
