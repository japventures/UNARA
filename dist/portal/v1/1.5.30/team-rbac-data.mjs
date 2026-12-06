// Ordinary authenticated transport for Team company membership plans and receipts.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TEAM_FIRMS=Object.freeze(['vision_accounts','legalkey','northreach','amplify','smartketing','umber','casa_norte']);
const FIRMS=new Set(TEAM_FIRMS),ROLES=new Set(['viewer','operator']),TIMEOUT=45000;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),id=v=>typeof v==='string'&&UUID.test(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const validRev=v=>Number.isSafeInteger(v)&&v>=0&&v<=2147483647;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const email=v=>typeof v==='string'&&v===v.trim().toLowerCase()&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&!/[\x00-\x1f\x7f]/.test(v);
function issue(code,{attempted=false,confirmed=false}={}){const e=new Error(({invalid:'Review the user and company assignment.',denied:'Your Admin access could not be confirmed.',stale:'The session or view changed. Refresh before continuing.',conflict:'This user changed. Refresh and review the current assignments.',timeout:'The request timed out. Refresh to confirm its outcome.'})[code]||'The Team request could not be confirmed. Refresh before continuing.');e.name='TeamRbacError';e.code='team_rbac_'+code;e.denied=code==='denied';e.notAttempted=!attempted;e.confirmedRejection=confirmed;e.unconfirmed=attempted&&!confirmed;return e;}
export function normalizeTeamAssignments(raw){
 if(!Array.isArray(raw)||raw.length>7)throw issue('invalid');const seen=new Set();
 const rows=raw.map(v=>{if(!exact(v,['firm_key','role_key'])||!FIRMS.has(v.firm_key)||!(v.role_key===null||ROLES.has(v.role_key))||seen.has(v.firm_key))throw issue('invalid');seen.add(v.firm_key);return Object.freeze({firm_key:v.firm_key,role_key:v.role_key});});
 return Object.freeze(rows.sort((a,b)=>a.firm_key.localeCompare(b.firm_key)));
}
export const sameTeamAssignments=(a,b)=>JSON.stringify(normalizeTeamAssignments(a))===JSON.stringify(normalizeTeamAssignments(b));
function receipt(raw,requestId){
 if(!exact(raw,['request_id','user_id','revision','assignments'])||!id(raw.request_id)||raw.request_id.toLowerCase()!==requestId||!id(raw.user_id)||!validRev(raw.revision)||raw.revision<1)throw issue('read');
 return Object.freeze({request_id:requestId,user_id:raw.user_id.toLowerCase(),revision:raw.revision,assignments:normalizeTeamAssignments(raw.assignments)});
}
function snapshot(raw,owner){
 if(!exact(raw,['owner_id','users','teams','roles'])||!id(raw.owner_id)||raw.owner_id.toLowerCase()!==owner||!Array.isArray(raw.users)||raw.users.length>10000||!Array.isArray(raw.teams)||raw.teams.length!==7||!Array.isArray(raw.roles)||raw.roles.length!==2)throw issue('read');
 const firms=new Set(),roles=new Set(),emails=new Set(),ids=new Set();
 const teams=raw.teams.map(v=>{if(!exact(v,['firm_key','label'])||!FIRMS.has(v.firm_key)||!text(v.label,120)||firms.has(v.firm_key))throw issue('read');firms.add(v.firm_key);return Object.freeze({...v});});
 const roleRows=raw.roles.map(v=>{if(!exact(v,['role_key','label','can_view','can_edit_tasks'])||!ROLES.has(v.role_key)||!text(v.label,100)||typeof v.can_view!=='boolean'||typeof v.can_edit_tasks!=='boolean'||roles.has(v.role_key)||v.role_key==='viewer'&&v.can_edit_tasks)throw issue('read');roles.add(v.role_key);return Object.freeze({...v});});
 const users=raw.users.map(v=>{
  if(!exact(v,['user_id','email','revision','setup_complete','effective_access','assignments'])||!(v.user_id===null||id(v.user_id))||!email(v.email)||!validRev(v.revision)||typeof v.setup_complete!=='boolean'||typeof v.effective_access!=='boolean'||emails.has(v.email)||v.user_id!==null&&ids.has(v.user_id.toLowerCase()))throw issue('read');
  const assignments=normalizeTeamAssignments(v.assignments),uid=v.user_id?.toLowerCase()??null;
  if(uid===null&&(v.setup_complete||v.effective_access||assignments.length))throw issue('read');
  emails.add(v.email);if(uid)ids.add(uid);
  return Object.freeze({user_id:uid,email:v.email,revision:v.revision,setup_complete:v.setup_complete,effective_access:v.effective_access,assignments});
 });
 return Object.freeze({owner_id:owner,users:Object.freeze(users),teams:Object.freeze(teams),roles:Object.freeze(roleRows)});
}
export function createTeamRbacData(client){
 if(typeof client?.auth?.getUser!=='function'||typeof client?.rpc!=='function'||typeof AbortController!=='function')throw new TypeError('The authenticated Team client is unavailable.');
 async function call(action,input,ownerId,isCurrent){
  if(!id(ownerId)||typeof isCurrent!=='function')throw issue('invalid');const owner=ownerId.toLowerCase();
  const requestId=action==='load'?null:input?.requestId?.toLowerCase();if(action!=='load'&&!id(requestId))throw issue('invalid');
  const target=action==='set'?input?.userId?.toLowerCase():null,assignments=action==='set'?normalizeTeamAssignments(input?.assignments):null;
  if(action==='set'&&(!id(target)||!validRev(input.expectedRevision)||input.expectedRevision>=2147483647))throw issue('invalid');
  let attempted=false,closed=false,timer;const abort=new AbortController(),deadline=Date.now()+TIMEOUT;
  const guard=()=>{let current=false;try{current=isCurrent()===true;}catch{}if(!current)throw issue('stale',{attempted});if(closed||Date.now()>=deadline)throw issue('timeout',{attempted});};
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(issue('timeout',{attempted}));},TIMEOUT);});
  async function ownUser(){guard();const r=await Promise.race([client.auth.getUser(),timeout]);guard();if(r?.error||!id(r?.data?.user?.id)||r.data.user.id.toLowerCase()!==owner||r.data.user.is_anonymous===true)throw issue('denied',{attempted});}
  const work=async()=>{
   await ownUser();guard();let query;
   if(action==='load')query=client.rpc('unara_v1_team_rbac_load',{});
   else if(action==='status')query=client.rpc('unara_v1_team_rbac_request_status',{p_request_id:requestId});
   else{attempted=true;query=client.rpc('unara_v1_team_assignments_set',{p_user_id:target,p_assignments:assignments,p_expected_revision:input.expectedRevision,p_request_id:requestId});}
   const result=await Promise.race([typeof query?.abortSignal==='function'?query.abortSignal(abort.signal):query,timeout]);guard();
   if(result?.error){
    const denied=result.error.code==='42501',confirmed=action==='set'&&['42501','22023','40001'].includes(result.error.code);
    throw issue(denied?'denied':result.error.code==='40001'?'conflict':'read',{attempted,confirmed});
   }
   await ownUser();guard();
   if(action==='load')return snapshot(result?.data,owner);
   if(action==='status'){const raw=result?.data;if(!exact(raw,['request_id','receipt'])||!id(raw.request_id)||raw.request_id.toLowerCase()!==requestId)throw issue('read');return Object.freeze({request_id:requestId,receipt:raw.receipt===null?null:receipt(raw.receipt,requestId)});}
   const saved=receipt(result?.data,requestId);if(saved.user_id!==target||saved.revision!==input.expectedRevision+1||!sameTeamAssignments(saved.assignments,assignments))throw issue('read',{attempted});return saved;
  };
  try{return await Promise.race([work(),timeout]);}catch(e){if(e?.name==='TeamRbacError'){if(attempted&&!e.confirmedRejection){e.notAttempted=false;e.unconfirmed=true;}throw e;}throw issue('read',{attempted});}
  finally{closed=true;clearTimeout(timer);abort.abort();}
 }
 return Object.freeze({load:(owner,current)=>call('load',null,owner,current),status:(requestId,owner,current)=>call('status',{requestId},owner,current),setAssignments:(input,owner,current)=>call('set',input,owner,current)});
}
