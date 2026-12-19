import {checkProject} from './duplicate-guard.mjs?v=1.3.12.3';
/** PRIVATE CRM merge v2 project selection, projection and readback.
 * This is presentation/intent validation only. It never writes, grants access,
 * resolves a raw tuple for mutation, calls Auth, or invokes an undeclared RPC.
 * For packaging, place merge-dto.mjs beside this module and adjust this import.
 */
import {validateDirectoryRead, MAX_REVISION} from './merge-dto.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const id=v=>typeof v==='string'&&UUID.test(v);
const text=v=>typeof v==='string'?v:'';
const emptyChoice=v=>v===null||v===undefined||v==='';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(v,k)=>Object.hasOwn(v,k);
const pairKey=(clientId,personId)=>clientId+'|'+personId;
const states=new WeakMap();
const intents=new WeakSet(),receipts=new WeakSet();
const exact=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>own(v,k));
const stamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
function stampIdentity(v){if(!stamp(v))return null;const match=v.match(/^(.*?)(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/);return BigInt(Date.parse(match[1]+match[3]))*1000n+BigInt((match[2]||'').padEnd(6,'0'));}
const sameStamp=(a,b)=>stamp(a)&&stamp(b)&&stampIdentity(a)===stampIdentity(b);
const rev=v=>Number.isSafeInteger(v)&&v>=1&&v<=MAX_REVISION;
const sameNullable=(a,b)=>(a??null)===(b??null);
const fold=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const sortProfile=(a,b)=>a.display_name.localeCompare(b.display_name,'es')||a.id.localeCompare(b.id);
const fail=message=>{const e=new TypeError(message);e.code='invalid_or_stale';throw e;};
const requireValue=(ok,message)=>{if(!ok)fail(message);};
function freeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const row of Object.values(v))freeze(row);Object.freeze(v);}return v;}
function context(projection){const c=states.get(projection);requireValue(c,'Selecciona desde una lectura confirmada del directorio.');return c;}
function memberMap(roots){const result=new Map();for(const row of roots)for(const raw of row.member_ids)result.set(raw,row);return result;}
function canonicalRow(row){return {...row,member_ids:[...row.member_ids]};}
function preferredAssociation(a,b,client,person){
 const weight=row=>Number(row.client_id===client.id)*2+Number(row.person_id===person.id);
 return weight(b)-weight(a)||a.id.localeCompare(b.id);
}
function roleSummary(associations){
 const labels=[...new Set(associations.map(r=>r.role_label))];
 return labels.length===1?labels[0]:'Varias relaciones · consultar el vínculo';
}

/** Canonical CRM presentation. A contact's UI key is a real association UUID,
 * unique to a canonical client/person pair, not a person UUID and not a
 * resolved raw tuple for writing. Do not merge this projection into core data.
 */
export function createCanonicalProjectProjection(raw,{ownerId}={}){
 const directory=validateDirectoryRead(raw,{ownerId}),clientsByMember=memberMap(directory.clients),peopleByMember=memberMap(directory.people);
 const clientById=new Map(directory.clients.map(r=>[r.id,r])),personById=new Map(directory.people.map(r=>[r.id,r]));
 const rawContactsById=new Map(directory.source_contacts.map(r=>[r.id,r])),rawClientsById=new Map(directory.source_clients.map(r=>[r.id,r])),rawPeopleById=new Map(directory.source_people.map(r=>[r.id,r])),projectsById=new Map(directory.projects.map(r=>[r.id,r]));
 const grouped=new Map();
 for(const link of directory.source_contacts){
  const client=clientsByMember.get(link.client_id),person=peopleByMember.get(link.person_id);
  const key=pairKey(client.id,person.id),rows=grouped.get(key)||[];rows.push(link);grouped.set(key,rows);
 }
 const contacts=[],contactByUiId=new Map(),contactByPair=new Map();
 for(const [key,associations] of grouped){
  const [clientId,personId]=key.split('|'),client=clientById.get(clientId),person=personById.get(personId);
  const chosen=[...associations].sort((a,b)=>preferredAssociation(a,b,client,person))[0];
  const row=freeze({id:chosen.id,client_id:clientId,person_id:personId,canonical_client_id:clientId,canonical_person_id:personId,
   display_name:person.display_name,email:person.email,phone:person.phone,role_label:roleSummary(associations),
   association_count:associations.length,requires_binding:associations.length>1,client_revision:client.revision,person_revision:person.revision});
  requireValue(!contactByUiId.has(row.id),'La selección de contactos requiere revisión.');
  contacts.push(row);contactByUiId.set(row.id,row);contactByPair.set(key,row);
 }
 const projectedClients=directory.clients.map(canonicalRow).sort(sortProfile);
 const projection=freeze({schema_version:2,owner_id:ownerId,clients:projectedClients,contacts:contacts.sort(sortProfile)});
 states.set(projection,{directory,clientById,personById,clientsByMember,peopleByMember,rawContactsById,rawClientsById,rawPeopleById,projectsById,contactByUiId,contactByPair,grouped});
 return projection;
}

/** Read-only filtering for an existing client picker. */
export function searchCanonicalProjectClients(projection,query=''){
 context(projection);const terms=fold(query).split(/\s+/).filter(Boolean);
 return projection.clients.filter(row=>terms.every(term=>fold([row.display_name,row.email,row.phone].join(' ')).includes(term)));
}

/** Convert a known historical tuple or freshly created raw association to
 * presentation keys. This does not select, mutate, or repair any core row.
 */
export function canonicalPickerValueForRawTuple(projection,{client_id=null,contact_id=null}={}){
 const c=context(projection);
 if(client_id===null){requireValue(contact_id===null,'El contacto no corresponde a un cliente.');return freeze({client_id:null,contact_id:null});}
 requireValue(id(client_id)&&c.clientsByMember.has(client_id),'Actualiza el cliente antes de continuar.');
 const client=c.clientsByMember.get(client_id);
 if(contact_id===null)return freeze({client_id:client.id,contact_id:null});
 const link=c.rawContactsById.get(contact_id);
 requireValue(id(contact_id)&&link&&link.client_id===client_id,'El contacto histórico no corresponde al cliente del proyecto.');
 const person=c.peopleByMember.get(link.person_id),projected=c.contactByPair.get(pairKey(client.id,person.id));
 requireValue(projected,'Actualiza los vínculos del contacto.');
 return freeze({client_id:client.id,contact_id:projected.id});
}

function verifyCoreProject(c,project){
 requireValue(object(project)&&id(project.id)&&rev(project.revision),'Falta la revisión del proyecto.');
 const known=c.projectsById.get(project.id);
 requireValue(known&&known.revision===project.revision&&known.title===project.title&&known.status===project.status&&sameNullable(known.client_id,project.client_id)&&sameNullable(known.contact_id,project.contact_id),'La ficha o el directorio cambiaron. Actualiza ambos antes de continuar.');
 return known;
}
export function projectCanonicalPickerValue(projection,project){
 const c=context(projection),known=verifyCoreProject(c,project);
 return canonicalPickerValueForRawTuple(projection,known);
}

/** All actual association options for a canonical selected pair. A project
 * editor must expose this choice when the pair has multiple historical links.
 * The representative picker row ID is NOT automatically the new raw binding.
 */
export function canonicalProjectBindingOptions(projection,values){
 const c=context(projection);requireValue(object(values),'Selecciona un cliente vigente.');
 if(emptyChoice(values.client_id)){requireValue(emptyChoice(values.contact_id),'Un contacto requiere un cliente seleccionado.');return freeze([]);}
 requireValue(id(values.client_id),'Selecciona un cliente vigente.');
 const client=c.clientById.get(values.client_id);requireValue(client,'Selecciona el cliente canónico de la lectura actual.');
 const selected=values.contact_id===''||values.contact_id===null||values.contact_id===undefined?null:values.contact_id;
 if(selected===null)return freeze([]);
 const contact=c.contactByUiId.get(selected);
 requireValue(id(selected)&&contact&&contact.canonical_client_id===client.id,'El contacto no está vinculado al cliente seleccionado.');
 const links=c.grouped.get(pairKey(client.id,contact.canonical_person_id))||[];
 return freeze(links.map(link=>({id:link.id,raw_client_label:c.rawClientsById.get(link.client_id).display_name,
  raw_person_label:c.rawPeopleById.get(link.person_id).display_name,role_label:link.role_label,reference:link.id.slice(-8)})).sort((a,b)=>a.raw_client_label.localeCompare(b.raw_client_label,'es')||a.raw_person_label.localeCompare(b.raw_person_label,'es')||a.id.localeCompare(b.id)));
}
/** Explicit canonical choice and exact raw association permit. Existing raw
 * binding is retained when the canonical pair is unchanged. A new/changed
 * ambiguous pair requires a user selection; never guess a binding from a
 * representative UI key, email, name, or sorted position.
 */
export function canonicalProjectChoice(projection,values,{project=null,rawContactId=undefined}={}){
 const c=context(projection);requireValue(object(values),'Selecciona un cliente vigente.');
 if(emptyChoice(values.client_id)){
  // Compatibility for an existing unassigned project is preservation only.
  // A blank picker must never clear a previously assigned raw/canonical tuple.
  const previous=project===null?null:verifyCoreProject(c,project);
  requireValue(previous&&previous.client_id===null&&previous.contact_id===null&&previous.canonical_client_id===null&&previous.canonical_person_id===null
   &&emptyChoice(values.contact_id)&&(rawContactId===undefined||rawContactId===null),'Selecciona un cliente vigente; no se puede desvincular un proyecto asignado.');
  return freeze({canonical_client_id:null,expected_client_revision:null,raw_contact_id:null,canonical_person_id:null,expected_person_revision:null});
 }
 requireValue(id(values.client_id),'Selecciona un cliente vigente.');
 const client=c.clientById.get(values.client_id);requireValue(client,'Selecciona el cliente canónico de la lectura actual.');
 const selected=values.contact_id===''||values.contact_id===null||values.contact_id===undefined?null:values.contact_id;
 let person=null,rawBinding=null;
 if(selected!==null){
  const contact=c.contactByUiId.get(selected);
  requireValue(id(selected)&&contact&&contact.canonical_client_id===client.id,'El contacto no está vinculado al cliente seleccionado.');
  person=c.personById.get(contact.canonical_person_id);requireValue(person,'Actualiza el contacto antes de guardar.');
  const links=c.grouped.get(pairKey(client.id,person.id))||[];
  if(rawContactId!==undefined&&rawContactId!==null){
   requireValue(id(rawContactId)&&links.some(row=>row.id===rawContactId),'Selecciona un vínculo vigente de esta persona y cliente.');
   rawBinding=rawContactId;
  }else if(rawContactId===undefined&&project!==null){
   const previous=verifyCoreProject(c,project);
   if(previous.canonical_client_id===client.id&&previous.canonical_person_id===person.id&&links.some(row=>row.id===previous.contact_id))rawBinding=previous.contact_id;
  }
  if(rawBinding===null){requireValue(links.length===1,'Esta persona tiene varios vínculos con el cliente. Selecciona la relación exacta antes de guardar.');rawBinding=links[0].id;}
 }else requireValue(rawContactId===undefined||rawContactId===null,'No se puede conservar un vínculo si no hay contacto seleccionado.');
 return freeze({canonical_client_id:client.id,canonical_person_id:person?.id??null,raw_contact_id:rawBinding,expected_client_revision:client.revision,expected_person_revision:person?.revision??null});
}
function projectInput(values,selection){
 const title=text(values.title).trim(),route=values.development_route===''||values.development_route===null?null:values.development_route;
 requireValue(title.length>0&&[...title].length<=240&&!/[\u0000-\u001f\u007f]/.test(title),'Escribe un nombre de proyecto válido.');
 requireValue(route===null||['shovel_ready','from_scratch'].includes(route),'Selecciona una modalidad válida.');
 requireValue(['undecided','sell','retain'].includes(values.disposition),'Selecciona el destino del inmueble.');
 return {title,development_route:route,disposition:values.disposition,...selection};
}
/** Typed immutable private intent, NOT an RPC wire contract. The server wrapper
 * must resolve canonical choice under lock/CAS. A caller must not derive raw
 * assignment IDs from projection.contacts, or retry with a new request ID.
 */
export function prepareCanonicalProjectIntent(projection,{requestId,projectId,project=null,values,rawContactId}={}){
 const c=context(projection);requireValue(id(requestId)&&id(projectId),'Falta la referencia de la solicitud.');
 const selection=canonicalProjectChoice(projection,values,{project,rawContactId}),input=projectInput(values,selection);
 try{checkProject(c.projectsById.values(),input.title,project?.id);}catch(error){requireValue(false,error.message);}
 let previous=null,expected=0;
 if(project!==null){
  const current=verifyCoreProject(c,project);requireValue(project.id===projectId&&project.status==='active'&&project.revision<MAX_REVISION,'El proyecto ya no puede editarse en esta lectura.');
  requireValue(stamp(project.created_at)&&['undecided','sell','retain'].includes(project.disposition)&&[null,'shovel_ready','from_scratch'].includes(project.development_route??null),'Faltan datos vigentes del proyecto.');
  previous={raw_client_id:current.client_id,raw_contact_id:current.contact_id,canonical_client_id:current.canonical_client_id,canonical_person_id:current.canonical_person_id,title:current.title,status:current.status,development_route:project.development_route??null,disposition:project.disposition,created_at:project.created_at};
  expected=current.revision;
 }
 const expectedRawClient=input.raw_contact_id!==null?c.rawContactsById.get(input.raw_contact_id)?.client_id:previous&&previous.canonical_client_id===input.canonical_client_id?previous.raw_client_id:input.canonical_client_id;
 requireValue(id(expectedRawClient)||(expectedRawClient===null&&project!==null&&selectionFields.every(key=>selection[key]===null)),'No se pudo confirmar el vínculo original.');
 return decodeCanonicalProjectIntent({schema_version:2,owner_id:projection.owner_id,request_id:requestId,project_id:projectId,expected_project_revision:expected,expected_raw_client_id:expectedRawClient,kind:project===null?'create':'update',previous,input},{ownerId:projection.owner_id});
}
const selectionFields=['canonical_client_id','expected_client_revision','raw_contact_id','canonical_person_id','expected_person_revision'];
const metadataFields=['title','development_route','disposition'];
const intentFields=['schema_version','owner_id','request_id','project_id','expected_project_revision','expected_raw_client_id','kind','previous','input'];
function validSelection(v){
 return exact(v,selectionFields)&&(selectionFields.every(key=>v[key]===null)
  ||id(v.canonical_client_id)&&rev(v.expected_client_revision)
  &&(v.raw_contact_id===null&&v.canonical_person_id===null&&v.expected_person_revision===null
  ||id(v.raw_contact_id)&&id(v.canonical_person_id)&&rev(v.expected_person_revision)));
}
function validMeta(v){
 return exact(v,metadataFields)&&typeof v.title==='string'&&v.title===v.title.trim()&&v.title.length>0&&[...v.title].length<=240&&!/[\u0000-\u001f\u007f]/.test(v.title)
  &&[null,'shovel_ready','from_scratch'].includes(v.development_route)&&['undecided','sell','retain'].includes(v.disposition);
}
function selectionOf(input){return Object.fromEntries(selectionFields.map(key=>[key,input[key]]));}
function metaOf(input){return Object.fromEntries(metadataFields.map(key=>[key,input[key]]));}
/** Restore only a previously frozen owner-scoped journal intent. Do not rebase
 * its request id, revisions, binding or inputs after an uncertain response.
 */
export function decodeCanonicalProjectIntent(value,{ownerId}={}){
 requireValue(exact(value,intentFields)&&value.schema_version===2&&id(ownerId)&&value.owner_id===ownerId&&id(value.request_id)&&id(value.project_id)&&(value.expected_raw_client_id===null||id(value.expected_raw_client_id)),'La solicitud guardada no corresponde a esta cuenta.');
 requireValue(exact(value.input,[...metadataFields,...selectionFields])&&validMeta(metaOf(value.input))&&validSelection(selectionOf(value.input)),'La solicitud guardada no es válida.');
 let previous=null;
 if(value.kind==='create'){requireValue(value.expected_project_revision===0&&value.previous===null,'La revisión de alta no es válida.');}
 else {
  const p=value.previous,nullable=v=>v===null||id(v);
  requireValue(value.kind==='update'&&rev(value.expected_project_revision)&&value.expected_project_revision<MAX_REVISION&&exact(p,['raw_client_id','raw_contact_id','canonical_client_id','canonical_person_id','title','status','development_route','disposition','created_at']),'La revisión del proyecto no es válida.');
  requireValue(nullable(p.raw_client_id)&&nullable(p.raw_contact_id)&&nullable(p.canonical_client_id)&&nullable(p.canonical_person_id)
   &&(p.raw_client_id===null)===(p.canonical_client_id===null)&&(p.raw_contact_id===null)===(p.canonical_person_id===null)
   &&(p.raw_client_id!==null||p.raw_contact_id===null)&&typeof p.title==='string'&&p.title.length>0&&p.status==='active'
   &&[null,'shovel_ready','from_scratch'].includes(p.development_route)&&['undecided','sell','retain'].includes(p.disposition)&&stamp(p.created_at),'La referencia histórica de la solicitud no es válida.');
  previous={...p};
 }
 const unassigned=selectionFields.every(key=>value.input[key]===null);
 if(unassigned)requireValue(value.kind==='update'&&previous!==null&&value.expected_raw_client_id===null
  &&['raw_client_id','raw_contact_id','canonical_client_id','canonical_person_id'].every(key=>previous[key]===null),'La selección sin cliente solo conserva un proyecto existente sin asignación.');
 else requireValue(id(value.expected_raw_client_id),'Falta el cliente original de la selección.');
 if(value.input.raw_contact_id===null)requireValue(value.expected_raw_client_id===(previous&&previous.canonical_client_id===value.input.canonical_client_id?previous.raw_client_id:value.input.canonical_client_id),'El cliente histórico de la solicitud no coincide.');
 const decoded=freeze({...value,previous,input:{...value.input}});intents.add(decoded);return decoded;
}
function checkIntent(intent){requireValue(intents.has(intent),'Falta la solicitud inmutable validada.');return intent;}
/** Pre-dispatch check only. Do not use this to rebase a previously dispatched
 * request: after an uncertain write, obtain a server receipt/readback instead.
 */
export function assertCanonicalProjectIntentCurrent(projection,intent,project=null){
 const c=context(projection);checkIntent(intent);
 requireValue(projection.owner_id===intent.owner_id,'La sesión de la solicitud cambió.');
 const client=c.clientById.get(intent.input.canonical_client_id),person=intent.input.canonical_person_id===null?null:c.personById.get(intent.input.canonical_person_id);
 const unassigned=selectionFields.every(key=>intent.input[key]===null);
 if(unassigned)requireValue(intent.kind==='update'&&intent.expected_raw_client_id===null,'La selección sin cliente solo conserva un proyecto existente.');
 else requireValue(client&&client.revision===intent.input.expected_client_revision&&(intent.input.canonical_person_id===null?intent.input.expected_person_revision===null&&intent.input.raw_contact_id===null:person&&person.revision===intent.input.expected_person_revision&&(c.grouped.get(pairKey(client.id,person.id))||[]).some(row=>row.id===intent.input.raw_contact_id&&row.client_id===intent.expected_raw_client_id)),'El cliente, contacto o vínculo cambió. Revisa la selección.');
 if(intent.kind==='create'){requireValue(project===null&&!c.projectsById.has(intent.project_id),'La referencia del proyecto ya existe. Consulta el resultado.');return true;}
 const current=verifyCoreProject(c,project);
 requireValue(current.id===intent.project_id&&current.revision===intent.expected_project_revision&&current.client_id===intent.previous.raw_client_id&&current.contact_id===intent.previous.raw_contact_id&&current.canonical_client_id===intent.previous.canonical_client_id&&current.canonical_person_id===intent.previous.canonical_person_id&&current.title===intent.previous.title&&current.status===intent.previous.status&&sameNullable(project.development_route,intent.previous.development_route)&&project.disposition===intent.previous.disposition&&sameStamp(project.created_at,intent.previous.created_at),'El proyecto cambió. Revisa antes de continuar.');
 return true;
}
/** Exact confirmed RPC wire contract from the private backend source review.
 * No raw client ID is accepted from the picker or sent as a free parameter.
 */
export function canonicalProjectWireArgs(intent){
 checkIntent(intent);
 return freeze({p_request_id:intent.request_id,p_project_id:intent.project_id,p_expected_revision:intent.expected_project_revision,p_input:metaOf(intent.input),p_selection:selectionOf(intent.input)});
}
function expectedRawWithoutContact(intent){
 const previous=intent.previous,selected=intent.input;
 return previous&&previous.canonical_client_id===selected.canonical_client_id?previous.raw_client_id:selected.canonical_client_id;
}
export function validateCanonicalProjectReceipt(value,intent){
 checkIntent(intent);
 requireValue(exact(value,['schema_version','owner_id','request_id','project_id','operation','expected_revision','selection','record','changed'])&&value.schema_version===2&&value.owner_id===intent.owner_id&&value.request_id===intent.request_id&&value.project_id===intent.project_id&&value.operation===intent.kind&&value.expected_revision===intent.expected_project_revision&&typeof value.changed==='boolean','No se pudo confirmar el recibo del proyecto.');
 const selected=selectionOf(intent.input),meta=metaOf(intent.input),sel=value.selection,row=value.record,previous=intent.previous;
 requireValue(exact(sel,[...selectionFields,'raw_client_id'])&&selectionFields.every(key=>sel[key]===selected[key])&&sel.raw_client_id===intent.expected_raw_client_id,'La selección recibida no corresponde a la solicitud.');
 requireValue(exact(row,['id','title','status','development_route','disposition','client_id','contact_id','revision','created_at','canonical_client_id','canonical_person_id'])&&row.id===intent.project_id&&row.status==='active'&&stamp(row.created_at)&&rev(row.revision)&&metadataFields.every(key=>row[key]===meta[key])&&row.client_id===sel.raw_client_id&&row.contact_id===selected.raw_contact_id&&row.canonical_client_id===selected.canonical_client_id&&row.canonical_person_id===selected.canonical_person_id,'El registro recibido no coincide con el proyecto solicitado.');
 if(selected.raw_contact_id===null)requireValue(sel.raw_client_id===expectedRawWithoutContact(intent),'La confirmación cambió el cliente histórico sin selección explícita.');
 if(previous)requireValue(sameStamp(row.created_at,previous.created_at),'La confirmación cambió la identidad del proyecto.');
 if(intent.kind==='create')requireValue(value.changed&&row.revision===1,'No se confirmó la revisión inicial del proyecto.');
 else if(value.changed)requireValue(row.revision===intent.expected_project_revision+1,'No se confirmó la revisión guardada.');
 else requireValue(row.revision===intent.expected_project_revision&&row.client_id===previous.raw_client_id&&row.contact_id===previous.raw_contact_id&&metadataFields.every(key=>row[key]===previous[key]),'No se puede confirmar un guardado sin cambios.');
 const receipt=freeze({...value,selection:{...sel},record:{...row}});receipts.add(receipt);return receipt;
}
export function validateCanonicalProjectRequestStatus(value,intent){
 checkIntent(intent);
 requireValue(exact(value,['schema_version','owner_id','request_id','found','result'])&&value.schema_version===2&&value.owner_id===intent.owner_id&&value.request_id===intent.request_id&&typeof value.found==='boolean'&&(value.found||value.result===null),'No se pudo confirmar el estado de la solicitud.');
 return freeze({...value,result:value.found?validateCanonicalProjectReceipt(value.result,intent):null});
}
/** Readback proof. Exact receipt plus exact canonical/raw read is confirmed;
 * without receipt state_matches is objective state, not proof of execution.
 * Absence or unchanged predecessor never proves failure.
 */
export function classifyCanonicalProjectReadback(projection,intent,coreProject,receipt=null){
 const c=context(projection);checkIntent(intent);
 requireValue(projection.owner_id===intent.owner_id,'La sesión de la solicitud cambió.');
 if(receipt!==null){requireValue(receipts.has(receipt),'Falta el recibo validado de esta solicitud.');receipt=validateCanonicalProjectReceipt(receipt,intent);}
 if(!coreProject)return 'unknown';
 let known;try{known=verifyCoreProject(c,coreProject);}catch{return 'unknown';}
 if(known.id!==intent.project_id)return 'unknown';
 const baseline=receipt?receipt.record.revision:intent.expected_project_revision+1;
 if(known.revision<baseline)return 'unknown';
 if(known.revision>baseline)return 'later_revision';
 const selected=intent.input;
 if(known.status!=='active'||known.title!==selected.title||!sameNullable(coreProject.development_route,selected.development_route)||coreProject.disposition!==selected.disposition||known.canonical_client_id!==selected.canonical_client_id||known.canonical_person_id!==selected.canonical_person_id||known.contact_id!==selected.raw_contact_id)return 'unknown';
 if(selected.raw_contact_id!==null){const link=c.rawContactsById.get(selected.raw_contact_id);if(!link||known.client_id!==link.client_id)return 'unknown';}
 else if(known.client_id!==expectedRawWithoutContact(intent))return 'unknown';
 if(receipt&&(known.revision!==receipt.record.revision||known.client_id!==receipt.record.client_id||known.contact_id!==receipt.record.contact_id||!sameStamp(coreProject.created_at,receipt.record.created_at)))return 'unknown';
 return receipt?'confirmed':'state_matches';
}
