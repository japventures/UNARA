// Public ordinary-session adapter. No provider credential, password or factor ID.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=v=>typeof v==='string'&&UUID.test(v);
const rev=v=>Number.isSafeInteger(v)&&v>=0&&v<2147483647;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const OPS=new Set(['reset_password','reset_mfa']),STATES=new Set(['prepared','dispatching','provider_accepted','needs_review','rejected']);
function error(kind,attempted=false){const e=new Error(({invalid:'Revisa la acción de seguridad.',denied:'No se pudo confirmar la autorización de Super Admin.',stale:'La vista o sesión cambió.',timeout:'La consulta tardó demasiado. Consulta el estado antes de continuar.',not_configured:'La acción aún no está habilitada.'})[kind]||'No se pudo confirmar el resultado. Consulta su estado antes de continuar.');e.name='TeamSecurityError';e.code='team_security_'+kind;e.denied=kind==='denied';e.notAttempted=!attempted;e.unconfirmed=attempted;return e;}
function exact(v,keys){if(!object(v)||Object.keys(v).some(k=>!keys.includes(k)))throw error('read');}
function request(v,expected){
 exact(v,['request_id','user_id','operation','state','revision','created_at','updated_at','expires_at','error_code']);
 if(!id(v.request_id)||expected&&v.request_id!==expected||!id(v.user_id)||!OPS.has(v.operation)||!STATES.has(v.state)||!rev(v.revision)||v.revision<1||!stamp(v.created_at)||!stamp(v.updated_at)||!stamp(v.expires_at)||!(v.error_code===null||typeof v.error_code==='string'&&/^[a-z_]{1,64}$/.test(v.error_code)))throw error('read');
 return Object.freeze({...v});
}
function target(v,expected){
 exact(v,['user_id','email','revision','held','eligibility']);
 if(!id(v.user_id)||expected&&v.user_id!==expected||typeof v.email!=='string'||v.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)||!rev(v.revision)||typeof v.held!=='boolean')throw error('read');
 exact(v.eligibility,['reset_password','reset_mfa']);const eligibility={};
 for(const op of OPS){const x=v.eligibility[op];exact(x,['allowed','reason']);if(typeof x.allowed!=='boolean'||!(x.reason===null||typeof x.reason==='string'&&/^[a-z_]{1,80}$/.test(x.reason)))throw error('read');eligibility[op]=Object.freeze({...x});}
 return Object.freeze({...v,eligibility:Object.freeze(eligibility)});
}
function decode(v,input){
 exact(v,['schema_version','ready','target','request','message','setup_url','missing']);
 if(v.schema_version!==2)throw error('read');exact(v.ready,['password_reset','mfa_reset']);
 if(typeof v.ready.password_reset!=='boolean'||typeof v.ready.mfa_reset!=='boolean')throw error('read');
 const out={schema_version:2,ready:Object.freeze({...v.ready})};
 if(v.target)out.target=target(v.target,input.user_id);
 if(v.request)out.request=request(v.request,input.request_id);
 if(v.missing===true&&input.action==='status'&&v.request===null)out.missing=true;
 if(input.action==='target'&&!out.target||input.action!=='target'&&!out.request&&!out.missing)throw error('read');
 if(v.message!==undefined){if(typeof v.message!=='string'||v.message.length>800||/[\x00-\x1f\x7f]/.test(v.message))throw error('read');out.message=v.message;}
 if(v.setup_url!==undefined){if(v.setup_url!=='https://unara.mx/portal/mfa-setup.html')throw error('read');out.setup_url=v.setup_url;}
 return Object.freeze(out);
}
export function createTeamSecurityData({client,ownerId,epoch,isCurrent,waitForAuthorization}={}){
 if(!id(ownerId)||typeof isCurrent!=='function'||typeof client?.auth?.getUser!=='function'||typeof client?.functions?.invoke!=='function')throw error('invalid');
 async function execute(input){
  let attempted=false,closed=false,timer;const abort=new AbortController(),deadline=Date.now()+45000;
  const guard=()=>{if(isCurrent()!==true)throw error('stale',attempted);if(closed||Date.now()>=deadline)throw error('timeout',attempted);};
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(error('timeout',attempted));},45000);});
  async function authorize(){guard();if(typeof waitForAuthorization==='function'){const allowed=await Promise.race([waitForAuthorization(ownerId,epoch,isCurrent),timeout]);guard();if(allowed!==true)throw error('denied',attempted);}}
  async function actor(){guard();const r=await Promise.race([client.auth.getUser(),timeout]);guard();if(r?.error||r.data?.user?.id!==ownerId||r.data.user.is_anonymous===true)throw error('denied',attempted);}
  const work=async()=>{
   await actor();await authorize();guard();attempted=['prepare','dispatch'].includes(input.action);
   const r=await Promise.race([client.functions.invoke('unara-team-security',{body:input,signal:abort.signal,timeout:Math.max(1,deadline-Date.now())}),timeout]);guard();
   if(r?.error){
    const status=r.error?.context?.status;
    if([401,403].includes(status))throw error('denied',attempted);
    throw error('read',attempted);
   }
   const value=decode(r?.data,input);await actor();await authorize();guard();return value;
  };
  try{return await Promise.race([work(),timeout]);}catch(e){if(e?.name==='TeamSecurityError')throw e;throw error('read',attempted);}
  finally{closed=true;clearTimeout(timer);abort.abort();}
 }
 return Object.freeze({
  target:userId=>{if(!id(userId))throw error('invalid');return execute({action:'target',user_id:userId});},
  prepare:({requestId,userId,operation,expectedRevision})=>{if(!id(requestId)||!id(userId)||!OPS.has(operation)||!rev(expectedRevision))throw error('invalid');return execute({action:'prepare',request_id:requestId,user_id:userId,operation,expected_revision:expectedRevision});},
  dispatch:({requestId,expectedRevision})=>{if(!id(requestId)||!rev(expectedRevision)||expectedRevision<1)throw error('invalid');return execute({action:'dispatch',request_id:requestId,expected_revision:expectedRevision});},
  status:requestId=>{if(!id(requestId))throw error('invalid');return execute({action:'status',request_id:requestId});}
 });
}
