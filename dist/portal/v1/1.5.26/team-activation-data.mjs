// Ordinary-session RPC adapter. No table/Auth admin writes, tokens, retry or email dispatch.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAMP=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES=new Set(['overview','admin']),STATES=new Set(['pending','invited','active','error','expired']);
const ACCOUNTS=new Set(['missing','pending','confirmed','blocked','client']);
const CONTROL=/[\x00-\x1f\x7f]/,MAX_REVISION=2147483647,TIMEOUT=45000;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>obj(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const tick=()=>globalThis.performance?.now?.()??Date.now();
const MESSAGES={invalid:'Revisa el correo, el permiso y la revisión antes de guardar.',read:'No se pudo consultar el estado de las altas.',denied:'Se requiere una cuenta Admin con sesión verificada vigente.',stale:'La sesión o la vista cambió. Actualiza antes de continuar.',conflict:'El permiso cambió. Actualiza y revisa la selección.',unconfirmed:'No se pudo confirmar el resultado. Actualiza las altas antes de volver a guardar.',timeout:'La consulta tardó demasiado. Actualiza el estado.'};
function failure(code,{confirmedRejection=false,unconfirmed=false}={}){
 const e=new Error(MESSAGES[code]||MESSAGES.read);e.name='TeamActivationDataError';e.code='team_activation_'+code;
 Object.assign(e,{denied:code==='denied',stale:code==='stale',conflict:code==='conflict',confirmedRejection,unconfirmed,retryable:false});return e;
}
function guard(check){let current=false;try{current=check()===true;}catch{}if(!current)throw failure('stale');}
function id(value,kind='read'){if(typeof value!=='string'||!UUID.test(value))throw failure(kind);return value.toLowerCase();}
function text(value,max,{nullable=false,kind='read'}={}){
 if(nullable&&value===null)return null;
 if(typeof value!=='string'||!value||value!==value.trim()||[...value].length>max||CONTROL.test(value))throw failure(kind);
 return value;
}
function email(value,kind='read'){
 if(typeof value!=='string')throw failure(kind);const normalized=value.trim().toLowerCase();
 if(!normalized||normalized.length>254||!EMAIL.test(normalized)||CONTROL.test(normalized))throw failure(kind);
 if(kind==='read'&&normalized!==value)throw failure(kind);return normalized;
}
function revision(value,kind='read'){if(!Number.isSafeInteger(value)||value<0||value>MAX_REVISION)throw failure(kind);return value;}
function stamp(value,nullable=false){
 if(nullable&&value===null)return null;
 if(typeof value!=='string'||value.length>64||!STAMP.test(value)||!Number.isFinite(Date.parse(value)))throw failure('read');return value;
}
function decodeRow(raw){
 if(!exact(raw,['email','user_id','display_name','state','reason','account_status','steps','access','intent','invitation','project_assignment_supported']))throw failure('read');
 if(!STATES.has(raw.state)||!ACCOUNTS.has(raw.account_status)||raw.project_assignment_supported!==false)throw failure('read');
 const steps=raw.steps,access=raw.access;
 if(!exact(steps,['email_confirmed','password_ready','mfa_ready','completion_recorded'])||Object.values(steps).some(v=>typeof v!=='boolean')||
 !exact(access,['role','active','revision'])||!(access.role===null||ROLES.has(access.role))||typeof access.active!=='boolean')throw failure('read');
 const userId=raw.user_id===null?null:id(raw.user_id),role=access.role,active=access.active,rev=revision(access.revision);
 if(active&&(!userId||!ROLES.has(role)))throw failure('read');
 let intent=null,invitation=null;
 if(raw.intent!==null){
  const v=raw.intent;
  if(!exact(v,['role','state','revision','base_access_revision','approved_at','applied_at'])||!ROLES.has(v.role)||!['approved','cancelled','applied'].includes(v.state)||revision(v.revision)<1)throw failure('read');
  intent=Object.freeze({role:v.role,state:v.state,revision:v.revision,base_access_revision:revision(v.base_access_revision),approved_at:stamp(v.approved_at),applied_at:stamp(v.applied_at,true)});
  if(intent.state==='applied'&&intent.applied_at===null)throw failure('read');
 }
 if(raw.invitation!==null){
  const v=raw.invitation;
  if(!exact(v,['state','invited_at','expires_at','expiry_verified','error_code'])||!['prepared','sending','sent','needs_review'].includes(v.state)||typeof v.expiry_verified!=='boolean')throw failure('read');
  invitation=Object.freeze({state:v.state,invited_at:stamp(v.invited_at,true),expires_at:stamp(v.expires_at,true),expiry_verified:v.expiry_verified,error_code:text(v.error_code,80,{nullable:true})});
  if(invitation.expiry_verified&&invitation.expires_at===null)throw failure('read');
 }
 if(raw.state==='active'&&(!active||!steps.email_confirmed||!steps.password_ready||!steps.mfa_ready||((intent!==null||invitation!==null)&&!steps.completion_recorded)))throw failure('read');
 if(raw.state==='expired'&&(steps.email_confirmed||!invitation?.expiry_verified||invitation.expires_at===null))throw failure('read');
 return Object.freeze({email:email(raw.email),user_id:userId,display_name:text(raw.display_name,240,{nullable:true}),state:raw.state,reason:text(raw.reason,160,{nullable:true}),account_status:raw.account_status,
  steps:Object.freeze({...steps}),access:Object.freeze({role,active,revision:rev}),intent,invitation,project_assignment_supported:false});
}
function decodeList(raw){
 if(!exact(raw,['schema_version','rows','roles','project_assignment_supported','server_now'])||raw.schema_version!==1||!Array.isArray(raw.rows)||raw.rows.length>10000||
 !Array.isArray(raw.roles)||raw.roles.length!==2||raw.roles[0]!=='overview'||raw.roles[1]!=='admin'||raw.project_assignment_supported!==false)throw failure('read');
 const seen=new Set(),rows=raw.rows.map(value=>{const row=decodeRow(value);if(seen.has(row.email))throw failure('read');seen.add(row.email);return row;});
 return Object.freeze({schema_version:1,rows:Object.freeze(rows),roles:Object.freeze(['overview','admin']),project_assignment_supported:false,server_now:stamp(raw.server_now)});
}
function decodeRequestStatus(raw){
 if(!exact(raw,['schema_version','found','email','action','current'])||raw.schema_version!==1||typeof raw.found!=='boolean')throw failure('read');
 if(!raw.found){
  if(raw.email!==null||raw.action!==null||raw.current!==null)throw failure('read');
  return Object.freeze({schema_version:1,found:false,email:null,action:null,current:null});
 }
 const target=email(raw.email),row=decodeRow(raw.current);
 if(!['intent_set','intent_apply'].includes(raw.action)||row.email!==target)throw failure('read');
 return Object.freeze({schema_version:1,found:true,email:target,action:raw.action,current:row});
}
function serverError(error){
 if(error?.name==='TeamActivationDataError')return error;
 const code=String(error?.code||''),status=Number(error?.status);
 if(['42501','PGRST301','PGRST302','PGRST303'].includes(code)||status===401||status===403)return failure('denied',{confirmedRejection:true});
 if(['40001','40P01'].includes(code))return failure('conflict',{confirmedRejection:true});
 if(['22023','22003','22P02','23503','23505','23514','P0001'].includes(code))return failure('invalid',{confirmedRejection:true});
 if(['PGRST202','42883'].includes(code))return failure('read',{confirmedRejection:true});
 return failure('read');
}
function mutateFailure(error,attempted,rejected){
 const e=serverError(error);if(!attempted||rejected){e.confirmedRejection=true;e.unconfirmed=false;return e;}
 // Unknown outcomes retain the caller's operation UUID and block repeat writes.
 if(!e.denied&&!e.stale)return failure('unconfirmed',{unconfirmed:true});
 e.confirmedRejection=false;e.unconfirmed=true;return e;
}
function budget(isCurrent){
 const deadline=tick()+TIMEOUT,controller=new AbortController();let closed=false;
 const check=()=>{guard(isCurrent);if(closed||tick()>=deadline)throw failure('timeout');};
 async function run(factory){
  check();let operation;
  try{operation=factory();if(typeof operation?.abortSignal==='function')operation=operation.abortSignal(controller.signal);}catch(e){check();throw e;}
  const observed=Promise.resolve(operation).then(v=>{check();return v;},e=>{check();throw e;});let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(failure('timeout'));},Math.max(1,Math.ceil(deadline-tick())));});
  try{const value=await Promise.race([observed,timeout]);check();return value;}finally{clearTimeout(timer);}
 }
 return {check,run,close(){closed=true;controller.abort();}};
}
export function createTeamActivationData(client){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function'||typeof AbortController!=='function')throw new TypeError('Falta el cliente autenticado de altas.');
 async function ownUser(owner,limit){
  const result=await limit.run(()=>client.auth.getUser());limit.check();
  if(result?.error)throw serverError(result.error);const user=result?.data?.user;
  if(!user?.id||user.is_anonymous===true)throw failure('denied');
  if(id(user.id)!==owner)throw failure('stale');return user;
 }
 async function rpc(name,args,limit,{write=false,attempted=()=>{},rejected=()=>{}}={}){
  limit.check();if(write)attempted();let result;
  try{result=await limit.run(()=>client.rpc(name,args));}catch(e){limit.check();throw serverError(e);}
  limit.check();if(!obj(result))throw failure('read');
  if(result.error){const e=serverError(result.error);if(write&&e.confirmedRejection)rejected();throw e;}return result.data;
 }
 async function list(ownerId,isCurrent){
  guard(isCurrent);const owner=id(ownerId,'invalid'),limit=budget(isCurrent);
  try{await ownUser(owner,limit);const data=decodeList(await rpc('unara_v1_team_activation_list',{},limit));await ownUser(owner,limit);return data;}
  catch(e){throw serverError(e);}finally{limit.close();}
 }
  async function requestStatus(requestId,ownerId,isCurrent){
  guard(isCurrent);const owner=id(ownerId,'invalid'),request=id(requestId,'invalid'),limit=budget(isCurrent);
  try{
   await ownUser(owner,limit);
   const result=decodeRequestStatus(await rpc('unara_v1_team_activation_request_status',{p_request_id:request},limit));
   await ownUser(owner,limit);return result;
  }catch(e){throw serverError(e);}finally{limit.close();}
 }
 async function mutate(input,ownerId,isCurrent,apply){
  let limit,attempted=false,rejected=false;
  try{
   guard(isCurrent);if(!obj(input))throw failure('invalid');const owner=id(ownerId,'invalid'),requestId=id(input.requestId,'invalid'),target=email(input.email,'invalid'),expected=revision(input.expectedRevision,'invalid');
   if(expected===MAX_REVISION||!apply&&(!ROLES.has(input.role)||typeof input.approved!=='boolean'))throw failure('invalid');
   limit=budget(isCurrent);const user=await ownUser(owner,limit);
   if(typeof user.email==='string'&&email(user.email,'invalid')===target)throw failure('invalid');
   const args={p_request_id:requestId,p_email:target,p_expected_revision:expected};
   if(!apply){args.p_role=input.role;args.p_approved=input.approved;}
   const raw=await rpc(apply?'unara_v1_team_activation_intent_apply':'unara_v1_team_activation_intent_set',args,limit,{write:true,attempted:()=>{attempted=true;},rejected:()=>{rejected=true;}});
   const ack=decodeRow(raw);
   if(ack.email!==target||!ack.intent||ack.intent.revision<expected||ack.intent.revision>expected+1||
    apply&&(ack.intent.state!=='applied'||ack.access.active!==true||ack.access.role!==ack.intent.role)||
    !apply&&(ack.intent.role!==input.role||ack.intent.state!==(input.approved?'approved':'cancelled')))throw failure('read');
   await ownUser(owner,limit);
   const after=decodeList(await rpc('unara_v1_team_activation_list',{},limit));await ownUser(owner,limit);
   const row=after.rows.find(v=>v.email===target);
   if(!row||!row.intent||row.intent.revision!==ack.intent.revision||row.intent.state!==ack.intent.state||row.intent.role!==ack.intent.role||
    apply&&(row.access.revision!==ack.access.revision||row.access.role!==ack.access.role||row.access.active!==true))throw failure('read');
   return row;
  }catch(e){throw mutateFailure(e,attempted,rejected);}finally{limit?.close();}
 }
 return Object.freeze({list,requestStatus,setIntent:(input,owner,isCurrent)=>mutate(input,owner,isCurrent,false),applyIntent:(input,owner,isCurrent)=>mutate(input,owner,isCurrent,true)});
}
