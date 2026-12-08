import {renderClientPhone,normalizeClientPhone} from './phone-input.mjs';
import {contactRoleChoices,normalizeContactRole} from './contact-fields.mjs';
/** Authorized snapshot picker. Explicit callbacks only; no database, Auth,
 * invitation, or nested form. Mount safely inside the project form. */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid=value=>typeof value==='string'&&UUID.test(value);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'?value:'';
const fold=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const display=row=>text(row?.display_name)||text(row?.name)||'Sin nombre';
const active=row=>row?.status!=='archived'&&row?.active!==false;
const clientDefaults=()=>({display_name:'',kind:'individual',email:'',phone:'',address:'',phone_country:'',phone_custom_code:'',phone_national:''});
const contactDefaults=()=>({display_name:'',email:'',phone:'',role_label:'',phone_country:'',phone_custom_code:'',phone_national:''});
function uniqueRows(rows){const map=new Map(),duplicates=new Set();for(const row of Array.isArray(rows)?rows:[]){if(!object(row)||!uuid(row.id))continue;if(map.has(row.id))duplicates.add(row.id);map.set(row.id,row);}for(const key of duplicates)map.delete(key);return map;}
function draftFields(defaults,raw){return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,typeof raw?.[key]==='string'?raw[key]:value]));}
function clean(value,label,max,{required=false,email=false,phone=false}={}){
 const result=text(value).trim();
 if((required&&!result)||result.length>max||/[\u0000-\u001f\u007f]/.test(text(value)))throw Error('Revisa '+label+'.');
 if(result&&email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))throw Error('Escribe un correo válido.');
 if(result&&phone&&(!/^[+\d][\d\s()+.\-]*$/.test(result)||result.replace(/\D/g,'').length<5))throw Error('Escribe un teléfono válido.');
 return result;
}
let sequence=0;

export function renderClientPicker({document,clients=[],contacts=[],value={},busy=false,draft={},onChange,onCreateClient,onCreateContact,onDraft,message='',creationOnly=false,contactOnly=false,onCancelCreate,onStartCreateClient}={}){
 if(!document?.createElement)throw new TypeError('Falta el selector de cliente.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const [key,val]of Object.entries(props)){if(key==='text')node.textContent=String(val??'');else if(key==='class')node.className=val;else if(key in node)node[key]=val;else node.setAttribute(key,String(val));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const prefix='cp-'+(++sequence),knownClients=uniqueRows(clients),knownContacts=uniqueRows(contacts);
 let selected={client_id:uuid(value?.client_id)?value.client_id:null,contact_id:uuid(value?.contact_id)?value.contact_id:null},mode=creationOnly?'new_client':['select','new_client','new_contact'].includes(draft?.mode)?draft.mode:'select',query=text(draft?.query),clientDraft=draftFields(clientDefaults(),draft?.client),contactDraft=draftFields(contactDefaults(),draft?.contact),contactClientId=uuid(draft?.contactClientId)?draft.contactClientId:null,saving=false;
 if(contactClientId!==selected.client_id){contactDraft=contactDefaults();contactClientId=selected.client_id;if(mode==='new_contact')mode='select';}
 const root=el('section',{class:'unara-client-picker','aria-label':'Cliente y contacto del expediente','aria-busy':busy?'true':'false'});
 const heading=el('header',{class:'cp-heading'},el('p',{class:'cp-kicker',text:'Directorio UNARA'}),el('h2',{text:contactOnly?'Contact person':creationOnly?'Client details':'Cliente del proyecto'}),el('p',{class:'cp-muted',text:contactOnly?'La persona con quien coordinamos. El contacto queda vinculado a este cliente.':creationOnly?'Client es la persona o entidad que contrata. Después podrás agregar su Contact person.':'Selecciona un registro existente o crea uno nuevo antes de continuar.'}));
 const body=el('div',{class:'cp-body'}),feedback=el('p',{class:'cp-feedback',role:'alert',hidden:true});
 const blocked=()=>busy||saving;
 const snapshotDraft=()=>({query,mode,client:{...clientDraft},contact:{...contactDraft},contactClientId});
 const remember=()=>{if(!busy)onDraft?.(snapshotDraft());};
 const clearFeedback=()=>{feedback.hidden=true;feedback.textContent='';};
 const report=text=>{feedback.textContent=text;feedback.hidden=false;};
 function button(label,action,{className='cp-secondary',disabled=false}={}){const node=el('button',{type:'button',class:className,text:label,disabled:blocked()||disabled});node.addEventListener('click',()=>{if(!blocked()&&!node.disabled)action();});return node;}
 function setMode(next){mode=next;clearFeedback();remember();renderBody();}
 function selectClient(clientId){
  const client=knownClients.get(clientId);if(blocked()||typeof onChange!=='function'||!client||!active(client))return;
  if(selected.client_id===clientId){mode='select';remember();renderBody();return;}
  selected={client_id:clientId,contact_id:null};contactDraft=contactDefaults();contactClientId=clientId;mode='select';clearFeedback();remember();renderBody();onChange({...selected});
 }
 function selectContact(contactId){
  if(blocked()||typeof onChange!=='function'||!knownClients.has(selected.client_id))return;
  if(contactId!==null){const contact=knownContacts.get(contactId);if(!contact||contact.client_id!==selected.client_id||!active(contact))return;}
  selected={client_id:selected.client_id,contact_id:contactId};onChange({...selected});
 }
 function preventImplicitSubmit(input){input.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});}
 function details(row,{fallback=true}={}){const result=[text(row?.email),text(row?.phone)].filter(Boolean).join(' · ');return result||(fallback?'Sin correo o teléfono registrado':'');}
 function selectedCard(){
  const client=knownClients.get(selected.client_id);
  if(!client){if(selected.client_id)return el('div',{class:'cp-selected cp-unavailable'},el('strong',{text:'El cliente seleccionado no está disponible en esta lectura.'}),el('p',{class:'cp-muted',text:'No se ha sustituido automáticamente. Selecciona otro registro si corresponde.'}));return el('div',{class:'cp-selected cp-empty'},el('strong',{text:'Ningún cliente seleccionado'}),el('p',{class:'cp-muted',text:'Usa el buscador para seleccionar una persona o empresa.'}));}
  const card=el('div',{class:'cp-selected'},el('div',{class:'cp-selected-head'},el('div',{},el('p',{class:'cp-kicker',text:'Cliente seleccionado'}),el('strong',{text:display(client)}),el('p',{class:'cp-muted',text:details(client)})),el('span',{class:'cp-badge',text:client.kind==='business'?'Business entity':'Individual'})));
  if(!active(client))card.append(el('p',{class:'cp-muted',text:'Registro archivado. Puedes elegir otro cliente activo.'}));
  const available=[...knownContacts.values()].filter(row=>row.client_id===client.id&&active(row)).sort((a,b)=>display(a).localeCompare(display(b),'es')||a.id.localeCompare(b.id));
  const select=el('select',{id:prefix+'-contact',disabled:blocked()||typeof onChange!=='function'});
  select.append(el('option',{value:'',text:contactOnly&&client.kind==='individual'?'El cliente es la persona de contacto':'Sin contacto asignado'}));
  for(const row of available)select.append(el('option',{value:row.id,text:[display(row),text(row.role_label)||text(row.role),details(row,{fallback:false})].filter(Boolean).join(' · ')}));
  const contact=knownContacts.get(selected.contact_id),validContact=contact&&contact.client_id===client.id&&active(contact);
  select.value=validContact?contact.id:'';
  select.addEventListener('change',()=>selectContact(select.value||null));preventImplicitSubmit(select);
  const controls=el('div',{class:'cp-contact'},el('label',{htmlFor:select.id},el('span',{text:'Contact person · optional'}),select));
  if(typeof onCreateContact==='function'&&active(client))controls.append(button('+ Add contact',()=>setMode('new_contact'),{className:'cp-text-button'}));
  card.append(controls);
  if(selected.contact_id&&!validContact)card.append(el('p',{class:'cp-muted',role:'status',text:'El contacto seleccionado no está disponible para este cliente. Elige uno de la lista.'}));
  return card;
 }
 function searchPanel(){
  const input=el('input',{type:'search',id:prefix+'-search',value:query,placeholder:'Nombre, correo o teléfono',autocomplete:'off',disabled:blocked()});preventImplicitSubmit(input);
  const count=el('p',{class:'cp-count','aria-live':'polite'}),list=el('div',{class:'cp-results',role:'group','aria-label':'Resultados de clientes'});
  function results(){
   const tokens=fold(query).split(/\s+/).filter(Boolean),matches=[...knownClients.values()].filter(row=>active(row)&&tokens.every(token=>fold([display(row),text(row.email),text(row.phone)].join(' ')).includes(token))).sort((a,b)=>display(a).localeCompare(display(b),'es')||a.id.localeCompare(b.id)),shown=matches.slice(0,12);
   count.textContent=matches.length>shown.length?`Mostrando ${shown.length} de ${matches.length} coincidencias. Afina la búsqueda.`:`${matches.length} ${matches.length===1?'coincidencia':'coincidencias'}`;
   list.replaceChildren(...shown.map(row=>{
    const chosen=row.id===selected.client_id,node=button('',()=>selectClient(row.id),{className:'cp-result'+(chosen?' is-selected':''),disabled:typeof onChange!=='function'});node.dataset.clientId=row.id;node.setAttribute('aria-pressed',chosen?'true':'false');node.setAttribute('aria-label',`${display(row)} · ${details(row)} · Referencia ${row.id.slice(-8)}`);
    node.append(el('span',{},el('strong',{text:display(row)}),el('small',{text:details(row)})),el('span',{class:'cp-result-ref',text:chosen?'Seleccionado':'Ref. '+row.id.slice(-8)}));return node;
   }));
   if(!shown.length)list.append(el('p',{class:'cp-no-results',text:'No se encontraron clientes activos con esa búsqueda.'}));
  }
  input.addEventListener('input',()=>{query=input.value;clearFeedback();remember();results();});results();
  const panel=el('div',{class:'cp-search'},el('label',{htmlFor:input.id,class:'cp-search-label',text:'Buscar cliente existente'}),input,count,list);
  if(typeof onCreateClient==='function')panel.append(button('+ Crear cliente',()=>{remember();if(typeof onStartCreateClient==='function')onStartCreateClient();else setMode('new_client');},{className:'cp-primary'}));return panel;
 }
 function field(target,key,label,{type='text',max=240,options,required=false}={}){
  const input=options?el('select',{id:prefix+'-'+mode+'-'+key,disabled:blocked()},options.map(([value,label])=>el('option',{value,text:label}))):el('input',{type,id:prefix+'-'+mode+'-'+key,maxLength:max,disabled:blocked(),autocomplete:'off'});
  input.required=required;input.setAttribute('aria-required',required?'true':'false');input.value=target[key];preventImplicitSubmit(input);
  for(const event of ['input','change'])input.addEventListener(event,()=>{target[key]=input.value;clearFeedback();remember();});
  return el('label',{htmlFor:input.id},el('span',{text:label}),input);
 }
 async function create(kind){
  if(blocked())return;let payload;
  try{
   const fields=kind==='client'?clientDraft:contactDraft;
   payload={display_name:clean(fields.display_name,'el nombre',240,{required:true}),email:clean(fields.email,'el correo',254,{email:true,required:true}),phone:normalizeClientPhone(fields,{required:true})};
   if(kind==='client'){if(!['individual','business'].includes(fields.kind))throw Error('Selecciona el tipo de cliente.');payload.kind=fields.kind;payload.address=clean(fields.address,'la dirección',500);}
   else{if(!knownClients.has(selected.client_id)||!active(knownClients.get(selected.client_id)))throw Error('Selecciona un cliente activo antes de crear su contacto.');payload.role_label=normalizeContactRole(fields.role_label);}
  }catch(error){report(error.message);return;}
  if(kind==='client'&&typeof onCreateClient!=='function'||kind==='contact'&&typeof onCreateContact!=='function')return;
  remember();saving=true;root.setAttribute('aria-busy','true');clearFeedback();renderBody();
  try{if(kind==='client')await onCreateClient(payload);else await onCreateContact(selected.client_id,payload);}
  catch{report('No se pudo confirmar el guardado. Revisa el directorio antes de volver a guardar. Se conservaron los datos escritos.');}
  finally{saving=false;root.setAttribute('aria-busy',busy?'true':'false');renderBody();}
 }
 function creationPanel(kind){
  const isClient=kind==='client',target=isClient?clientDraft:contactDraft;
  const section=el('fieldset',{class:'cp-create',disabled:blocked()},el('legend',{text:isClient?'Client':'Contact person'}));
  section.append(el('p',{class:'cp-muted',text:isClient?'El registro no crea una cuenta de acceso ni envía una invitación.':'Contacto de '+display(knownClients.get(selected.client_id))}));
  const grid=el('div',{class:'cp-fields'});
  if(isClient)grid.append(field(target,'kind','Client type',{options:[['individual','Individual'],['business','Business entity']]}));
  grid.append(field(target,'display_name',isClient?'Full name / Entity name *':'Full name *',{required:true}));
  grid.append(field(target,'email','Email *',{type:'email',max:254,required:true}),renderClientPhone({document,prefix:prefix+'-'+kind+'-phone',target,required:true,disabled:blocked(),onDraft:()=>{clearFeedback();remember();}}));
  if(isClient)grid.append(field(target,'address','Address · optional',{max:500}));else grid.append(field(target,'role_label','Role / relationship · optional',{options:contactRoleChoices()}));
  if(!isClient)section.append(el('p',{class:'cp-muted',text:'El rol describe la relación con el cliente. Los permisos del portal se asignan por separado en Team.'}));
  section.append(grid,el('div',{class:'cp-actions'},button('Cancelar',()=>{if(creationOnly&&typeof onCancelCreate==='function')onCancelCreate();else setMode('select');}),button(isClient?'Guardar cliente':'Guardar contacto',()=>{void create(kind);},{className:'cp-primary'})));return section;
 }
 function renderBody(){
  if(mode==='new_client'&&typeof onCreateClient==='function'){body.replaceChildren(...(creationOnly?[]:[selectedCard()]),creationPanel('client'));return;}
  if(mode==='new_contact'&&typeof onCreateContact==='function'&&knownClients.has(selected.client_id)&&active(knownClients.get(selected.client_id))){body.replaceChildren(selectedCard(),creationPanel('contact'));return;}
  body.replaceChildren(selectedCard(),...(contactOnly?[]:[searchPanel()]));
 }
 root.append(heading);if(message)root.append(el('p',{class:'cp-message',role:'status',text:message}));root.append(feedback,body);renderBody();return root;
}
