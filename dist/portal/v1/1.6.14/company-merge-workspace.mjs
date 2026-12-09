import {createCompanyLifecycleData} from './company-lifecycle-data.mjs';
import {createCompanyMergeController} from './company-merge-controller.mjs';
import {validateArchiveRead} from './archive-data.mjs';
export function createCompanyMergeWorkspace({client,storage,getContext,onChange,onExit,onDenied,onApplied,waitForAuthorization}={}){
 let controller=null,key=null,disposed=false;
 function reset(){controller?.dispose();controller=null;key=null;}
 function adopt(){
  const c=getContext();if(disposed||c.allowed!==true||c.adminCandidate!==true){reset();return null;}
  const next=JSON.stringify([c.owner,c.epoch,c.firmKey,c.accessRevisionKey]);if(key===next)return controller;
  reset();key=next;const fixed={owner:c.owner,epoch:c.epoch,firmKey:c.firmKey},data=createCompanyLifecycleData(client,{waitForAuthorization});let scope=null;
  const live=()=>!disposed&&key===next&&getContext().allowed===true&&getContext().adminCandidate===true&&JSON.stringify([getContext().owner,getContext().epoch,getContext().firmKey,getContext().accessRevisionKey])===next;
  const requireScope=()=>{if(!scope||!live())throw Error('Actualiza el acceso CRM antes de continuar.');return scope;};
  const api={
   async capabilities(owner,current){const v=await data.manifest(fixed.firmKey,owner,()=>live()&&current());scope={owner,firmKey:fixed.firmKey,fingerprint:v.permission_fingerprint};return{schema_version:2,owner_id:owner,enabled:v.enabled===true,can_preview:v.enabled===true,can_prepare:v.enabled===true,can_confirm:v.enabled===true,can_edit_profiles:false,can_link_grouped:false,can_project_select:false,can_create_clients:false,can_create_people:false,can_edit_relationships:false,server_now:v.server_now};},
   async read(owner,current){const v=await data.mergeRead(fixed.firmKey,owner,()=>live()&&current());if(v.permission_fingerprint!==requireScope().fingerprint)throw Error('El acceso cambió. Actualiza CRM.');return v.directory;},
   preview:(v,owner,current)=>data.preview(v,requireScope(),()=>live()&&current()),
   prepare:(v,owner,current)=>data.prepare(v,requireScope(),()=>live()&&current()),
   confirm:(v,owner,current)=>data.confirm({requestId:v.request_id,planDigest:v.plan_digest},requireScope(),()=>live()&&current()),
   status:(v,owner,current)=>data.mergeStatus(v.request_id,requireScope(),()=>live()&&current())
  };
  const archiveTransport={async read(owner,current,directory){const v=await data.archiveRead(fixed.firmKey,owner,()=>live()&&current());if(v.permission_fingerprint!==requireScope().fingerprint)throw Error('El acceso cambió. Actualiza CRM.');return validateArchiveRead(v.archive,{ownerId:owner,directory});}};
  const namespace='company-merge:'+fixed.firmKey+':';
  const scopedStorage={getItem:k=>storage.getItem(namespace+k),setItem:(k,v)=>storage.setItem(namespace+k,v),removeItem:k=>storage.removeItem(namespace+k)};
  controller=createCompanyMergeController({client,storage:scopedStorage,transport:api,archiveTransport,getContext:()=>({...getContext(),allowed:live()}),onChange,onExit,onDenied,onApplied,waitForAuthorization});return controller;
 }
 return Object.freeze({open(options){adopt()?.open(options);},load(){return adopt()?.load();},render(document){const value=adopt();return value?.render(document);},getState(){return adopt()?.getState()??{phase:'idle',busy:false,pending:false};},reset,dispose(){reset();disposed=true;}});
}
