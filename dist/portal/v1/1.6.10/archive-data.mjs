import {validateDirectoryRead} from './merge-dto.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX=2147483646,DEFINITE=new Set(['PT422','42501','22023','23503','23505','23514','40P01','P0001','PT409','PGRST202']);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const exact=(v,keys)=>plain(v)&&Reflect.ownKeys(v).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(v,k);return Boolean(d&&d.enumerable&&Object.hasOwn(d,'value'));});
const id=v=>typeof v==='string'&&v.length===36&&UUID.test(v);
const revision=(v,min=1)=>Number.isSafeInteger(v)&&v>=min&&v<=MAX;
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const value of Object.values(v))freeze(value);Object.freeze(v);}return v;};
function failure(code,message,{attempted=false,confirmed=false}={}){const e=new Error(message);e.name='ArchiveTransportError';e.code=code;e.notAttempted=!attempted;e.confirmedRejection=confirmed;e.unconfirmed=attempted&&!confirmed;e.denied=code==='42501';return e;}
function ensure(ok){if(!ok)throw failure('read','No se pudo confirmar el estado de archivo. Actualiza antes de continuar.');}
function time(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})(?![\s\S])/.test(v)||!Number.isFinite(Date.parse(v)))return false;
 const year=Number(v.slice(0,4)),month=Number(v.slice(5,7)),day=Number(v.slice(8,10)),maxDay=new Date(Date.UTC(year===0?400:year,month,0)).getUTCDate();
 const zone=v.endsWith('Z')?null:v.slice(-6),hours=zone?Number(zone.slice(1,3)):0,minutes=zone?Number(zone.slice(4,6)):0;
 return year>=1&&month>=1&&month<=12&&day>=1&&day<=maxDay&&Number(v.slice(11,13))<=23&&Number(v.slice(14,16))<=59&&Number(v.slice(17,19))<=59&&hours<=14&&minutes<=59&&(hours!==14||minutes===0);
}
function rows(raw){
 ensure(Array.isArray(raw)&&raw.length<=10000&&Reflect.ownKeys(raw).length===raw.length+1);
 const seen=new Set(),out=[];
 for(let i=0;i<raw.length;i++){const d=Object.getOwnPropertyDescriptor(raw,String(i));ensure(d&&d.enumerable&&Object.hasOwn(d,'value'));const v=d.value;
  ensure(exact(v,['id','canonical_revision','archive_revision','archived','archived_at'])&&id(v.id)&&revision(v.canonical_revision)&&revision(v.archive_revision,0)&&typeof v.archived==='boolean'&&(v.archived?v.archive_revision>0&&time(v.archived_at):v.archived_at===null)&&(!seen.has(v.id)));
  seen.add(v.id);out.push({...v});
 }return out;
}
export function validateArchiveRead(raw,{ownerId,directory=null}={}){
 ensure(exact(raw,['schema_version','owner_id','complete','clients','people','server_now'])&&raw.schema_version===1&&id(ownerId)&&raw.owner_id===ownerId&&raw.complete===true&&time(raw.server_now));
 const clients=rows(raw.clients),people=rows(raw.people);
 if(directory!==null){const canonical=validateDirectoryRead(directory,{ownerId});for(const [kind,values]of [['clients',clients],['people',people]]){ensure(canonical[kind].length===values.length);const index=new Map(values.map(v=>[v.id,v]));ensure(canonical[kind].every(row=>index.get(row.id)?.canonical_revision===row.revision));}}
 return freeze({...raw,clients,people});
}
export function archiveStateFor(state,kind,key){if(!state||!['client','person'].includes(kind)||!id(key))return null;const values=state[kind==='client'?'clients':'people'];return Array.isArray(values)?values.find(row=>row.id===key)||null:null;}
export function validArchiveIntent(value,owner){return exact(value,['version','owner','requestId','kind','id','expectedCanonicalRevision','expectedArchiveRevision','archived'])&&value.version===1&&value.owner===owner&&id(owner)&&id(value.requestId)&&['client','person'].includes(value.kind)&&id(value.id)&&revision(value.expectedCanonicalRevision)&&revision(value.expectedArchiveRevision,0)&&value.expectedArchiveRevision<MAX&&typeof value.archived==='boolean';}
export function decodeArchiveReceipt(raw,intent){
 const owner=plain(intent)?Object.getOwnPropertyDescriptor(intent,'owner')?.value:null;
 ensure(validArchiveIntent(intent,owner)&&exact(raw,['schema_version','owner_id','request_id','operation','kind','id','canonical_revision','archive_revision','archived','changed','applied_at'])&&raw.schema_version===1&&raw.owner_id===intent.owner&&raw.request_id===intent.requestId&&raw.operation===(intent.archived?'archive':'restore')&&raw.kind===intent.kind&&raw.id===intent.id&&raw.canonical_revision===intent.expectedCanonicalRevision&&typeof raw.changed==='boolean'&&raw.archive_revision===intent.expectedArchiveRevision+(raw.changed?1:0)&&raw.archived===intent.archived&&time(raw.applied_at));
 return freeze({...raw});
}
export function archiveReceiptMatches(state,receipt,intent,directory=null){
 try{
  decodeArchiveReceipt(receipt,intent);if(state?.owner_id!==intent.owner)return false;
  if(directory!==null)validateArchiveRead(state,{ownerId:intent.owner,directory});
  const row=archiveStateFor(state,intent.kind,intent.id);
  if(row)return row.canonical_revision>=receipt.canonical_revision&&row.archive_revision>=receipt.archive_revision&&(row.archive_revision>receipt.archive_revision||row.archived===receipt.archived);
  if(directory===null)return false;
  // A later Merge can retire the original canonical root. Its exact receipt
  // confirms a historical operation only; never copy archive state to a survivor.
  const full=validateDirectoryRead(directory,{ownerId:intent.owner}),people=intent.kind==='person',sources=people?full.source_people:full.source_clients,roots=people?full.people:full.clients;
  if(!sources.some(source=>source.id===intent.id))return false;
  const matches=roots.filter(root=>root.member_ids.includes(intent.id));
  return matches.length===1&&matches[0].id!==intent.id&&archiveStateFor(state,intent.kind,matches[0].id)?.canonical_revision===matches[0].revision;
 }catch{return false;}
}
export function createArchiveData(client,{waitForAuthorization}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function')throw TypeError('Falta el cliente autenticado de archivo.');
 async function call(name,args,owner,current,{mutating=false}={}){
  if(!id(owner)||typeof current!=='function')throw failure('context','Falta comprobar la sesión del directorio.');
  let attempted=false,closed=false,timer;const abort=new AbortController();
  const guard=()=>{let live=false;try{live=current()===true;}catch{}if(!live||closed)throw failure('stale','La sesión o la vista cambió. Vuelve a consultar.',{attempted});};
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{closed=true;abort.abort();reject(failure('timeout','La confirmación tardó demasiado. Consulta el resultado antes de continuar.',{attempted}));},mutating?45000:30000);});
  const own=async()=>{guard();const response=await Promise.race([client.auth.getUser(),deadline]);guard();if(response?.error||response?.data?.user?.id!==owner||response.data.user.is_anonymous!==false)throw failure('42501','No se pudo confirmar tu sesión del directorio.',{attempted});};
  try{await own();if(typeof waitForAuthorization==='function'&&await Promise.race([waitForAuthorization(owner,current),deadline])!==true)throw failure('stale','La sesión se está actualizando. Vuelve a consultar.');guard();
   if(mutating)attempted=true;const request=client.rpc(name,args),response=await Promise.race([typeof request?.abortSignal==='function'?request.abortSignal(abort.signal):request,deadline]);guard();
   if(response?.error){const code=String(response.error.code||'rpc');throw failure(code,code==='PT422'?'No puedes archivar este contacto mientras tenga proyectos con tareas abiertas. Completa las tareas o cambia el contacto del proyecto antes de continuar.':code==='PT409'?'La ficha o su estado de archivo cambió. Actualiza antes de guardar.':code==='PGRST202'?'La función Archivar/Restaurar todavía no está disponible.':code==='42501'?'La sesión o los permisos cambiaron. Comprueba tu acceso.':'No se pudo confirmar la operación de archivo. Consulta su resultado.',{attempted,confirmed:DEFINITE.has(code)});}
   await own();guard();return response.data;
  }catch(error){if(error?.name==='ArchiveTransportError')throw error;throw failure('transport','No se pudo completar la comunicación. Consulta el resultado antes de continuar.',{attempted});}
  finally{closed=true;clearTimeout(timer);abort.abort();}
 }
 return Object.freeze({
  async read(owner,current,directory=null){return validateArchiveRead(await call('unara_v1_crm_archive_read_v1',{},owner,current),{ownerId:owner,directory});},
  async save(intent,owner,current){if(!validArchiveIntent(intent,owner))throw failure('invalid','Revisa la ficha y su estado de archivo.');const args={p_request_id:intent.requestId,p_kind:intent.kind,p_id:intent.id,p_expected_canonical_revision:intent.expectedCanonicalRevision,p_expected_archive_revision:intent.expectedArchiveRevision,p_archived:intent.archived};const raw=await call('unara_v1_crm_archive_set_v1',args,owner,current,{mutating:true});try{return decodeArchiveReceipt(raw,intent);}catch{throw failure('receipt','La operación pudo guardarse, pero falta validar su confirmación. Consulta el resultado.',{attempted:true});}},
  async status(intent,owner,current){if(!validArchiveIntent(intent,owner))throw failure('invalid','No se pudo comprobar la referencia de archivo.');const raw=await call('unara_v1_crm_archive_status_v1',{p_request_id:intent.requestId},owner,current);ensure(exact(raw,['schema_version','owner_id','request_id','found','result'])&&raw.schema_version===1&&raw.owner_id===owner&&raw.request_id===intent.requestId&&typeof raw.found==='boolean'&&(raw.found||raw.result===null));return freeze({...raw,result:raw.found?decodeArchiveReceipt(raw.result,intent):null});}
 });
}
