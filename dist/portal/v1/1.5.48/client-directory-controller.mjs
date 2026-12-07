import {renderClientDirectory} from './client-directory.mjs';
import {createClientDirectoryData,normalizeDirectoryInput,directoryInputMatches} from './client-directory-data.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,MAX=2147483646;
export function createClientDirectoryController({client,storage,getContext,onChange,onSnapshot,onDenied,onCreateClient,onCreateContact,onOpenProject,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto del directorio.');
 const api=createClientDirectoryData(client,{waitForAuthorization}),key=owner=>'unara-client-directory:'+owner;
 let entry=null,disposed=false,generation=0,status='idle',snapshot=null,busy=false,message='',pending=null,storageFault=false;
 let view={query:'',kind:'all',selectedClientId:null,tab:'details',editing:null,draft:null};
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&c.allowed===true&&c.owner===captured.owner&&c.epoch===captured.epoch;};
 const notify=()=>{if(current())onChange();};
 const rowFor=(type,id)=>snapshot?.[type==='client'?'clients':'contacts'].find(row=>row.id===id)||null;
 function valid(value,owner){
  return value&&value.version===1&&value.owner===owner&&UUID.test(value.requestId)&&UUID.test(value.id)&&['client','contact'].includes(value.type)&&Number.isSafeInteger(value.expectedRevision)&&value.expectedRevision>=1&&value.expectedRevision<MAX&&value.input&&typeof value.input==='object'&&(value.type!=='contact'||UUID.test(value.clientId));
 }
 function restore(){
  pending=null;storageFault=false;
  if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'){storageFault=true;return;}
  try{const raw=storage.getItem(key(entry.owner));if(raw===null)return;if(raw.length>12000)throw Error();const value=JSON.parse(raw);if(!valid(value,entry.owner))throw Error();pending=Object.freeze(value);}catch{storageFault=true;}
 }
 function journal(value){
  if(!valid(value,entry?.owner)||storageFault)throw Error('No se pudo preparar el guardado en esta pestaña.');
  const raw=JSON.stringify(value);storage.setItem(key(value.owner),raw);if(storage.getItem(key(value.owner))!==raw)throw Error('No se pudo preparar el guardado en esta pestaña.');pending=Object.freeze(value);
 }
 function retire(){
  if(!pending)return;
  try{storage.removeItem(key(pending.owner));if(storage.getItem(key(pending.owner))!==null)throw Error();pending=null;storageFault=false;}catch{storageFault=true;}
 }
 function reset(){
  ++generation;entry=null;status='idle';snapshot=null;busy=false;message='';pending=null;storageFault=false;
  view={query:'',kind:'all',selectedClientId:null,tab:'details',editing:null,draft:null};
 }
 function adopt(){
  const c=context();if(disposed||c.allowed!==true||!UUID.test(c.owner)||!Number.isSafeInteger(c.epoch))return false;
  if(entry?.owner===c.owner&&entry.epoch===c.epoch)return true;
  reset();entry={owner:c.owner,epoch:c.epoch};restore();return true;
 }
 async function load(){
  if(!adopt()||busy||context().busy)return false;
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  busy=true;status='loading';message='Consultando clientes…';notify();
  try{
   const receipt=pending?await api.status(pending,captured.owner,live):null;if(!live())return false;
   const data=await api.read(captured.owner,live);if(!live())return false;
   snapshot=data;status='ready';
   if(pending&&receipt?.found){
    const canonical=rowFor(pending.type,pending.id);
    if(!canonical||canonical.revision<receipt.result.record.revision||pending.type==='contact'&&canonical.client_id!==pending.clientId)throw Error('El guardado está confirmado, pero falta recuperar la ficha vigente.');
    retire();view={...view,editing:null,draft:null};message=storageFault?'Guardado confirmado. Revisa esta pestaña antes de volver a editar.':'Guardado confirmado. Se muestran los datos más recientes.';
   }else message=pending?'Hay un guardado pendiente de confirmar. Actualiza o reintenta la misma operación.':storageFault?'La edición no está disponible en esta pestaña. Puedes consultar el directorio.':'';
   onSnapshot?.(data);return true;
  }catch(error){
   if(!live())return false;snapshot=null;status='error';message=error.message||'No se pudo consultar el directorio.';
   if(error.denied)onDenied?.();
   return false;
  }finally{if(live()){busy=false;notify();}}
 }
 function open(options={}){
  if(!adopt())return;
  if(Object.hasOwn(options,'selectedClientId')&&!view.editing&&!pending)view={...view,selectedClientId:options.selectedClientId,tab:options.tab||'details'};
  void load();
 }
 function openClient(id){
  if(!current()||busy||pending||view.editing)return;
  if(id!==null&&!snapshot?.clients.some(row=>row.id===id))return;
  view={...view,selectedClientId:id,tab:'details'};message='';notify();
 }
 function edit(selection,draft){
  if(!current()||busy||pending||storageFault||context().busy)return;
  const row=rowFor(selection?.type,selection?.id);
  if(!row||row.revision!==selection.expectedRevision||row.revision>=MAX||selection.type==='contact'&&row.client_id!==view.selectedClientId||selection.type==='client'&&row.id!==view.selectedClientId)return;
  view={...view,editing:Object.freeze({...selection}),draft:structuredClone(draft)};message='';notify();
 }
 async function perform(intent){
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  busy=true;message='Guardando y confirmando los cambios…';notify();
  let acknowledged=false;
  try{
   await api.save(intent,captured.owner,live);acknowledged=true;if(!live())return;
   const data=await api.read(captured.owner,live);if(!live())return;
   const canonical=data[intent.type==='client'?'clients':'contacts'].find(row=>row.id===intent.id);
   if(!canonical||canonical.revision<intent.expectedRevision+1||intent.type==='contact'&&canonical.client_id!==intent.clientId)throw Error('Los cambios se recibieron; falta recuperar la ficha vigente.');
   snapshot=data;status='ready';retire();view={...view,editing:null,draft:null};message=canonical.revision===intent.expectedRevision+1&&directoryInputMatches(intent.type,canonical,intent.input)?'Cambios guardados.':'Guardado confirmado. Se muestran los datos más recientes.';onSnapshot?.(data);
  }catch(error){
   if(!live())return;
   if(!acknowledged&&error.confirmedRejection){retire();message=error.message;if(error.code==='40001')message+=' Conservamos tu borrador para revisarlo.';}
   else message=error.message||'Falta confirmar el guardado. Actualiza antes de continuar.';
   if(error.denied){snapshot=null;status='error';view={...view,editing:null,draft:null};onDenied?.();}
  }finally{if(live()){busy=false;notify();}}
 }
 function save(input){
  if(!current()||busy||pending||storageFault||context().busy||!view.editing||input?.type!==view.editing.type||input.id!==view.editing.id||input.expectedRevision!==view.editing.expectedRevision)return;
  const row=rowFor(input.type,input.id);if(!row||row.revision!==input.expectedRevision)return;
  let values;try{values=normalizeDirectoryInput(input.type,input.values,row);}catch(error){message=error.message;notify();return;}
  if(directoryInputMatches(input.type,row,values)){message='Sin cambios por guardar.';view={...view,editing:null,draft:null};notify();return;}
  const intent={version:1,owner:entry.owner,requestId:crypto.randomUUID(),type:input.type,id:input.id,expectedRevision:input.expectedRevision,clientId:input.type==='contact'?row.client_id:null,input:Object.freeze(values)};
  try{journal(intent);}catch(error){storageFault=true;message=error.message;notify();return;}
  void perform(intent);
 }
 function render(document){
  if(!adopt())return document.createElement('section');
  return renderClientDirectory({document,status,clients:snapshot?.clients||[],contacts:snapshot?.contacts||[],projects:context().projects||[],view,busy:busy||context().busy,pending:Boolean(pending)||storageFault,message,
   onView:patch=>{if(!current()||busy||pending||view.editing)return;view={...view,...patch};if(Object.hasOwn(patch,'tab'))notify();},
   onOpen:openClient,onEdit:edit,onDraft:draft=>{if(current()&&!busy&&!pending&&view.editing)view={...view,draft:structuredClone(draft)};},onSave:save,
   onCancel:()=>{if(!current()||busy||pending)return;view={...view,editing:null,draft:null};message='';notify();},
   onReload:()=>{void load();},onRetry:pending&&!storageFault?()=>{if(current()&&!busy&&!context().busy&&pending)void perform(pending);}:undefined,
   onCreateClient:()=>{if(current()&&!busy&&!pending&&!view.editing)onCreateClient?.();},
   onCreateContact:id=>{if(current()&&!busy&&!pending&&!view.editing&&snapshot?.clients.some(c=>c.id===id))onCreateContact?.(id);},
   onOpenProject:id=>{if(current()&&!busy&&!pending&&!view.editing)onOpenProject?.(id);}
  });
 }
 return Object.freeze({open,load,render,reset,getState:()=>({status,busy,pending:Boolean(pending)||storageFault,editing:Boolean(view.editing),selectedClientId:view.selectedClientId}),dispose(){if(disposed)return;reset();disposed=true;}});
}
