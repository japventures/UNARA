import {phoneDraftValues,normalizeClientPhone} from '../1.5.47/phone-input.mjs';
// Ordinary authenticated transport. Only the server grants directory access.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,MAX=2147483646;
const id=v=>typeof v==='string'&&UUID.test(v),object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const fields={client:['display_name','kind','email','phone','address'],contact:['display_name','email','phone','role_label'],contact_link:['person_id','client_id','role_label']};
const string=(v,max,required=false)=>typeof v==='string'&&v.length<=max&&(!required||v.trim().length>0)&&!/[\u0000-\u001f\u007f]/.test(v);
const revision=v=>Number.isSafeInteger(v)&&v>=1&&v<=MAX;
function error(code,message,{attempted=false,confirmed=false}={}){const e=Error(message);e.code=code;e.denied=code==='42501';e.notInstalled=code==='PGRST202';e.notAttempted=!attempted;e.confirmedRejection=confirmed;e.unconfirmed=attempted&&!confirmed;return e;}
function ensure(ok){if(!ok)throw error('read','La respuesta del directorio no pudo confirmarse. Actualiza antes de continuar.');}
function clean(v,max,label,required=false){const value=typeof v==='string'?v.trim():'';if(!string(v,max,required))throw error('invalid','Revisa '+label+'.',{confirmed:true});return value;}
export function normalizeDirectoryInput(type,input,initial=null){
 if(!['client','contact'].includes(type)||!object(input))throw error('invalid','Selecciona un registro válido.',{confirmed:true});
 const client=type==='client',sameEmail=Boolean(initial&&input.email===initial.email);let email=clean(input.email,sameEmail?320:254,'el correo',client);if(sameEmail)email=initial.email;
 if(email&&!sameEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw error('invalid','Escribe un correo válido.',{confirmed:true});
 const currentPhone=phoneDraftValues(input),previous=initial?phoneDraftValues(initial):null;
 const unchanged=previous&&Object.keys(previous).every(k=>previous[k]===currentPhone[k]);
 let phone=unchanged?initial.phone:normalizeClientPhone(input,{required:client});
 const checkedPhone=clean(phone,unchanged?80:40,'el celular',client);phone=unchanged?initial.phone:checkedPhone;
 const checkedName=clean(input.display_name,240,'el nombre',true),common={display_name:initial&&input.display_name===initial.display_name?initial.display_name:checkedName,email,phone};
 if(client){if(!['individual','business'].includes(input.kind))throw error('invalid','Selecciona Individual o Business entity.',{confirmed:true});return {...common,kind:input.kind,address:initial&&input.address===initial.address?(clean(input.address,2000,'la dirección'),initial.address):clean(input.address,500,'la dirección')};}
 return {...common,role_label:initial&&input.role_label===initial.role_label?(clean(input.role_label,240,'el cargo o relación'),initial.role_label):clean(input.role_label,120,'el cargo o relación')};
}
export function directoryInputMatches(type,row,input){return Object.hasOwn(fields,type)&&row&&fields[type].every(key=>(row[key]??'')===input[key]);}
function row(type,v){
 const keys=type==='client'?['id',...fields.client,'revision','created_at']:['id','client_id','person_id',...fields.contact,'revision'];
 ensure(exact(v,keys)&&id(v.id)&&revision(v.revision)&&string(v.display_name,240,true)&&string(v.email,320)&&string(v.phone,80));
 if(type==='client')ensure(['individual','business'].includes(v.kind)&&string(v.address,2000)&&typeof v.created_at==='string'&&Number.isFinite(Date.parse(v.created_at)));
 else ensure(id(v.client_id)&&id(v.person_id)&&string(v.role_label,240));
 return Object.freeze({...v});
}
function rows(type,raw){ensure(Array.isArray(raw)&&raw.length<=20000);const seen=new Set();return Object.freeze(raw.map(v=>{const value=row(type,v);ensure(!seen.has(value.id));seen.add(value.id);return value;}));}
function person(v){ensure(exact(v,['id','display_name','email','phone','revision'])&&id(v.id)&&revision(v.revision)&&string(v.display_name,240,true)&&string(v.email,320)&&string(v.phone,80));return Object.freeze({...v});}
export function normalizeDirectoryLink(value){
 if(!object(value)||!id(value.personId)||!id(value.clientId)||!revision(value.expectedPersonRevision)||value.expectedPersonRevision>=MAX)throw error('invalid','Selecciona una persona vigente y un cliente.',{confirmed:true});
 return Object.freeze({personId:value.personId,clientId:value.clientId,expectedPersonRevision:value.expectedPersonRevision,role_label:clean(value.role_label,120,'el cargo o relación')});
}
export function decodeDirectory(raw){
 ensure(exact(raw,['schema_version','clients','contacts','people','server_now'])&&raw.schema_version===1&&typeof raw.server_now==='string'&&Number.isFinite(Date.parse(raw.server_now)));
 const clients=rows('client',raw.clients),contacts=rows('contact',raw.contacts),ids=new Set(clients.map(c=>c.id));ensure(Array.isArray(raw.people)&&raw.people.length<=20000);
 const personIds=new Set(),people=Object.freeze(raw.people.map(v=>{const value=person(v);ensure(!personIds.has(value.id));personIds.add(value.id);return value;})),byPerson=new Map(people.map(v=>[v.id,v])),pairs=new Set();
 ensure(contacts.every(c=>{const p=byPerson.get(c.person_id),pair=c.person_id+'|'+c.client_id;if(pairs.has(pair))return false;pairs.add(pair);return ids.has(c.client_id)&&p&&p.display_name===c.display_name&&p.email===c.email&&p.phone===c.phone;}));
 return Object.freeze({...raw,clients,contacts,people});
}
function ack(raw,pending=null){
 ensure(exact(raw,['schema_version','request_id','kind','id','record'])&&raw.schema_version===1&&id(raw.request_id)&&Object.hasOwn(fields,raw.kind)&&id(raw.id));
 const record=row(raw.kind==='contact_link'?'contact':raw.kind,raw.record);ensure(record.id===raw.id);
 if(pending)ensure(raw.request_id===pending.requestId&&raw.kind===pending.type&&raw.id===pending.id&&record.revision===(pending.type==='contact_link'?1:pending.expectedRevision+1)&&directoryInputMatches(raw.kind,record,pending.input)&&(raw.kind==='client'||record.client_id===pending.clientId&&record.person_id===pending.personId));
 return Object.freeze({...raw,record});
}
export function createClientDirectoryData(client,{waitForAuthorization}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw TypeError('Falta el cliente autenticado.');
 async function call(name,args,owner,current,{mutating=false,pending=null}={}){
  if(!id(owner)||typeof current!=='function')throw error('invalid','Falta el contexto del directorio.');
  let attempted=false,timer,closed=false;const abort=new AbortController();
  const guard=()=>{if(closed||!current())throw error('stale','La sesión o la vista cambió. Actualiza antes de continuar.',{attempted});};
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(error('timeout','La consulta tardó demasiado. Actualiza para confirmar su resultado.',{attempted}));},45000);});
  const own=async()=>{guard();const r=await Promise.race([client.auth.getUser(),deadline]);guard();if(r?.error||r?.data?.user?.id!==owner||r.data.user.is_anonymous!==false)throw error('42501','No se pudo confirmar tu identidad.',{attempted});};
  try{
   await own();if(typeof waitForAuthorization==='function'&&await Promise.race([waitForAuthorization(owner,current),deadline])!==true)throw error('stale','La sesión está cambiando. Vuelve a consultar.');guard();
   if(mutating)attempted=true;
   const q=client.rpc(name,args),r=await Promise.race([typeof q?.abortSignal==='function'?q.abortSignal(abort.signal):q,deadline]);guard();
   if(r?.error){const code=r.error.code,confirmed=['42501','40001','22023','23514','23503','23505','40P01','PGRST202'].includes(code);throw error(code,code==='40001'?'Este registro cambió. Actualiza y revisa la ficha antes de editar.':code==='42501'?'Tu sesión o permisos cambiaron. Vuelve a comprobar el acceso.':code==='PGRST202'?'El directorio todavía no está habilitado.':'No se pudo confirmar la operación. Actualiza antes de reintentar.',{attempted,confirmed});}
   await own();guard();
   if(name==='unara_v1_client_directory_read')return decodeDirectory(r.data);
   if(name==='unara_v1_client_directory_save'||name==='unara_v1_client_directory_link'){try{return ack(r.data,pending);}catch{throw error('read','El servidor pudo guardar el cambio, pero la confirmación recibida no es válida. Actualiza antes de continuar.',{attempted:true});}}
   const v=r.data;ensure(exact(v,['schema_version','request_id','found','result'])&&v.schema_version===1&&v.request_id===args.p_request_id&&typeof v.found==='boolean');
   ensure(v.found||v.result===null);return Object.freeze({...v,result:v.found?ack(v.result,pending):null});
  }finally{clearTimeout(timer);}
 }
 return Object.freeze({
  read:(owner,current)=>call('unara_v1_client_directory_read',{},owner,current),
  save:(pending,owner,current)=>pending.type==='contact_link'?call('unara_v1_client_directory_link',{p_request_id:pending.requestId,p_id:pending.id,p_person_id:pending.personId,p_client_id:pending.clientId,p_expected_person_revision:pending.personRevision,p_role_label:pending.input.role_label},owner,current,{mutating:true,pending}):call('unara_v1_client_directory_save',{p_request_id:pending.requestId,p_kind:pending.type,p_id:pending.id,p_expected_revision:pending.expectedRevision,p_input:pending.input},owner,current,{mutating:true,pending}),
  status:(pending,owner,current)=>call('unara_v1_client_directory_request_status',{p_request_id:pending.requestId},owner,current,{pending})
 });
}
