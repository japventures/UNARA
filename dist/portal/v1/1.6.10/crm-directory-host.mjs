import {createCanonicalDirectoryController} from './directory-controller.mjs';
import {createCanonicalDirectoryData} from './directory-data.mjs';
import {createArchiveData,validateArchiveRead,archiveStateFor} from './archive-data.mjs';
import {createMergeController} from './merge-controller.mjs';
import {createLegacyDirectoryRecovery} from './legacy-directory-recovery.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isId=value=>typeof value==='string'&&UUID.test(value);
const noticeText='Hay otra operación pendiente de confirmar. Puedes consultar sus resultados; no se enviarán nuevos cambios.';
/** Single ordinary-Admin host for canonical CRM, merge and the read-only V1
 * recovery bridge. This host performs no provider setup or identity changes. */
export function createCrmDirectoryHost({client,storage,getContext,onChange,onSnapshot,onDenied,onOpenProject,onApplied,onArchiveSnapshot,waitForAuthorization,getRecordHref,onRecordNavigate}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto del directorio CRM.');
 const data=createCanonicalDirectoryData(client,{waitForAuthorization}),archiveData=createArchiveData(client,{waitForAuthorization});
 let entry=null,disposed=false,route='directory',snapshot=null,archiveSnapshot=null,capabilities=null,readBusy=false,readGeneration=0,readPromise=null,message='';
 let directory=null,merge=null,legacy=null;
 const rawContext=()=>{try{return getContext()||{};}catch{return {};}};
 const identity=c=>!disposed&&c.allowed===true&&isId(c.owner)&&Number.isSafeInteger(c.epoch)&&c.epoch>=0;
 const current=(captured=entry)=>{const c=rawContext();return Boolean(captured&&entry===captured&&identity(c)&&c.owner===captured.owner&&c.epoch===captured.epoch);};
 const signal=(fn,...args)=>{if(typeof fn==='function')try{fn(...args);}catch{}};
 const notify=()=>{if(current()){const value=directory?.getState();if(route==='directory'&&value?.status==='ready'&&!value.editing&&!value.pending)signal(onRecordNavigate,value.selectedId?{kind:value.folder==='contacts'?'person':'client',id:value.selectedId}:null);signal(onChange);}};
 function journals(owner=entry?.owner){
  const result={legacy:false,directory:false,archive:false,merge:false,fault:false};
  if(!isId(owner))return {...result,fault:true};
  try{
   if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function')throw Error();
   result.legacy=storage.getItem('unara-client-directory:'+owner)!==null;
   result.directory=storage.getItem('unara-crm-directory-v2:'+owner)!==null;
   result.archive=storage.getItem('unara-crm-archive-v1:'+owner)!==null;
   result.merge=storage.getItem('unara-crm-merge-v2:'+owner)!==null;
  }catch{result.fault=true;}
  return result;
 }
 function reset(){
  ++readGeneration;entry=null;route='directory';snapshot=null;archiveSnapshot=null;capabilities=null;readBusy=false;readPromise=null;message='';
  directory?.reset();merge?.reset();legacy?.reset();
 }
 function adopt(){
  const c=rawContext();if(!identity(c)){if(entry)reset();return false;}
  if(entry?.owner===c.owner&&entry.epoch===c.epoch)return true;
  reset();entry=Object.freeze({owner:c.owner,epoch:c.epoch});return true;
 }
 function childContext(kind){
  const c=rawContext(),valid=Boolean(entry&&identity(c)&&entry.owner===c.owner&&entry.epoch===c.epoch),locks=journals(entry?.owner);
  const cross=kind==='directory'?locks.merge||locks.legacy:kind==='merge'?locks.directory||locks.archive||locks.legacy:false;
  return {...c,allowed:valid&&route===kind,busy:c.busy===true||readBusy,blocked:c.blocked===true||locks.fault||cross};
 }
 function cache(dataValue,capsValue,archiveValue=null){
  if(!current()||dataValue?.schema_version!==2||dataValue.owner_id!==entry.owner||capsValue?.owner_id!==entry.owner)return false;
  let confirmedArchive=null;if(archiveValue!==null){try{confirmedArchive=validateArchiveRead(archiveValue,{ownerId:entry.owner,directory:dataValue});}catch{snapshot=null;archiveSnapshot=null;capabilities=null;return false;}}
  snapshot=dataValue;archiveSnapshot=confirmedArchive;capabilities=capsValue;message=confirmedArchive?'':'El directorio puede consultarse. Falta confirmar Archivar/Restaurar antes de modificar fichas o nuevas asignaciones.';signal(onSnapshot,dataValue);signal(onArchiveSnapshot,confirmedArchive);return true;
 }
 function childDenied(){
  if(!entry)return;snapshot=null;archiveSnapshot=null;capabilities=null;message='La sesión o los permisos cambiaron. Comprueba el acceso.';
  signal(onDenied);notify();
 }
 async function loadDirectory(){
  if(!adopt())return null;
  if(readPromise)return readPromise;
  if(directory?.getState().busy)return null;
  const captured=entry,ticket=++readGeneration,live=()=>current(captured)&&ticket===readGeneration;readBusy=true;archiveSnapshot=null;notify();
  const operation=(async()=>{
   try{
    // A core/project readback may own the parent's busy flag. Reads still run
    // under actor/epoch/continuity guards; no writer is exposed here.
    const caps=await data.capabilities(captured.owner,live);if(!live())return null;
    const next=await data.read(captured.owner,live);if(!live())return null;
    let archives=null;try{archives=await archiveData.read(captured.owner,live,next);}catch(error){if(error?.code!=='PGRST202')throw error;}if(!live())return null;
    if(!cache(next,caps,archives))throw Error('No se pudo confirmar el índice del directorio.');return next;
   }catch(error){
    if(!live())return null;snapshot=null;archiveSnapshot=null;capabilities=null;message='No se pudo confirmar el directorio. Actualiza tu acceso para continuar.';
    if(error?.denied)childDenied();return null;
   }finally{if(live()){readBusy=false;readPromise=null;notify();}}
  })();
  readPromise=operation;return operation;
 }
 function enterDirectory(options={}){
  route='directory';merge.reset();legacy.reset();message='';directory.open(options);notify();return true;
 }
 function enterLegacy(){
  if(!adopt()||rawContext().busy===true)return false;
  route='legacy';directory.reset();merge.reset();message='';legacy.open();notify();return true;
 }
 function recoverMerge(){
  if(!adopt()||rawContext().busy===true)return false;
  const locks=journals();if(!locks.merge)return false;
  route='merge';directory.reset();legacy.reset();message='';merge.open();notify();return true;
 }
 function requestMerge(selection){
  if(!adopt()||route!=='directory'||readBusy||rawContext().busy===true||rawContext().blocked===true)return false;
  const locks=journals(),state=directory.getState();
  if(locks.fault||locks.legacy||locks.directory||locks.archive||locks.merge||state.busy||state.pending||state.editing||capabilities?.enabled!==true||capabilities?.can_confirm!==true||capabilities?.can_preview!==true)return false;
  if(!['client','person'].includes(selection?.kind)||!isId(selection.id)||archiveStateFor(archiveSnapshot,selection.kind,selection.id)?.archived!==false)return false;
  route='merge';directory.reset();legacy.reset();message='';merge.open({kind:selection.kind,sourceId:selection.id});notify();return true;
 }
 function returnToDirectory(){if(!adopt())return;enterDirectory();}
 directory=createCanonicalDirectoryController({client,storage,getRecordHref,getContext:()=>childContext('directory'),waitForAuthorization,
  onChange:()=>{if(directory&&['loading','error'].includes(directory.getState().status))archiveSnapshot=null;notify();},onSnapshot:next=>{if(current())cache(next,directory.getCapabilities(entry.owner),directory.getArchiveState(entry.owner));},onDenied:childDenied,
  onOpenProject:id=>{if(current()&&!isOperationLocked(entry.owner))signal(onOpenProject,id);},
  onApplied:receipt=>{if(current())signal(onApplied,receipt);},onMerge:requestMerge,onRecoveryNeeded:()=>{if(current()&&route==='directory')enterLegacy();}
 });
 merge=createMergeController({client,storage,getContext:()=>childContext('merge'),waitForAuthorization,onChange:notify,onDenied:childDenied,
  onExit:returnToDirectory,onApplied:receipt=>{
   if(!current())return;snapshot=null;archiveSnapshot=null;signal(onApplied,receipt);
   // Status/ACK is already confirmed. Refresh only the read cache, never a
   // prepare/confirm call; the host may separately refresh its core workspace.
   void loadDirectory();
  }
 });
 legacy=createLegacyDirectoryRecovery({client,storage,getContext:()=>childContext('legacy'),waitForAuthorization,onChange:notify,onDenied:childDenied,
  onRecovered:()=>{if(current())enterDirectory();},onClose:returnToDirectory
 });
 async function load(){
  if(!adopt())return false;
  const locks=journals();
  if(route==='legacy'){legacy.query();return true;}
  if(route==='merge')return merge.load();
  if(locks.legacy){enterLegacy();return true;}
  if(locks.merge){recoverMerge();return true;}
  return directory.load();
 }
 function open(options={}){
  if(!adopt())return false;
  const locks=journals();
  if(locks.legacy)return enterLegacy();if(locks.merge)return recoverMerge();
  const folder=options.folder==='contacts'||options.tab==='contacts'||options.selectedPersonId?'contacts':'clients';
  const tab=['details','links','projects','history'].includes(options.tab)?options.tab:'details';
  return enterDirectory({...options,folder,tab});
 }
 async function openCreate({kind,clientId=null}={}){
  if(!['client','person'].includes(kind)||!adopt()||route!=='directory'||readBusy||rawContext().busy===true||rawContext().blocked===true)return false;
  const locks=journals();
  if(locks.legacy||locks.directory||locks.archive||locks.merge||locks.fault){void load();return false;}
  if(clientId!==null&&!isId(clientId))return false;
  route='directory';merge.reset();legacy.reset();
  const loaded=await directory.load();if(!loaded||!current()||route!=='directory')return false;
  const state=directory.getState();if(state.busy||state.pending||state.editing||rawContext().blocked===true)return false;
  if(kind==='client')return directory.openCreateClient();return directory.openCreateContact(clientId);
 }
 // Non-reentrant peeks intentionally do not call getContext(): project
 // getState -> isInstalled -> this accessor must not recurse through the CRM
 // context's project lock. The caller supplies its already verified owner.
 function getCapabilities(owner){return !disposed&&entry?.owner===owner&&capabilities?.owner_id===owner?capabilities:null;}
 function getArchiveState(owner){return !disposed&&entry?.owner===owner&&archiveSnapshot?.owner_id===owner?archiveSnapshot:null;}
 function isOperationLocked(owner){
  if(disposed||!isId(owner)||entry?.owner!==owner)return true;
  const locks=journals(owner),state=directory?.getState();
  return Boolean(route==='merge'||route==='legacy'||readBusy||locks.fault||locks.legacy||locks.directory||locks.archive||locks.merge||state?.busy||state?.pending);
 }
 function isMutationLocked(owner){return isOperationLocked(owner)||!getArchiveState(owner);}
 function getSnapshot(){return adopt()&&current()?snapshot:null;}
 function getState(){
  if(!adopt())return Object.freeze({status:'idle',phase:'idle',route:'directory',busy:false,pending:true,editing:false,capabilities:null,canWriteProjects:false});
  const locks=journals(),d=directory.getState(),m=route==='merge'?merge.getState():null,l=route==='legacy'?legacy.getState():null;
  const status=route==='directory'?d.status:route==='merge'?m.phase:l.busy?'loading':'ready';
  return Object.freeze({status,phase:status,route,busy:Boolean(readBusy||(route==='directory'?d.busy:route==='merge'?m.busy:l.busy)),pending:Boolean(route==='merge'||locks.fault||locks.legacy||locks.directory||locks.archive||locks.merge||d.pending),editing:route==='directory'&&d.editing,capabilities:getCapabilities(entry.owner),canWriteProjects:getCapabilities(entry.owner)?.can_project_select===true&&getArchiveState(entry.owner)!==null&&!isMutationLocked(entry.owner)});
 }
 function render(document){
  if(!document?.createElement)throw TypeError('Falta el documento de CRM.');
  const root=document.createElement('section');root.className='unara-crm-directory-host';
  if(!adopt())return root;
  const locks=journals(),external=rawContext().blocked===true;
  if(message){const p=document.createElement('p');p.className='notice';p.setAttribute('role','status');p.textContent=message;root.append(p);}
  const notices=[];
  if(locks.fault)notices.push(['La recuperación de esta pestaña no pudo comprobarse. No se enviarán nuevos cambios.',null]);
  if(external)notices.push([noticeText,null]);
  if(locks.legacy&&route!=='legacy')notices.push(['Hay una confirmación anterior pendiente. Consulta su resultado antes de editar.',()=>enterLegacy()]);
  if(locks.merge&&route!=='merge')notices.push(['Hay una fusión pendiente de confirmar. Su referencia se conserva.',()=>recoverMerge()]);
  if(locks.archive&&route!=='directory')notices.push(['Hay un cambio de archivo pendiente. Consulta su resultado antes de iniciar otro cambio.',()=>enterDirectory()]);
  if(locks.directory&&route==='merge')notices.push(['Hay un guardado del directorio pendiente. Consulta su resultado antes de confirmar una fusión.',()=>enterDirectory()]);
  for(const [copy,action]of notices){
   const panel=document.createElement('section'),p=document.createElement('p');panel.className='notice';p.textContent=copy;panel.append(p);
   if(action){const b=document.createElement('button');b.type='button';b.textContent='Consultar resultado';b.disabled=readBusy||rawContext().busy===true;b.addEventListener('click',action);panel.append(b);}root.append(panel);
  }
  root.append(route==='merge'?merge.render(document):route==='legacy'?legacy.render(document):directory.render(document));return root;
 }
 return Object.freeze({open,load,refresh:load,loadDirectory,render,getState,getSnapshot,getDirectory:getSnapshot,getCapabilities,getArchiveState,isMutationLocked,
  openCreate,openCreateClient:()=>openCreate({kind:'client'}),openCreateContact:clientId=>openCreate({kind:'person',clientId:clientId??null}),reset,
  dispose(){if(disposed)return;reset();disposed=true;directory.dispose();merge.dispose();legacy.dispose();}
 });
}
