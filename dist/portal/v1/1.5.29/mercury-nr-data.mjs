// Ordinary authenticated Northreach Mercury transport. No provider key or bank-write endpoint.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGAL='NORTHREACH HOMES LLC',NICKNAME='Ingresos UNARA',LIMIT=45000;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),id=v=>typeof v==='string'&&UUID.test(v);
const clean=v=>typeof v==='string'&&v.trim().length>0&&v.length<=240&&!/[\x00-\x1f\x7f]/.test(v);
const same=(a,b)=>String(a).trim().replace(/\s+/g,' ').toUpperCase()===String(b).trim().replace(/\s+/g,' ').toUpperCase();
const rev=v=>Number.isSafeInteger(v)&&v>=0&&v<=2147483647;
function problem(code,{attempted=false,confirmedRejection=false}={}){const e=new Error(({invalid:'Revisa la selección de cuenta.',denied:'No se pudo confirmar el acceso de Admin.',stale:'La vista o la sesión cambió. Actualiza antes de continuar.',timeout:'La consulta tardó demasiado. Actualiza antes de continuar.',conflict:'La configuración cambió. Actualiza antes de guardar otra vez.'})[code]||'No se pudo confirmar la consulta de Mercury.');e.name='MercuryNorthreachError';e.code='mercury_nr_'+code;e.notAttempted=!attempted;e.confirmedRejection=confirmedRejection;e.unconfirmed=attempted&&!confirmedRejection;return e;}
function exact(v,keys){if(!object(v)||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))throw problem('read');}
function pair(v){if(!(v.organization_id===null||id(v.organization_id))||!(v.account_id===null||id(v.account_id))||(v.organization_id===null)!==(v.account_id===null))throw problem('read');}
function entity(v){if(v!==LEGAL)throw problem('read');}
function configuration(v){
 exact(v,['firm_key','expected_legal_entity','organization_id','account_id','revision','desired_nickname','can_configure','binding_verified']);
 entity(v.expected_legal_entity);pair(v);
 if(v.firm_key!=='northreach'||!rev(v.revision)||v.desired_nickname!==NICKNAME||v.can_configure!==true||v.binding_verified!==false||v.expected_legal_entity===null&&v.account_id!==null)throw problem('read');
 return Object.freeze({can_manage:true,configuration:Object.freeze({firm_key:'northreach',legal_entity:v.expected_legal_entity,desired_nickname:NICKNAME,organization_id:v.organization_id?.toLowerCase()??null,account_id:v.account_id?.toLowerCase()??null,revision:v.revision,owner_attested:v.account_id!==null,binding_verified:false})});
}
const STATUS_KEYS=['ready','connected','message','expected_legal_entity','organization_id','account_id','revision','organization_verified','account_verified','desired_nickname','organization'];
function status(v,withAccounts=false){
 exact(v,withAccounts?[...STATUS_KEYS,'accounts']:STATUS_KEYS);entity(v.expected_legal_entity);pair(v);
 if(typeof v.ready!=='boolean'||typeof v.connected!=='boolean'||typeof v.organization_verified!=='boolean'||typeof v.account_verified!=='boolean'||!rev(v.revision)||v.desired_nickname!==NICKNAME||typeof v.message!=='string'||v.message.length>500||/[\x00-\x1f\x7f]/.test(v.message))throw problem('read');
 let organization=null;
 if(v.organization!==null){exact(v.organization,['id','legal_name']);if(!id(v.organization.id)||!clean(v.organization.legal_name))throw problem('read');organization=Object.freeze({id:v.organization.id.toLowerCase(),legal_name:v.organization.legal_name});}
 if(v.ready!==v.organization_verified||v.account_verified!==v.connected||!v.organization_verified&&organization!==null||v.organization_verified&&(!v.ready||v.expected_legal_entity===null||!organization||!same(organization.legal_name,v.expected_legal_entity))||v.account_verified&&(!v.organization_verified||v.account_id===null||v.organization_id?.toLowerCase()!==organization?.id)||v.connected!==Boolean(v.ready&&v.organization_verified&&v.account_verified&&v.account_id!==null))throw problem('read');
 const result={ready:v.ready,connected:v.connected,revision:v.revision,legal_entity:v.expected_legal_entity,desired_account_name:NICKNAME,organization,organization_verified:v.organization_verified,account_verified:v.account_verified,organization_id:v.organization_id?.toLowerCase()??null,account_id:v.account_id?.toLowerCase()??null,state:v.connected?'read_only':'unconfigured',verified_at:null,account:v.connected?Object.freeze({verified:true,name:null,last4:null}):null};
 if(withAccounts){
  if(!Array.isArray(v.accounts)||v.accounts.length>1000)throw problem('read');
  const accounts=v.accounts.map(a=>{
   exact(a,['id','organization_id','nickname','kind','status','last_four']);
   if(!id(a.id)||!id(a.organization_id)||!clean(a.nickname)||a.kind!=='checking'||a.status!=='active'||!(a.last_four===null||typeof a.last_four==='string'&&/^\d{4}$/.test(a.last_four))||!v.organization_verified||a.organization_id.toLowerCase()!==organization?.id)throw problem('read');
   return Object.freeze({id:a.id.toLowerCase(),organizationId:a.organization_id.toLowerCase(),name:a.nickname,kind:'checking',status:'active',last4:a.last_four,currency:'USD'});
  });
  if(new Set(accounts.map(a=>a.id)).size!==accounts.length)throw problem('read');result.accounts=Object.freeze(accounts);result.next_cursor=null;
  const selected=accounts.find(a=>a.id===result.account_id&&a.organizationId===result.organization_id);if(v.connected&&selected)result.account=Object.freeze({verified:true,name:selected.name,last4:selected.last4});
 }
 return Object.freeze(result);
}
export function createMercuryNorthreachData({client,ownerId,isCurrent}={}){
 if(!id(ownerId)||typeof isCurrent!=='function'||typeof client?.auth?.getUser!=='function'||typeof client?.rpc!=='function'||typeof client?.functions?.invoke!=='function'||typeof AbortController!=='function')throw problem('invalid');
 const owner=ownerId.toLowerCase();
 async function execute(action,input=null){
  let attempted=false,closed=false,timer;const abort=new AbortController(),deadline=Date.now()+LIMIT;
  const guard=()=>{let active=false;try{active=isCurrent()===true;}catch{}if(!active)throw problem('stale',{attempted});if(closed||Date.now()>=deadline)throw problem('timeout',{attempted});};
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(problem('timeout',{attempted}));},LIMIT);});
  async function actor(){guard();const r=await Promise.race([client.auth.getUser(),timeout]);guard();if(r?.error||!id(r?.data?.user?.id)||r.data.user.id.toLowerCase()!==owner||r.data.user.is_anonymous===true)throw problem('denied',{attempted});}
  const work=async()=>{
   await actor();guard();let result;
   if(action==='configuration'){
    const query=client.rpc('unara_v1_mercury_nr_context',{});result=await Promise.race([typeof query?.abortSignal==='function'?query.abortSignal(abort.signal):query,timeout]);
   }else if(action==='account_set'){
    if(!id(input?.accountId)||!id(input?.organizationId)||!rev(input.expectedRevision)||input.expectedRevision>=2147483647)throw problem('invalid');
    attempted=true;
    const query=client.rpc('unara_v1_mercury_nr_account_set',{p_organization_id:input.organizationId.toLowerCase(),p_account_id:input.accountId.toLowerCase(),p_expected_revision:input.expectedRevision});
    result=await Promise.race([typeof query?.abortSignal==='function'?query.abortSignal(abort.signal):query,timeout]);
   }else result=await Promise.race([client.functions.invoke('unara-mercury-nr',{body:{action},signal:abort.signal,timeout:Math.max(1,deadline-Date.now())}),timeout]);
   guard();
   if(result?.error){
    if(action==='account_set'&&['42501','22023','40001'].includes(result.error.code))throw problem(result.error.code==='40001'?'conflict':'denied',{attempted,confirmedRejection:true});
    throw problem('read',{attempted});
   }
   await actor();guard();const decoded=['configuration','account_set'].includes(action)?configuration(result?.data):status(result?.data,action==='accounts');
   if(action==='account_set'&&(decoded.configuration.account_id!==input.accountId.toLowerCase()||decoded.configuration.organization_id!==input.organizationId.toLowerCase()||decoded.configuration.revision!==input.expectedRevision+1))throw problem('read',{attempted});
   return decoded;
  };
  try{return await Promise.race([work(),timeout]);}catch(e){if(e?.name==='MercuryNorthreachError'){if(attempted&&!e.confirmedRejection){e.unconfirmed=true;e.notAttempted=false;}throw e;}throw problem('read',{attempted});}
  finally{closed=true;clearTimeout(timer);abort.abort();}
 }
 return Object.freeze({configuration:()=>execute('configuration'),status:()=>execute('status'),accounts:()=>execute('accounts'),setRevenueAccount:input=>execute('account_set',input)});
}
