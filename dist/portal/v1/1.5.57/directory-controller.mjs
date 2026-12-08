import {renderCanonicalDirectory} from './directory-view.mjs';
import {projectCanonicalDirectory,canonicalSelection} from './directory-model.mjs';
import {canonicalProfileDraft,normalizeCanonicalProfile,canonicalProfileMatches,canonicalRelationshipRole} from './directory-input.mjs';
import {createCanonicalDirectoryData,directoryReceiptMatches} from './directory-data.mjs';
import {contactDetailsComplete} from '../1.5.47/contact-fields.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const OPERATIONS=new Set(['profile_client','profile_person','relationship_role','relationship_link','client_create','person_create']);
const id=value=>typeof value==='string'&&value.length===36&&UUID.test(value);
const rev=value=>Number.isSafeInteger(value)&&value>=1&&value<2147483646;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const initialView=()=>({folder:'clients',selectedId:null,tab:'details',query:'',editing:null,draft:null,relationship:null,relationshipDraft:null,linking:false,linkDraft:{selectedId:null,role_label:''},creating:null,createDraft:null});
export function createCanonicalDirectoryController({client,storage,getContext,onChange,onSnapshot,onDenied,onOpenProject,onMerge,onRecoveryNeeded,onApplied,waitForAuthorization}={}){
 if(typeof getContext!=='function'||typeof onChange!=='function')throw TypeError('Falta el contexto de CRM V2.');
 const api=createCanonicalDirectoryData(client,{waitForAuthorization}),key=owner=>'unara-crm-directory-v2:'+owner,legacyKey=owner=>'unara-client-directory:'+owner;
 let entry=null,disposed=false,generation=0,status='idle',snapshot=null,model=null,capabilities=null,busy=false,message='',pending=null,storageFault=false,legacyPending=false,view=initialView();
 const context=()=>{try{return getContext()||{};}catch{return {};}};
 const current=(captured=entry)=>{const value=context();return !disposed&&captured!==null&&entry===captured&&value.allowed===true&&value.owner===captured.owner&&value.epoch===captured.epoch;};
 const notify=()=>{if(current())try{onChange();}catch{/* Rendering must never retain the write lock. */}};
 const signal=(callback,...args)=>{if(typeof callback==='function')try{callback(...args);}catch{/* Host notifications do not determine commit status. */}};
 const editing=()=>Boolean(view.editing)||Boolean(view.relationship)||Boolean(view.creating)||view.linking;
 const available=()=>current()&&!busy&&!pending&&!storageFault&&!legacyPending&&!context().busy&&context().blocked!==true&&status==='ready';
 const selected=()=>model?canonicalSelection(model,view.folder==='contacts'?'person':'client',view.selectedId):null;
 function validIntent(value,owner){
  if(!object(value)||value.version!==2||value.owner!==owner||!id(value.requestId)||!id(value.id)||!OPERATIONS.has(value.operation))return false;
  const keys=['version','owner','requestId','id','operation'];
  if(value.operation.startsWith('profile_'))keys.push('expectedRevision','input');
  else if(value.operation==='relationship_role')keys.push('expectedRevision','binding','role_label','rawClientId','rawPersonId');
  else if(value.operation==='relationship_link')keys.push('binding','role_label');
  else if(value.operation==='client_create')keys.push('input');
  else keys.push('input','canonicalClientId','expectedClientRevision');
  if(Object.keys(value).length!==keys.length||!keys.every(field=>Object.hasOwn(value,field)))return false;
  if('expectedRevision'in value&&!rev(value.expectedRevision))return false;
  if('input'in value){const fields=value.operation==='profile_client'||value.operation==='client_create'?['display_name','kind','email','phone','address']:value.operation==='person_create'?['display_name','email','phone','role_label']:['display_name','email','phone'];if(!object(value.input)||Object.keys(value.input).length!==fields.length||!fields.every(field=>typeof value.input[field]==='string')||Object.values(value.input).some(field=>field.length>20000))return false;}
  if('binding'in value){const fields=['canonical_client_id','expected_client_revision','canonical_person_id','expected_person_revision'];if(!object(value.binding)||Object.keys(value.binding).length!==4||!fields.every(field=>Object.hasOwn(value.binding,field))||!id(value.binding.canonical_client_id)||!id(value.binding.canonical_person_id)||!rev(value.binding.expected_client_revision)||!rev(value.binding.expected_person_revision)||typeof value.role_label!=='string'||value.role_label.length>240)return false;}
  if(value.operation==='relationship_role'&&(!id(value.rawClientId)||!id(value.rawPersonId)))return false;
  if(value.operation==='person_create'&&!(value.canonicalClientId===null&&value.expectedClientRevision===null||id(value.canonicalClientId)&&rev(value.expectedClientRevision)))return false;
  return true;
 }
 function restore(){
  pending=null;storageFault=false;legacyPending=false;
  if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'){storageFault=true;return;}
  try{legacyPending=storage.getItem(legacyKey(entry.owner))!==null;const raw=storage.getItem(key(entry.owner));if(raw===null)return;if(raw.length>64000)throw Error();const value=JSON.parse(raw);if(!validIntent(value,entry.owner))throw Error();pending=freeze(value);}catch{storageFault=true;}
 }
 function journal(intent){
  if(!validIntent(intent,entry?.owner)||storageFault||legacyPending)throw Error('No se pudo preparar este guardado en la pestaña.');
  const serialized=JSON.stringify(intent);if(serialized.length>64000)throw Error('El guardado supera el límite de recuperación de esta pestaña.');
  if(storage.getItem(key(intent.owner))!==null)throw Error('Hay otra operación de CRM pendiente en esta pestaña. Consulta su estado antes de guardar.');
  storage.setItem(key(intent.owner),serialized);if(storage.getItem(key(intent.owner))!==serialized)throw Error('No se pudo conservar la confirmación del guardado.');pending=freeze(structuredClone(intent));
 }
 function retireStored(intent){
  try{const raw=storage.getItem(key(intent.owner));if(raw===null)return true;const value=JSON.parse(raw);if(value.owner!==intent.owner||value.requestId!==intent.requestId)return false;storage.removeItem(key(intent.owner));return storage.getItem(key(intent.owner))===null;}catch{return false;}
 }
 function retire(intent){if(pending?.requestId!==intent.requestId)return;const ok=retireStored(intent);if(ok){pending=null;storageFault=false;}else storageFault=true;}
 function reset(){++generation;entry=null;status='idle';snapshot=null;model=null;capabilities=null;busy=false;message='';pending=null;storageFault=false;legacyPending=false;view=initialView();}
 function adopt(){const value=context();if(disposed||value.allowed!==true||!id(value.owner)||!Number.isSafeInteger(value.epoch))return false;if(entry?.owner===value.owner&&entry.epoch===value.epoch)return true;reset();entry={owner:value.owner,epoch:value.epoch};restore();return true;}
 function acceptDirectory(data){snapshot=data;model=projectCanonicalDirectory(data);status='ready';if(view.selectedId){const row=selected();if(row)view={...view,selectedId:row.profile.id};}}
 function clearEditing(){view={...view,editing:null,draft:null,relationship:null,relationshipDraft:null,linking:false,linkDraft:{selectedId:null,role_label:''},creating:null,createDraft:null};}
 function selectedAfterReceipt(intent,receipt){if(intent.operation==='client_create')view={...view,folder:'clients',selectedId:receipt.result.id,tab:'details'};if(intent.operation==='person_create')view={...view,folder:'contacts',selectedId:receipt.result.person.id,tab:'details'};}
 async function load(){
  if(!adopt()||busy||context().busy)return false;restore();const captured=entry,ticket=++generation,live=()=>current(captured)&&generation===ticket;
  let appliedReceipt=null;busy=true;status='loading';message='Consultando directorio canónico…';notify();
  try{
   const nextCapabilities=await api.capabilities(captured.owner,live);if(!live())return false;
   const receipt=pending?await api.status(pending,captured.owner,live):null;if(!live())return false;
   const data=await api.read(captured.owner,live);if(!live())return false;
   if(pending&&receipt?.found&&!directoryReceiptMatches(data,receipt.result,pending))throw Error('El guardado tiene recibo, pero falta recuperar la ficha vigente. Vuelve a consultar.');
   capabilities=nextCapabilities;acceptDirectory(data);
   if(pending&&receipt?.found){appliedReceipt=receipt.result;const intent=pending;selectedAfterReceipt(intent,receipt.result);retire(intent);clearEditing();message=storageFault?'Operación confirmada. Revisa la recuperación de esta pestaña antes de editar.':'Operación confirmada. Se muestran las fichas vigentes.';}
   else message=pending?'El resultado de un guardado sigue pendiente. Consulta su estado; no se enviará otra operación.':legacyPending?'Hay un guardado pendiente de la versión anterior. Se conserva y debe revisarse antes de editar en CRM V2.':storageFault?'La recuperación de esta pestaña no pudo validarse. Puedes consultar el directorio.':'';
   if(legacyPending)signal(onRecoveryNeeded,{owner:captured.owner,kind:'legacy-directory-pending'});if(live())signal(onSnapshot,data);return true;
  }catch(error){if(!live())return false;status='error';snapshot=null;model=null;capabilities=null;message=error.message||'No se pudo confirmar el directorio.';if(error.denied)signal(onDenied);return false;}
  finally{if(live()){busy=false;notify();if(appliedReceipt&&live())signal(onApplied,appliedReceipt);}}
 }
 function open(options={}){
  if(!adopt())return;if(!busy&&!pending&&!editing()){
   const folder=options.folder==='contacts'||options.selectedPersonId?'contacts':options.folder==='clients'||options.selectedClientId?'clients':view.folder;
   const selection=Object.hasOwn(options,'selectedId')?options.selectedId:options.selectedPersonId??options.selectedClientId??view.selectedId;
   if(selection===null||id(selection))view={...view,folder,selectedId:selection,tab:['details','links','projects','history'].includes(options.tab)?options.tab:'details'};
  }void load();
 }
 function changeView(patch){
  if(!available()||!object(patch))return;
  if(view.linking&&object(patch.linkDraft)){view={...view,linkDraft:{selectedId:id(patch.linkDraft.selectedId)?patch.linkDraft.selectedId:null,role_label:typeof patch.linkDraft.role_label==='string'?patch.linkDraft.role_label:''}};return;}
  if(editing())return;
  if(Object.hasOwn(patch,'query')&&typeof patch.query==='string'){view={...view,query:patch.query.slice(0,500)};return;}
  const next={...view};if(['clients','contacts'].includes(patch.folder))next.folder=patch.folder;if(Object.hasOwn(patch,'selectedId')&&(patch.selectedId===null||id(patch.selectedId)))next.selectedId=patch.selectedId;if(['details','links','projects','history'].includes(patch.tab))next.tab=patch.tab;
  if(patch.linking===true&&selected()&&capabilities?.can_link_grouped===true){next.linking=true;next.linkDraft={selectedId:null,role_label:''};}view=next;message='';notify();
 }
 function editProfile(selection,draft){
  if(!available()||editing()||capabilities?.can_edit_profiles!==true)return;const row=selected()?.profile,kind=view.folder==='contacts'?'person':'client';
  if(!row||selection.kind!==kind||selection.id!==row.id||selection.expectedRevision!==row.revision||!rev(row.revision))return;
  view={...view,editing:freeze({...selection}),draft:structuredClone(draft)};message='';notify();
 }
 function editRelationship(selection){
  if(!available()||editing()||capabilities?.can_edit_relationships!==true)return;const link=selected()?.links.find(row=>row.key===selection.linkKey),source=link?.source_contacts.find(row=>row.id===selection.id);
  if(!source||source.revision!==selection.expectedRevision||!rev(source.revision))return;view={...view,relationship:freeze({...selection}),relationshipDraft:source.role_label};message='';notify();
 }
 function beginCreate(kind,clientId=null){
  if(!available()||editing()||(kind==='client'?capabilities?.can_create_clients:capabilities?.can_create_people)!==true)return;
  const clientProfile=clientId?model.clients.find(row=>row.profile.id===clientId)?.profile:null;if(clientId&&!clientProfile)return;
  view={...view,folder:kind==='person'?'contacts':'clients',creating:{kind,clientId:clientProfile?.id??null,expectedClientRevision:clientProfile?.revision??null},createDraft:canonicalProfileDraft(kind,{display_name:'',email:'',phone:'',kind:'individual',address:''})};message='';notify();
 }
 function rememberDraft(draft){if(!available()||!object(draft))return;if(view.editing)view={...view,draft:structuredClone(draft)};else if(view.relationship)view={...view,relationshipDraft:typeof draft.role_label==='string'?draft.role_label:''};else if(view.creating)view={...view,createDraft:structuredClone(draft)};}
 async function perform(intent){
  const captured=entry,ticket=++generation,live=()=>current(captured)&&generation===ticket;busy=true;message='Guardando y confirmando el cambio…';notify();let receipt=null,appliedReceipt=null;
  try{
   receipt=await api.save(intent,captured.owner,live);if(!live())return false;const data=await api.read(captured.owner,live);if(!live())return false;
   if(!directoryReceiptMatches(data,receipt,intent))throw Error('El servidor confirmó la operación, pero falta recuperar la ficha vigente. Consulta su estado.');
   appliedReceipt=receipt;acceptDirectory(data);selectedAfterReceipt(intent,receipt);retire(intent);clearEditing();message=storageFault?'Operación confirmada. Revisa la recuperación de esta pestaña antes de editar.':intent.operation==='relationship_link'&&!receipt.changed?'El vínculo ya existía. Se conservaron sus relaciones y roles.':'Operación confirmada. Se muestran los datos vigentes.';signal(onSnapshot,data);return true;
  }catch(error){
   if(!live()){if(!receipt&&(error.notAttempted||error.confirmedRejection))retireStored(intent);return false;}
   if(!receipt&&(error.notAttempted||error.confirmedRejection)){retire(intent);message=(error.message||'La operación fue rechazada.')+' Conservamos el borrador para revisarlo.';}else message=error.message||'Falta confirmar el guardado. Consulta su estado antes de continuar.';
   if(error.denied){snapshot=null;model=null;status='error';clearEditing();signal(onDenied);}return false;
  }finally{if(live()){busy=false;notify();if(appliedReceipt&&live())signal(onApplied,appliedReceipt);}}
 }
 function submit(intent){try{journal(intent);}catch(error){storageFault=true;message=error.message;notify();return Promise.resolve(false);}return perform(intent);}
 function profileSave(input){
  if(!available()||!view.editing||capabilities?.can_edit_profiles!==true||input.kind!==view.editing.kind||input.id!==view.editing.id||input.expectedRevision!==view.editing.expectedRevision)return Promise.resolve(false);
  const row=selected()?.profile;if(!row||row.id!==input.id||row.revision!==input.expectedRevision)return Promise.resolve(false);
  const values=normalizeCanonicalProfile(input.kind,input.values,row);if(canonicalProfileMatches(input.kind,row,values)){clearEditing();message='Sin cambios por guardar.';notify();return Promise.resolve(true);}
  return submit({version:2,owner:entry.owner,requestId:crypto.randomUUID(),id:row.id,operation:input.kind==='client'?'profile_client':'profile_person',expectedRevision:row.revision,input:values});
 }
 function binding(clientId,personId){const clientProfile=model.clients.find(row=>row.profile.id===clientId)?.profile,personProfile=model.people.find(row=>row.profile.id===personId)?.profile;if(!clientProfile||!personProfile||!rev(clientProfile.revision)||!rev(personProfile.revision))throw Error('El cliente o la persona cambió. Actualiza antes de continuar.');return {canonical_client_id:clientId,expected_client_revision:clientProfile.revision,canonical_person_id:personId,expected_person_revision:personProfile.revision};}
 function roleSave(input){
  if(!available()||!view.relationship||capabilities?.can_edit_relationships!==true||input.id!==view.relationship.id||input.expectedRevision!==view.relationship.expectedRevision)return Promise.resolve(false);
  const link=selected()?.links.find(row=>row.key===view.relationship.linkKey),source=link?.source_contacts.find(row=>row.id===input.id);if(!source||source.revision!==input.expectedRevision||input.clientId!==link.client_id||input.personId!==link.person_id)return Promise.resolve(false);
  const role=canonicalRelationshipRole(input.role_label,source.role_label);if(role===source.role_label){clearEditing();message='Sin cambios por guardar.';notify();return Promise.resolve(true);}
  return submit({version:2,owner:entry.owner,requestId:crypto.randomUUID(),id:source.id,operation:'relationship_role',expectedRevision:source.revision,binding:binding(link.client_id,link.person_id),role_label:role,rawClientId:source.client_id,rawPersonId:source.person_id});
 }
 function link(input){
  if(!available()||!view.linking||capabilities?.can_link_grouped!==true)return Promise.resolve(false);const selection=selected(),kind=view.folder==='contacts'?'person':'client';
  if(!selection||(kind==='client'?input.clientId:input.personId)!==selection.profile.id)return Promise.resolve(false);
  const chosen=binding(input.clientId,input.personId),person=model.people.find(row=>row.profile.id===input.personId)?.profile;
  if(chosen.expected_client_revision!==input.expectedClientRevision||chosen.expected_person_revision!==input.expectedPersonRevision||!contactDetailsComplete(person))throw Error('Completa y actualiza el cliente y el contacto antes de vincularlos.');
  return submit({version:2,owner:entry.owner,requestId:crypto.randomUUID(),id:crypto.randomUUID(),operation:'relationship_link',binding:chosen,role_label:canonicalRelationshipRole(input.role_label)});
 }
 function create(input){
  const creating=view.creating;if(!available()||!creating||input.kind!==creating.kind||input.clientId!==creating.clientId||input.expectedClientRevision!==creating.expectedClientRevision||(input.kind==='client'?capabilities?.can_create_clients:capabilities?.can_create_people)!==true)return Promise.resolve(false);
  const values=normalizeCanonicalProfile(input.kind,input.values,{display_name:'',email:'',phone:'',kind:'individual',address:''}),intent={version:2,owner:entry.owner,requestId:crypto.randomUUID(),id:crypto.randomUUID(),operation:input.kind==='client'?'client_create':'person_create',input:values};
  if(input.kind==='person'){
   if(creating.clientId){const clientProfile=model.clients.find(row=>row.profile.id===creating.clientId)?.profile;if(!clientProfile||clientProfile.revision!==creating.expectedClientRevision)throw Error('El cliente cambió. Actualiza antes de crear el contacto.');}
   intent.canonicalClientId=creating.clientId;intent.expectedClientRevision=creating.expectedClientRevision;intent.input={...values,role_label:creating.clientId?canonicalRelationshipRole(input.values.role_label??''):''};
  }
  return submit(intent);
 }
 function render(document){
  if(!adopt())return document.createElement('section');
  return renderCanonicalDirectory({document,status,model,view,capabilities:capabilities||{},busy:busy||context().busy,pending:Boolean(pending)||storageFault||legacyPending||context().blocked===true,message,onView:changeView,onEditProfile:editProfile,onDraft:rememberDraft,onSaveProfile:profileSave,onEditRelationship:editRelationship,onSaveRelationship:roleSave,onLink:link,onSaveCreate:create,onCreateClient:()=>beginCreate('client'),onCreateContact:clientId=>beginCreate('person',clientId),onReload:()=>load(),onConfirmPending:()=>load(),onCancel:()=>{if(!available())return;clearEditing();message='';notify();},onOpenProject:projectId=>{if(available()&&!editing()&&snapshot.projects.some(row=>row.id===projectId))signal(onOpenProject,projectId);},onMerge:capabilities?.enabled===true&&capabilities?.can_confirm===true&&typeof onMerge==='function'?selection=>{if(available()&&!editing())signal(onMerge,selection);}:undefined});
 }
 return Object.freeze({open,load,refresh:load,render,reset,openCreateClient:()=>{const previous=view.creating;beginCreate('client');return Boolean(view.creating&&view.creating!==previous);},openCreateContact:clientId=>{const previous=view.creating;beginCreate('person',clientId??null);return Boolean(view.creating&&view.creating!==previous);},getCapabilities:owner=>entry?.owner===owner?capabilities:null,getSnapshot:()=>current()?snapshot:null,getState:()=>({status,busy,pending:Boolean(pending)||storageFault||legacyPending,editing:editing(),folder:view.folder,selectedId:view.selectedId}),dispose(){if(disposed)return;reset();disposed=true;}});
}
