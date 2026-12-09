import {contactDetailsComplete} from '../1.5.47/contact-fields.mjs';
import {renderClientDirectory} from './client-directory.mjs';
import {createClientDirectoryData,normalizeDirectoryInput,normalizeDirectoryLink,directoryInputMatches} from '../1.5.53/client-directory-data.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,MAX=2147483646;
export function createClientDirectoryController({client,storage,getContext,onChange,onSnapshot,onDenied,onCreateClient,onCreateContact,onOpenProject,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto del directorio.');
 const api=createClientDirectoryData(client,{waitForAuthorization}),key=owner=>'unara-client-directory:'+owner;
 let entry=null,disposed=false,generation=0,status='idle',snapshot=null,busy=false,message='',pending=null,storageFault=false;
 let view={folder:'clients',selectedPersonId:null,contactQuery:'',query:'',kind:'all',selectedClientId:null,tab:'details',editing:null,draft:null,linking:false,linkDraft:{personId:null,role_label:''}};
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const current=(captured=entry)=>{const c=context();return !disposed&&captured!==null&&entry===captured&&c.allowed===true&&c.owner===captured.owner&&c.epoch===captured.epoch;};
 const notify=()=>{if(current())onChange();};
 const rowFor=(type,id)=>snapshot?.[type==='client'?'clients':'contacts'].find(row=>row.id===id)||null;
 function valid(value,owner){
  return value&&value.version===1&&value.owner===owner&&UUID.test(value.requestId)&&UUID.test(value.id)&&['client','contact','contact_link'].includes(value.type)&&Number.isSafeInteger(value.expectedRevision)&&(value.type==='contact_link'?value.expectedRevision===0&&Number.isSafeInteger(value.personRevision)&&value.personRevision>=1&&value.personRevision<MAX:value.expectedRevision>=1&&value.expectedRevision<MAX)&&value.input&&typeof value.input==='object'&&(value.type==='client'||UUID.test(value.clientId)&&UUID.test(value.personId));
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
  view={folder:'clients',selectedPersonId:null,contactQuery:'',query:'',kind:'all',selectedClientId:null,tab:'details',editing:null,draft:null,linking:false,linkDraft:{personId:null,role_label:''}};
 }
 function adopt(){
  const c=context();if(disposed||c.allowed!==true||!UUID.test(c.owner)||!Number.isSafeInteger(c.epoch))return false;
  if(entry?.owner===c.owner&&entry.epoch===c.epoch)return true;
  reset();entry={owner:c.owner,epoch:c.epoch};restore();return true;
 }
 async function load(){
  if(!adopt()||busy||context().busy)return false;
  if(storageFault)restore();
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  busy=true;status='loading';message='Consultando clientes…';notify();
  try{
   let receipt=pending?await api.status(pending,captured.owner,live):null;if(!live())return false;
   const data=await api.read(captured.owner,live);if(!live())return false;
   snapshot=data;status='ready';
   if(pending&&!receipt?.found){const latest=rowFor(pending.type,pending.id),isLink=pending.type==='contact_link',personChanged=isLink&&snapshot.people.some(p=>p.id===pending.personId&&p.revision>pending.personRevision),alreadyLinked=isLink&&snapshot.contacts.some(c=>c.person_id===pending.personId&&c.client_id===pending.clientId&&c.id!==pending.id);if(latest&&latest.revision>pending.expectedRevision||personChanged||alreadyLinked){receipt=await api.status(pending,captured.owner,live);if(!live())return false;if(!receipt.found){retire();if(isLink)view={...view,linking:false,linkDraft:{personId:null,role_label:''}};message=storageFault?'No se pudo retirar la confirmación de esta pestaña. Actualiza antes de editar.':isLink?'El vínculo no se guardó: la persona o la relación cambió. Revisa los datos actuales antes de vincular.':'Este guardado no se aplicó: la ficha cambió. Revisa los datos vigentes antes de editar.';onSnapshot?.(data);return true;}}}
   if(pending&&receipt?.found){
    const canonical=rowFor(pending.type,pending.id);
    if(!canonical||canonical.revision<receipt.result.record.revision||canonical.revision===receipt.result.record.revision&&!directoryInputMatches(pending.type,canonical,pending.input)||pending.type!=='client'&&(canonical.client_id!==pending.clientId||canonical.person_id!==pending.personId))throw Error('El guardado está confirmado, pero falta recuperar la ficha vigente.');
    retire();view={...view,editing:null,draft:null,linking:false,linkDraft:{personId:null,role_label:''}};message=storageFault?'Guardado confirmado. Revisa esta pestaña antes de volver a editar.':'Guardado confirmado. Se muestran los datos más recientes.';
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
  if(Object.hasOwn(options,'selectedClientId')&&!view.editing&&!pending){const changed=options.selectedClientId!==view.selectedClientId;view={...view,folder:'clients',selectedPersonId:null,selectedClientId:options.selectedClientId,tab:options.tab||'details',...(changed?{linking:false,linkDraft:{personId:null,role_label:''}}:{})};}
  void load();
 }
 function openClient(id){
  if(!current()||busy||pending||view.editing||view.linking)return;
  if(id!==null&&!snapshot?.clients.some(row=>row.id===id))return;
  view={...view,selectedClientId:id,tab:'details'};message='';notify();
 }
 function edit(selection,draft){
  if(!current()||busy||pending||storageFault||view.linking||context().busy)return;
  const row=rowFor(selection?.type,selection?.id);
  if(!row||row.revision!==selection.expectedRevision||row.revision>=MAX||selection.type==='contact'&&row.client_id!==view.selectedClientId||selection.type==='client'&&row.id!==view.selectedClientId)return;
  view={...view,editing:Object.freeze({...selection}),draft:structuredClone(draft)};message='';notify();
 }
 async function perform(intent,{replay=false}={}){
  const captured=entry,ticket=++generation,live=()=>current(captured)&&ticket===generation;
  busy=true;message='Guardando y confirmando los cambios…';notify();
  let acknowledged=false;
  try{
   await api.save(intent,captured.owner,live);acknowledged=true;if(!live())return;
   const data=await api.read(captured.owner,live);if(!live())return;
   const canonical=data[intent.type==='client'?'clients':'contacts'].find(row=>row.id===intent.id);
   if(!canonical||canonical.revision<intent.expectedRevision+1||canonical.revision===intent.expectedRevision+1&&!directoryInputMatches(intent.type,canonical,intent.input)||intent.type!=='client'&&(canonical.client_id!==intent.clientId||canonical.person_id!==intent.personId))throw Error('Los cambios se recibieron; falta recuperar la ficha vigente.');
   snapshot=data;status='ready';retire();view={...view,editing:null,draft:null,linking:false,linkDraft:{personId:null,role_label:''}};message=canonical.revision===intent.expectedRevision+1&&directoryInputMatches(intent.type,canonical,intent.input)?'Cambios guardados.':'Guardado confirmado. Se muestran los datos más recientes.';onSnapshot?.(data);
  }catch(error){
   if(!live())return;
   if(!acknowledged&&!replay&&(error.confirmedRejection||error.notAttempted)){retire();message=error.message;if(error.code==='40001')message+=' Conservamos tu borrador para revisarlo.';}
   else message=error.message||'Falta confirmar el guardado. Actualiza antes de continuar.';
   if(error.denied){snapshot=null;status='error';view={...view,editing:null,draft:null};onDenied?.();}
  }finally{if(live()){busy=false;notify();}}
 }
 function save(input){
  if(!current()||busy||pending||storageFault||context().busy||!view.editing||input?.type!==view.editing.type||input.id!==view.editing.id||input.expectedRevision!==view.editing.expectedRevision)return;
  const row=rowFor(input.type,input.id);if(!row||row.revision!==input.expectedRevision)return;
  let values;try{values=normalizeDirectoryInput(input.type,input.values,row);}catch(error){message=error.message;notify();return;}
  if(directoryInputMatches(input.type,row,values)){message='Sin cambios por guardar.';view={...view,editing:null,draft:null};notify();return;}
  const intent={version:1,owner:entry.owner,requestId:crypto.randomUUID(),type:input.type,id:input.id,expectedRevision:input.expectedRevision,clientId:input.type==='contact'?row.client_id:null,personId:input.type==='contact'?row.person_id:null,input:Object.freeze(values)};
  try{journal(intent);}catch(error){storageFault=true;message=error.message;notify();return;}
  void perform(intent);
 }
 function link(input){
  if(!current()||busy||pending||storageFault||context().busy||!view.linking||view.editing)return;
  let values;try{values=normalizeDirectoryLink(input);}catch(error){message=error.message;notify();return;}
  const person=snapshot?.people.find(row=>row.id===values.personId);
  if(!person||person.revision!==values.expectedPersonRevision||values.clientId!==view.selectedClientId||!snapshot.clients.some(row=>row.id===values.clientId)){message='La persona o el cliente cambió. Actualiza antes de vincular.';notify();return;}
  if(!contactDetailsComplete(person)){message='Completa el correo y el celular de la persona antes de vincularla.';notify();return;}
   if(snapshot.contacts.some(row=>row.person_id===values.personId&&row.client_id===values.clientId)){message='Esta persona ya está vinculada al cliente.';notify();return;}
  const intent={version:1,owner:entry.owner,requestId:crypto.randomUUID(),type:'contact_link',id:crypto.randomUUID(),expectedRevision:0,clientId:values.clientId,personId:values.personId,personRevision:values.expectedPersonRevision,input:Object.freeze({person_id:values.personId,client_id:values.clientId,role_label:values.role_label})};
  try{journal(intent);}catch(error){storageFault=true;message=error.message;notify();return;}void perform(intent);
 }
 function render(document){
  if(!adopt())return document.createElement('section');
  return renderClientDirectory({document,status,clients:snapshot?.clients||[],contacts:snapshot?.contacts||[],people:snapshot?.people||[],projects:context().projects||[],view,busy:busy||context().busy,pending:Boolean(pending)||storageFault,message,
   onView:patch=>{if(!current()||busy||pending||view.editing)return;view={...view,...patch};if(['tab','linking','folder','selectedClientId','selectedPersonId'].some(key=>Object.hasOwn(patch,key)))notify();},
   onOpen:openClient,onEdit:edit,onLinkContact:link,onDraft:draft=>{if(current()&&!busy&&!pending&&view.editing)view={...view,draft:structuredClone(draft)};},onSave:save,
   onCancel:()=>{if(!current()||busy||pending)return;view={...view,editing:null,draft:null};message='';notify();},
   onReload:()=>{void load();},onRetry:pending&&!storageFault?()=>{if(current()&&!busy&&!context().busy&&pending)void perform(pending,{replay:true});}:undefined,
   onCreateClient:()=>{if(current()&&!busy&&!pending&&!view.editing&&!view.linking)onCreateClient?.();},
   onCreateContact:id=>{if(current()&&!busy&&!pending&&!view.editing&&!view.linking&&snapshot?.clients.some(c=>c.id===id))onCreateContact?.(id);},
   onOpenProject:id=>{if(current()&&!busy&&!pending&&!view.editing&&!view.linking)onOpenProject?.(id);}
  });
 }
 return Object.freeze({open,load,render,reset,getState:()=>({status,busy,pending:Boolean(pending)||storageFault,editing:Boolean(view.editing)||view.linking,selectedClientId:view.selectedClientId}),dispose(){if(disposed)return;reset();disposed=true;}});
}
