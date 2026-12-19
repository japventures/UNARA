import {validateDirectoryRead} from './merge-dto.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const OPERATIONS=new Set(['profile_client','profile_person','relationship_role','relationship_link','client_create','person_create']);
const CAP_KEYS=['schema_version','owner_id','enabled','can_preview','can_prepare','can_confirm','can_edit_profiles','can_link_grouped','can_project_select','can_create_clients','can_create_people','can_edit_relationships','server_now'];
const DEFINITE=new Set(['42501','22023','23503','23505','23514','40P01','P0001','PT409','PGRST202']);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const exact=(value,keys)=>object(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key)&&Object.getOwnPropertyDescriptor(value,key)?.enumerable&&Object.hasOwn(Object.getOwnPropertyDescriptor(value,key),'value'));
const id=value=>typeof value==='string'&&value.length===36&&UUID.test(value);
const revision=value=>Number.isSafeInteger(value)&&value>=1&&value<=2147483646;
const safeText=(value,max)=>typeof value==='string'&&[...value].length<=max;
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
function fail(code,message,{attempted=false,confirmed=false}={}){const error=new Error(message);error.code=code;error.notAttempted=!attempted;error.confirmedRejection=confirmed;error.unconfirmed=attempted&&!confirmed;error.denied=code==='42501';return error;}
function ensure(ok){if(!ok)throw fail('read','La confirmación de CRM no coincide con la operación. Consulta su estado.');}
function canonicalProfile(row,kind){
 const fields=['id','display_name','email','phone','revision','member_ids','grouped',...(kind==='client'?['kind','address','created_at']:[])];
 ensure(exact(row,fields)&&id(row.id)&&safeText(row.display_name,240)&&row.display_name.trim()!==''&&safeText(row.email,320)&&safeText(row.phone,80)&&revision(row.revision)&&typeof row.grouped==='boolean'&&Array.isArray(row.member_ids)&&row.member_ids.length>=1&&row.member_ids.length<=100000&&row.member_ids.every(id)&&new Set(row.member_ids).size===row.member_ids.length&&row.member_ids.includes(row.id)&&(row.grouped||row.member_ids.length===1));
 if(kind==='client')ensure(['individual','business'].includes(row.kind)&&safeText(row.address,16384)&&typeof row.created_at==='string'&&Number.isFinite(Date.parse(row.created_at)));
 return row;
}
function contact(row){ensure(exact(row,['id','client_id','person_id','display_name','email','phone','role_label','revision'])&&[row.id,row.client_id,row.person_id].every(id)&&safeText(row.display_name,240)&&row.display_name.trim()!==''&&safeText(row.email,320)&&safeText(row.phone,80)&&safeText(row.role_label,240)&&revision(row.revision));return row;}
function sameFields(row,input,kind){return ['display_name','email','phone',...(kind==='client'?['kind','address']:[])].every(key=>row[key]===input[key]);}
export function decodeDirectoryCapabilities(raw,owner){
 ensure(exact(raw,CAP_KEYS)&&raw.schema_version===2&&raw.owner_id===owner&&id(owner)&&CAP_KEYS.slice(2,-1).every(key=>typeof raw[key]==='boolean')&&raw.can_confirm===raw.enabled&&(!raw.can_confirm||raw.can_preview&&raw.can_prepare)&&typeof raw.server_now==='string'&&Number.isFinite(Date.parse(raw.server_now)));
 return freeze(structuredClone(raw));
}
export function decodeDirectoryReceipt(raw,intent){
 ensure(exact(raw,['schema_version','owner_id','request_id','operation','changed','result'])&&raw.schema_version===2&&raw.owner_id===intent.owner&&raw.request_id===intent.requestId&&raw.operation===intent.operation&&OPERATIONS.has(raw.operation)&&typeof raw.changed==='boolean');
 const row=raw.result,operation=intent.operation;
 if(operation==='client_create'||operation==='person_create')ensure(raw.changed===true);
 if(operation==='profile_client'||operation==='profile_person'||operation==='client_create'){
  const kind=operation==='profile_person'?'person':'client';canonicalProfile(row,kind);
  ensure(row.id===intent.id&&sameFields(row,intent.input,kind)&&row.revision===(operation==='client_create'?1:intent.expectedRevision+(raw.changed?1:0)));
 }else if(operation==='relationship_role'){
  contact(row);ensure(row.id===intent.id&&row.client_id===intent.rawClientId&&row.person_id===intent.rawPersonId&&row.role_label===intent.role_label&&row.revision===intent.expectedRevision+(raw.changed?1:0));
 }else if(operation==='relationship_link'){
  ensure(exact(row,['canonical_client_id','canonical_person_id','association_ids','created_id'])&&row.canonical_client_id===intent.binding.canonical_client_id&&row.canonical_person_id===intent.binding.canonical_person_id&&Array.isArray(row.association_ids)&&row.association_ids.length>=1&&row.association_ids.every(id)&&row.association_ids.every((value,index)=>index===0||row.association_ids[index-1]<value)&&row.created_id===(raw.changed?intent.id:null)&&(!raw.changed||row.association_ids.includes(intent.id)));
 }else{
  ensure(exact(row,['person','association']));canonicalProfile(row.person,'person');ensure(row.person.id===intent.id&&row.person.revision===1&&sameFields(row.person,intent.input,'person'));
  if(intent.canonicalClientId===null)ensure(row.association===null);else{contact(row.association);ensure(row.association.id===intent.id&&row.association.client_id===intent.canonicalClientId&&row.association.person_id===intent.id&&row.association.revision===1&&row.association.role_label===(intent.input.role_label??''));}
 }
 return freeze(structuredClone(raw));
}
export function directoryReceiptMatches(directory,receipt,intent){
 if(directory.owner_id!==intent.owner)return false;
 const operation=intent.operation,result=receipt.result;
 if(operation==='profile_client'||operation==='profile_person'||operation==='client_create'||operation==='person_create'){
  const isPerson=operation==='profile_person'||operation==='person_create',expected=operation==='person_create'?result.person:result,row=(isPerson?directory.people:directory.clients).find(value=>value.member_ids.includes(expected.id));
  if(!row||row.id===expected.id&&(row.revision<expected.revision||row.revision===expected.revision&&!sameFields(row,expected,isPerson?'person':'client')))return false;
  if(operation!=='person_create'||result.association===null)return true;
  return directory.source_contacts.some(value=>value.id===result.association.id&&value.client_id===result.association.client_id&&value.person_id===result.association.person_id&&value.revision>=result.association.revision);
 }
 if(operation==='relationship_role'){const row=directory.source_contacts.find(value=>value.id===result.id);return Boolean(row&&row.client_id===result.client_id&&row.person_id===result.person_id&&row.revision>=result.revision&&(row.revision>result.revision||row.role_label===result.role_label));}
 const client=directory.clients.find(value=>value.member_ids.includes(result.canonical_client_id)),person=directory.people.find(value=>value.member_ids.includes(result.canonical_person_id));
 return Boolean(client&&person&&result.association_ids.every(associationId=>directory.source_contacts.some(value=>value.id===associationId&&client.member_ids.includes(value.client_id)&&person.member_ids.includes(value.person_id))));
}
export function createCanonicalDirectoryData(client,{waitForAuthorization}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw TypeError('Falta el cliente autenticado de CRM.');
 async function call(name,args,owner,current,{mutating=false}={}){
  if(!id(owner)||typeof current!=='function')throw fail('context','Falta comprobar la sesión de CRM.');
  let attempted=false,closed=false,timer;const abort=new AbortController();
  const guard=()=>{if(closed||!current())throw fail('stale','La sesión o la vista cambió. Vuelve a consultar.',{attempted});};
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(fail('timeout','La respuesta tardó demasiado. Consulta el estado antes de continuar.',{attempted}));},mutating?45000:30000);});
  const own=async()=>{guard();const response=await Promise.race([client.auth.getUser(),deadline]);guard();if(response?.error||response?.data?.user?.id!==owner||response.data.user.is_anonymous!==false)throw fail('42501','No se pudo confirmar tu sesión de CRM.',{attempted});};
  try{
   await own();if(typeof waitForAuthorization==='function'&&await Promise.race([waitForAuthorization(owner,current),deadline])!==true)throw fail('stale','La sesión se está actualizando. Vuelve a consultar.');guard();
   if(mutating)attempted=true;const request=client.rpc(name,args),response=await Promise.race([typeof request?.abortSignal==='function'?request.abortSignal(abort.signal):request,deadline]);guard();
   if(response?.error){const code=String(response.error.code||'rpc');throw fail(code,code==='23505'?'Ya existe un registro con esos datos. Revisa el nombre o el correo antes de guardar.':code==='PT409'?'La ficha o sus vínculos cambiaron. Actualiza antes de guardar.':code==='42501'?'La sesión o los permisos cambiaron. Comprueba el acceso.':code==='PGRST202'?'Esta función de CRM todavía no está instalada.':'No se pudo confirmar la operación. Consulta su estado.',{attempted,confirmed:DEFINITE.has(code)});}
   await own();guard();return response.data;
  }finally{clearTimeout(timer);}
 }
 return Object.freeze({
  async read(owner,current){return validateDirectoryRead(await call('unara_v1_crm_read_v2',{},owner,current),{ownerId:owner});},
  async capabilities(owner,current){return decodeDirectoryCapabilities(await call('unara_v1_crm_merge_capabilities',{},owner,current),owner);},
  async save(intent,owner,current){
   ensure(intent.owner===owner&&id(intent.requestId)&&id(intent.id)&&OPERATIONS.has(intent.operation));let name,args;
   if(intent.operation==='profile_client'||intent.operation==='profile_person'){name='unara_v1_crm_profile_save_v2';args={p_request_id:intent.requestId,p_kind:intent.operation==='profile_client'?'client':'person',p_id:intent.id,p_expected_revision:intent.expectedRevision,p_input:intent.input};}
   else if(intent.operation==='relationship_role'){name='unara_v1_crm_relationship_role_v2';args={p_request_id:intent.requestId,p_id:intent.id,p_expected_revision:intent.expectedRevision,p_binding:intent.binding,p_role_label:intent.role_label};}
   else if(intent.operation==='relationship_link'){name='unara_v1_crm_relationship_link_v2';args={p_request_id:intent.requestId,p_id:intent.id,p_binding:intent.binding,p_role_label:intent.role_label};}
   else if(intent.operation==='client_create'){name='unara_v1_crm_create_client_v2';args={p_request_id:intent.requestId,p_id:intent.id,p_input:intent.input};}
   else{name='unara_v1_crm_create_person_v2';args={p_request_id:intent.requestId,p_id:intent.id,p_canonical_client_id:intent.canonicalClientId,p_expected_client_revision:intent.expectedClientRevision,p_input:intent.input};}
   const raw=await call(name,args,owner,current,{mutating:true});try{return decodeDirectoryReceipt(raw,intent);}catch{throw fail('receipt','El servidor pudo guardar el cambio, pero falta validar su confirmación. Consulta el estado.',{attempted:true});}
  },
  async status(intent,owner,current){const raw=await call('unara_v1_crm_write_status_v2',{p_request_id:intent.requestId},owner,current);ensure(exact(raw,['schema_version','owner_id','request_id','found','result'])&&raw.schema_version===2&&raw.owner_id===owner&&raw.request_id===intent.requestId&&typeof raw.found==='boolean'&&(raw.found||raw.result===null));return freeze({...raw,result:raw.found?decodeDirectoryReceipt(raw.result,intent):null});}
 });
}
