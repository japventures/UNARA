import {normalizeWebsite} from './website-value.mjs';
// Public browser adapter — ordinary session and fixed Settings RPCs only.
// Server authority remains decisive. No cached state, table access, retries,
// invitation dispatch, provider credentials or inferred membership.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIRMS=new Set(['vision_accounts','legalkey','northreach','amplify','smartketing','umber','casa_norte']);
const PREFIXES=Object.freeze({vision_accounts:'VA',legalkey:'LK',northreach:'NR',amplify:'AM',smartketing:'SM',umber:'UM',casa_norte:'CN'});
const COMPANY=Object.freeze({legal_name:240,display_name:120,email:254,phone:40,website:500,address:1000});
const DOCUMENTS=Object.freeze(['document_prefix','naming_pattern','default_visibility','title_tips']);
const NOTIFICATIONS=Object.freeze(['task_assigned','task_due','service_milestone','document_uploaded','signature_completed','in_app','email']);
const RECORD=Object.freeze(['scope','firm_key','revision','values','updated_at']);
const TEAM=Object.freeze(['user_id','email','display_name','role','active','revision','account_status','can_change','updated_at']);
const NAMES=new Set(['client_partner_document','client_partner_document_date']);
const ROLES=new Set(['admin','overview']);
const ACCOUNT=new Set(['confirmed','pending','blocked','client']);
const MAX_REVISION=2_147_483_647;
const TIMEOUT=45_000;
const CONTROL=/[\x00-\x1f\x7f]/;
const MULTILINE_CONTROL=/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const SURROGATE=/[\uD800-\uDFFF]/u;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIMESTAMP=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/i;
const MESSAGES=Object.freeze({
 invalid:'Revisa los datos antes de guardar.',
 stale:'La vista o la sesión cambió. Esta operación no se utilizará.',
 denied:'No se pudo confirmar el acceso a esta configuración. Actualiza la sesión.',
 conflict:'La configuración cambió. Actualiza y revisa antes de guardar otra vez.',
 read:'No se pudo consultar la configuración. Vuelve a actualizar.',
 timeout:'La consulta tardó demasiado. Vuelve a actualizar.',
 unconfirmed:'No se pudo confirmar el guardado. Actualiza y revisa antes de volver a guardar.'
});
function failure(kind,{confirmedRejection=false,unconfirmed=false}={}){
 const error=new Error(MESSAGES[kind]||MESSAGES.read);
 error.name='SettingsDataError';error.code='settings_'+kind;
 error.denied=kind==='denied';error.stale=kind==='stale';error.conflict=kind==='conflict';
 error.confirmedRejection=confirmedRejection;error.unconfirmed=unconfirmed||kind==='unconfirmed';
 error.retryable=!error.unconfirmed&&['read','timeout'].includes(kind);
 return error;
}
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const isId=value=>typeof value==='string'&&UUID.test(value);
const tick=()=>globalThis.performance?.now?.()??Date.now();
const length=value=>[...value].length;
function guard(isCurrent){
 let current=false;
 if(typeof isCurrent==='function')try{current=isCurrent()===true;}catch{}
 if(!current)throw failure('stale');
}
function exact(value,keys,kind='read'){
 if(!object(value)||Object.keys(value).length!==keys.length||keys.some(key=>!Object.hasOwn(value,key)))throw failure(kind);
}
function id(value,kind='invalid'){
 if(!isId(value))throw failure(kind);
 return value.toLowerCase();
}
function revision(value,kind='invalid',forWrite=false){
 if(!Number.isSafeInteger(value)||value<0||value>MAX_REVISION||forWrite&&value===MAX_REVISION)throw failure(kind);
 return value;
}
function text(value,max,{multiline=false,required=false,kind='invalid'}={}){
 if(value===null&&!required)return null;
 if(typeof value!=='string'||(multiline?MULTILINE_CONTROL:CONTROL).test(value)||SURROGATE.test(value))throw failure(kind);
 const normalized=value.trim();
 if(!normalized){if(!required)return null;throw failure(kind);}
 if(length(normalized)>max)throw failure(kind);
 return normalized;
}
function normalizeEmail(value,{required=false,kind='invalid',max=254}={}){
 const email=text(value,max,{required,kind});
 if(email===null)return null;
 const normalized=email.toLowerCase();
 if(!EMAIL.test(normalized)||length(normalized)>max)throw failure(kind);
 return normalized;
}
function scopeFor(scope,firmKey,kind='invalid',allowTeams=true){
 if(scope==='company'||scope==='documents'){
  if(!FIRMS.has(firmKey))throw failure(kind);
  return {scope,firm_key:firmKey};
 }
 if((scope==='notifications'||allowTeams&&scope==='teams')&&firmKey===null)return {scope,firm_key:null};
 throw failure(kind);
}
const same=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(key=>Object.hasOwn(b,key)&&a[key]===b[key]);
function websiteValue(value,kind){
 try{return normalizeWebsite(value,{maxLength:500,preserveInput:kind==='read'});}catch{throw failure(kind);}
}
function normalizeValues(scope,values,firmKey,kind='invalid'){
 scopeFor(scope,firmKey,kind,false);
 if(scope==='company'){
  const names=Object.keys(COMPANY);exact(values,names,kind);
  const normalized=Object.fromEntries(names.map(name=>[name,name==='email'?normalizeEmail(values[name],{kind}):name==='website'?websiteValue(values[name],kind):text(values[name],COMPANY[name],{multiline:name==='address',kind})]));
  return normalized;
 }
 if(scope==='documents'){
  exact(values,DOCUMENTS,kind);
  const prefix=text(values.document_prefix,20,{required:true,kind}).toUpperCase();
  if(!/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(prefix)||!NAMES.has(values.naming_pattern)||values.default_visibility!=='private')throw failure(kind);
  return {document_prefix:prefix,naming_pattern:values.naming_pattern,default_visibility:'private',title_tips:text(values.title_tips,500,{multiline:true,kind})};
 }
 exact(values,NOTIFICATIONS,kind);
 if(NOTIFICATIONS.some(name=>typeof values[name]!=='boolean'))throw failure(kind);
 return Object.fromEntries(NOTIFICATIONS.map(name=>[name,values[name]]));
}
/** Client input normalization only; never persists or substitutes server defaults. */
export function normalizeSettingsValues(scope,values,firmKey=null){
 try{return normalizeValues(scope,values,firmKey);}catch(error){const safe=asFailure(error);safe.confirmedRejection=true;throw safe;}
}
function defaultValues(scope,firmKey){
 if(scope==='company')return Object.fromEntries(Object.keys(COMPANY).map(name=>[name,null]));
 if(scope==='documents')return {document_prefix:PREFIXES[firmKey],naming_pattern:'client_partner_document',default_visibility:'private',title_tips:null};
 return Object.fromEntries(NOTIFICATIONS.map(name=>[name,name==='in_app']));
}
function updatedAt(value,rev){
 if(rev===0){if(value!==null)throw failure('read');return null;}
 if(typeof value!=='string'||value.length>64||!TIMESTAMP.test(value)||!Number.isFinite(Date.parse(value)))throw failure('read');
 return value;
}
function decodeRecord(raw,scope,firmKey){
 exact(raw,RECORD);
 if(raw.scope!==scope||raw.firm_key!==firmKey)throw failure('read');
 const rev=revision(raw.revision,'read'),values=normalizeValues(scope,raw.values,firmKey,'read');
 if(!same(values,raw.values)||rev===0&&!same(values,defaultValues(scope,firmKey)))throw failure('read');
 return Object.freeze({scope,firm_key:firmKey,revision:rev,values:Object.freeze(values),updated_at:updatedAt(raw.updated_at,rev)});
}
function decodeTeam(raw,ownerId){
 exact(raw,TEAM);
 const userId=id(raw.user_id,'read'),rev=revision(raw.revision,'read');
 if(!ROLES.has(raw.role)||typeof raw.active!=='boolean'||!ACCOUNT.has(raw.account_status)||typeof raw.can_change!=='boolean')throw failure('read');
 if(raw.can_change&&(userId===ownerId||raw.account_status!=='confirmed'))throw failure('read');
 // Authentication metadata is a display projection, not authorization.
 // Preserve its exact valid text; unknown names/emails remain null.
 const email=raw.email===null?null:text(raw.email,254,{required:true,kind:'read'});
 if(email!==null&&(!EMAIL.test(email)||email!==raw.email))throw failure('read');
 const displayName=raw.display_name===null?null:text(raw.display_name,240,{required:true,kind:'read'});
 if(displayName!==raw.display_name)throw failure('read');
 return Object.freeze({user_id:userId,email,display_name:displayName,role:raw.role,active:raw.active,revision:rev,
  account_status:raw.account_status,can_change:raw.can_change,updated_at:updatedAt(raw.updated_at,rev)});
}
function decodeTeams(raw,ownerId){
 exact(raw,['scope','firm_key','rows']);
 if(raw.scope!=='teams'||raw.firm_key!==null||!Array.isArray(raw.rows))throw failure('read');
 const seen=new Set(),rows=raw.rows.map(value=>{
  const row=decodeTeam(value,ownerId);if(seen.has(row.user_id))throw failure('read');seen.add(row.user_id);return row;
 });
 return Object.freeze({scope:'teams',firm_key:null,rows:Object.freeze(rows)});
}
function decodeLookup(raw,ownerId,email){
 exact(raw,['user']);
 if(raw.user===null)return Object.freeze({user:null});
 const row=decodeTeam(raw.user,ownerId);
 if(row.email===null||row.email.toLowerCase()!==email)throw failure('read');
 return Object.freeze({user:row});
}
function serverError(error){
 if(error?.name==='SettingsDataError')return error;
 const code=String(error?.code||''),status=Number(error?.status);
 if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||status===401||status===403)return failure('denied',{confirmedRejection:true});
 if(['40001','40P01'].includes(code))return failure('conflict',{confirmedRejection:true});
 if(['22023','22003','22P02','23503','23505','23514','P0001'].includes(code))return failure('invalid',{confirmedRejection:true});
 if(['PGRST202','42883'].includes(code))return failure('read',{confirmedRejection:true});
 return failure('read');
}
function asFailure(error){return error?.name==='SettingsDataError'?error:serverError(error);}
function budget(isCurrent){
 const deadline=tick()+TIMEOUT,controller=typeof AbortController==='function'?new AbortController():null;
 let closed=false;
 const check=()=>{guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');};
 async function run(factory){
  check();let task;
  try{task=factory();if(controller&&typeof task?.abortSignal==='function')task=task.abortSignal(controller.signal);}
  catch(error){check();throw error;}
  const observed=Promise.resolve(task).then(value=>{check();return value;},error=>{check();throw error;});
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{let error;try{check();error=failure('timeout');}catch(cause){error=cause;}reject(error);controller?.abort();},Math.max(1,Math.ceil(deadline-tick())));});
  try{check();const value=await Promise.race([observed,timeout]);check();return value;}finally{clearTimeout(timer);}
 }
 return {check,run,close(){closed=true;controller?.abort();}};
}
/** Explicit methods only. Every request uses the ordinary current user and
 * existing server authority. A mutation with uncertain outcome is never retried. */
export function createSettingsData(client){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw new TypeError('Falta el cliente ordinario de configuración.');
 async function ownUser(expectedOwner,limit){
  limit.check();let result;
  try{result=await limit.run(()=>client.auth.getUser());limit.check();}
  catch(error){limit.check();throw serverError(error);}
  const user=result?.data?.user;
  if(result?.error)throw serverError(result.error);
  if(!isId(user?.id)||user.is_anonymous===true)throw failure('denied');
  if(id(user.id,'read')!==expectedOwner)throw failure('stale');
 }
 async function readRpc(name,args,limit){
  limit.check();let result;
  try{result=await limit.run(()=>client.rpc(name,args));limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(!object(result))throw failure('read');if(result.error)throw serverError(result.error);return result.data;
 }
 async function scopedRead(scope,firmKey,owner,limit){
  limit.check();const raw=await readRpc('unara_v1_settings_load',{p_scope:scope,p_firm_key:firmKey},limit);limit.check();
  return scope==='teams'?decodeTeams(raw,owner):decodeRecord(raw,scope,firmKey);
 }
 function mutateFailure(error,attempted,rejected){
  const safe=asFailure(error);
  if(!attempted||rejected){safe.confirmedRejection=true;safe.unconfirmed=false;safe.retryable=false;return safe;}
  if(!safe.denied&&!safe.stale&&safe.code!=='settings_timeout')return failure('unconfirmed',{unconfirmed:true});
  safe.confirmedRejection=false;safe.unconfirmed=true;safe.retryable=false;return safe;
 }
 async function writeRpc(name,args,limit,markAttempted,markRejected){
  limit.check();let result;
  // Mark before invocation. A transport failure is not evidence of rollback.
  markAttempted();
  try{result=await limit.run(()=>client.rpc(name,args));limit.check();}
  catch(error){limit.check();throw serverError(error);}
  if(!object(result))throw failure('read');
  if(result.error){const safe=serverError(result.error);if(safe.confirmedRejection)markRejected();throw safe;}
  return result.data;
 }
 function validAck(rev,expected){return rev===expected||rev===expected+1;}
 return Object.freeze({
  async load(scope,firmKey,ownerId,isCurrent){
   guard(isCurrent);const {firm_key}=scopeFor(scope,firmKey),owner=id(ownerId),limit=budget(isCurrent);
   try{
    await ownUser(owner,limit);limit.check();const data=await scopedRead(scope,firm_key,owner,limit);limit.check();await ownUser(owner,limit);limit.check();return data;
   }catch(error){throw asFailure(error);}finally{limit.close();}
  },
  async save(scope,firmKey,expectedRevision,values,ownerId,isCurrent){
   let limit,attempted=false,rejected=false;
   try{
    guard(isCurrent);const {firm_key}=scopeFor(scope,firmKey,'invalid',false),owner=id(ownerId),expected=revision(expectedRevision,'invalid',true);
    const normalized=normalizeValues(scope,values,firm_key);limit=budget(isCurrent);
    await ownUser(owner,limit);limit.check();
    const before=await scopedRead(scope,firm_key,owner,limit);limit.check();
    if(before.revision!==expected)throw failure('conflict');
    await ownUser(owner,limit);limit.check();
    const raw=await writeRpc('unara_v1_settings_save',{p_scope:scope,p_firm_key:firm_key,p_expected_revision:expected,p_values:normalized},limit,()=>{attempted=true;},()=>{rejected=true;});limit.check();
    const ack=decodeRecord(raw,scope,firm_key);
    const changed=!same(before.values,normalized);
    if(!validAck(ack.revision,expected)||changed&&ack.revision!==expected+1||!same(ack.values,normalized))throw failure('read');
    await ownUser(owner,limit);limit.check();
    const after=await scopedRead(scope,firm_key,owner,limit);limit.check();await ownUser(owner,limit);limit.check();
    if(after.revision!==ack.revision||after.updated_at!==ack.updated_at||!same(after.values,normalized))throw failure('read');
    return after;
   }catch(error){throw mutateFailure(error,attempted,rejected);}finally{limit?.close();}
  },
  async lookupTeam(email,ownerId,isCurrent){
   guard(isCurrent);const owner=id(ownerId),normalized=normalizeEmail(email,{required:true}),limit=budget(isCurrent);
   try{
    await ownUser(owner,limit);limit.check();
    const raw=await readRpc('unara_v1_team_lookup',{p_email:normalized},limit);limit.check();
    const result=decodeLookup(raw,owner,normalized);
    await ownUser(owner,limit);limit.check();return result;
   }catch(error){throw asFailure(error);}finally{limit.close();}
  },
  async setTeam(userId,role,active,expectedRevision,ownerId,isCurrent){
   let limit,attempted=false,rejected=false;
   try{
    guard(isCurrent);const owner=id(ownerId),target=id(userId),expected=revision(expectedRevision,'invalid',true);
    if(owner===target||!ROLES.has(role)||typeof active!=='boolean')throw failure('invalid');
    limit=budget(isCurrent);
    await ownUser(owner,limit);limit.check();
    // No user discovery by ID, no self changes. The server validates the
    // exact target, role, status and expected revision before any mutation.
    const raw=await writeRpc('unara_v1_team_set',{p_user_id:target,p_role:role,p_active:active,p_expected_revision:expected},limit,()=>{attempted=true;},()=>{rejected=true;});limit.check();
    const ack=decodeTeam(raw,owner);
    if(ack.user_id!==target||ack.role!==role||ack.active!==active||!validAck(ack.revision,expected))throw failure('read');
    await ownUser(owner,limit);limit.check();
    const after=await scopedRead('teams',null,owner,limit);limit.check();await ownUser(owner,limit);limit.check();
    const row=after.rows.find(candidate=>candidate.user_id===target);
    if(!row||row.role!==role||row.active!==active||row.revision!==ack.revision||row.updated_at!==ack.updated_at)throw failure('read');
    return row;
   }catch(error){throw mutateFailure(error,attempted,rejected);}finally{limit?.close();}
  }
 });
}
