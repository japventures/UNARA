import {createTeamRbacData,normalizeTeamAssignments,sameTeamAssignments} from './team-rbac-data.mjs';
import {renderTeamWorkspace} from './team-workspace.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=v=>typeof v==='string'&&UUID.test(v);
const blank=()=>({owner:null,epoch:null,status:'idle',snapshot:null,message:'',pending:null,scheduled:false});
const freshView=()=>({tab:'users',query:'',selectedUserKey:null,selectedTeamKey:null,inviteOpen:false,inviteEmail:'',assignmentDrafts:{}});
export function createTeamWorkspaceController({client,storage,getContext,onChange,beginMutation,onDenied,onInvite,onRefresh}={}){
 if(typeof getContext!=='function'||typeof beginMutation!=='function')throw new TypeError('The Team context is unavailable.');
 const api=createTeamRbacData(client),views=new Map();let state=blank(),generation=0,read=0,disposed=false,selectedAfterLoad=null;
 const context=()=>{const c=getContext();return c?.allowed===true&&id(c.owner)?c:null;};
 const storageKey=owner=>'unara-team-rbac-operation-v1:'+owner;
 function pending(owner){
  try{const raw=storage?.getItem(storageKey(owner));if(!raw)return null;if(raw.length>4096)return {invalid:true};
   const p=JSON.parse(raw);if(p.version!==1||p.owner!==owner||!id(p.requestId)||!id(p.userId)||typeof p.firmKey!=='string'||!Number.isSafeInteger(p.expectedRevision)||p.expectedRevision<0||p.expectedRevision>=2147483647)throw Error();
   return {...p,assignments:normalizeTeamAssignments(p.assignments)};
  }catch{return {invalid:true};}
 }
 function persist(owner,p){if(!storage)throw Error('The change could not be prepared. Refresh before continuing.');const raw=JSON.stringify({version:1,...p});storage.setItem(storageKey(owner),raw);if(storage.getItem(storageKey(owner))!==raw)throw Error('The change could not be prepared. Refresh before continuing.');}
 function forget(owner){try{storage?.removeItem(storageKey(owner));return !storage?.getItem(storageKey(owner));}catch{return false;}}
 function view(c){if(!views.has(c.owner))views.set(c.owner,freshView());return views.get(c.owner);}
 function adopt(c){if(state.owner!==c.owner||state.epoch!==c.epoch){++generation;++read;state={...blank(),owner:c.owner,epoch:c.epoch,pending:pending(c.owner)};}}
 const current=(c,g,r=null)=>{const next=context();return !disposed&&generation===g&&(r===null||read===r)&&next?.owner===c.owner&&next.epoch===c.epoch;};
 function notify(){if(!disposed)try{onChange?.();}catch{}}
 function dropConfirmedDraft(c,p){const v=view(c),drafts=structuredClone(v.assignmentDrafts||{}),key=p.userId,rows=drafts[key]||{};delete rows[p.firmKey];if(Object.keys(rows).length)drafts[key]=rows;else delete drafts[key];views.set(c.owner,{...v,assignmentDrafts:drafts});}
 async function load(){
  const c=context();if(!c||c.busy)return;adopt(c);if(state.status==='loading')return;
  const g=generation,r=++read,isCurrent=()=>current(c,g,r),previousMessage=state.message;state={...state,status:'loading',snapshot:null,scheduled:false,message:''};notify();
  try{
   const snapshot=await api.load(c.owner,isCurrent);if(!isCurrent())return;
   const p=state.pending||pending(c.owner);let message=previousMessage;
   if(p){
    if(p.invalid)message='The previous change reference could not be read. Contact UNARA before saving another assignment.';
    else{
     const status=await api.status(p.requestId,c.owner,isCurrent);if(!isCurrent())return;
     const receipt=status.receipt,row=snapshot.users.find(u=>u.user_id===p.userId);
     if(receipt&&(receipt.user_id!==p.userId||receipt.revision!==p.expectedRevision+1||!sameTeamAssignments(receipt.assignments,p.assignments)))throw Error('The previous change reference does not match this assignment.');
     if(row&&row.revision>p.expectedRevision&&forget(c.owner)){state.pending=null;dropConfirmedDraft(c,p);message='The previous change is settled. Current company assignments are shown.';}
     else{state.pending=p;message='The previous assignment change is not confirmed. Refresh its status before saving another change.';}
    }
   }
   if(selectedAfterLoad){const u=snapshot.users.find(u=>u.user_id===selectedAfterLoad||u.email===selectedAfterLoad);if(u)views.set(c.owner,{...view(c),tab:'users',selectedUserKey:u.user_id||u.email,inviteOpen:false});selectedAfterLoad=null;}
   state={...state,status:'ready',snapshot,message};
  }catch(error){if(!isCurrent())return;if(error.denied){onDenied?.();return;}state={...state,status:'error',snapshot:null,message:error.message||'The Team list could not be confirmed.'};}
  finally{if(isCurrent())notify();}
 }
 async function saveAssignment(input){
  const c=context();if(!c||c.busy||c.blocked)return;adopt(c);
  const v=view(c),row=state.snapshot?.users.find(u=>(u.user_id||u.email)===input?.userKey),team=state.snapshot?.teams.find(t=>t.firm_key===input?.firmKey);
  if(state.status!=='ready'||state.pending||pending(c.owner)||!row?.user_id||row.user_id===c.owner||!team||v.selectedUserKey!==input.userKey||input.expectedRevision!==row.revision||typeof input.assigned!=='boolean'||!(input.roleKey===null||state.snapshot.roles.some(r=>r.role_key===input.roleKey)))return;
  const assignments=normalizeTeamAssignments([...row.assignments.filter(a=>a.firm_key!==team.firm_key),...(input.assigned?[{firm_key:team.firm_key,role_key:input.roleKey}]:[])]);
  if(sameTeamAssignments(assignments,row.assignments))return;
  const g=generation,isCurrent=()=>current(c,g),operation={owner:c.owner,requestId:globalThis.crypto.randomUUID(),userId:row.user_id,firmKey:team.firm_key,expectedRevision:row.revision,assignments};let release,attempted=false;
  try{
   persist(c.owner,operation);state={...state,pending:operation,message:'Saving company assignments…'};
   release=beginMutation(c);if(typeof release!=='function'){if(forget(c.owner))state.pending=null;state.message='The change could not be started. Refresh before continuing.';notify();return;}
   notify();attempted=true;await api.setAssignments(operation,c.owner,isCurrent);if(!isCurrent())return;
   state.message='The server received the assignment. Refreshing its current state…';
  }catch(error){
   if(!isCurrent())return;
   if((!attempted||error.confirmedRejection||error.notAttempted)&&forget(c.owner)){state.pending=null;state.message=error.message||'The assignment was not changed.';}
   else{state.pending=state.pending||operation;state.message='The assignment result is not confirmed. Refresh its status; the change will not be repeated automatically.';}
   if(error.denied)onDenied?.();
  }finally{
   try{release?.();}catch{}
   if(isCurrent()){state.status='idle';notify();queueMicrotask(()=>{if(isCurrent())void load();});}
  }
 }
 function setView(next){const c=context();if(!c||c.busy)return;adopt(c);views.set(c.owner,structuredClone(next));notify();}
 function presentationUsers(activationRows=[]){
  if(!state.snapshot)return [];
  const byId=new Map(),byEmail=new Map();
  for(const a of activationRows){if(a?.user_id)byId.set(a.user_id,a);if(a?.email)byEmail.set(a.email,a);}
  const rows=state.snapshot.users.map(u=>{const a=(u.user_id?byId.get(u.user_id):null)||byEmail.get(u.email)||null;const admin=Boolean(a?.user_id&&a.access?.role==='admin'&&a.access.active===true);return {...u,key:u.user_id||u.email,display_name:a?.display_name||null,activation:a,globalAdmin:admin,protected:admin||u.user_id===state.owner};});
  for(const a of activationRows){
   if(!id(a?.user_id)||a.access?.role!=='admin'||a.access.active!==true||rows.some(u=>u.user_id===a.user_id))continue;
   rows.push({key:a.user_id,user_id:a.user_id,email:a.email,display_name:a.display_name||null,revision:a.access.revision,setup_complete:a.steps?.completion_recorded===true,effective_access:true,assignments:[],activation:a,globalAdmin:true,protected:true});
  }
  return rows.sort((a,b)=>a.email.localeCompare(b.email));
 }
 function selected(activationRows=[]){const next=context();if(!next)return null;adopt(next);return presentationUsers(activationRows).find(u=>u.key===view(next).selectedUserKey)||null;}
 function render(document,{activationRows=[],slots={},canInvite=false}={}){
  const c=context();if(!c)return null;adopt(c);const v=view(c),snapshot=state.snapshot?{...state.snapshot,users:presentationUsers(activationRows)}:null;
  const node=renderTeamWorkspace({document,status:state.status,snapshot,view:v,busy:c.busy,writeBlocked:c.blocked||Boolean(state.pending),message:state.message,onViewChange:setView,onReload:()=>{onRefresh?.();void load();},onInvite:canInvite?input=>onInvite?.(input):undefined,onSaveAssignment:saveAssignment,slots});
  if(state.status==='idle'&&!state.scheduled){state.scheduled=true;const g=generation;queueMicrotask(()=>{if(current(c,g)){state.scheduled=false;void load();}});}
  return node;
 }
 return Object.freeze({render,selected,load,getState(){const c=context();if(c)adopt(c);return {...state,view:c?structuredClone(view(c)):freshView()};},peekBlocked(owner){return id(owner)&&Boolean(state.owner===owner&&state.pending||pending(owner));},isBlocked(){const c=context();if(c)adopt(c);return Boolean(c&&(state.pending||pending(c.owner)));},selectAfterReload(key){selectedAfterLoad=key;},reset(clearViews=false){++generation;++read;state=blank();selectedAfterLoad=null;if(clearViews)views.clear();},dispose(){disposed=true;++generation;++read;state=blank();views.clear();}});
}
