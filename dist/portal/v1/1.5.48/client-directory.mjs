import {contactRoleChoices,normalizeContactRole,contactDetailsComplete} from '../1.5.47/contact-fields.mjs';
import {renderClientPhone,phoneDraftValues} from '../1.5.47/phone-input.mjs';
import {normalizeDirectoryInput} from './client-directory-data.mjs';
// Authorized snapshots only. No queries, identities, account grants or signing actions.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=v=>typeof v==='string'&&UUID.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'?v:'';
const fold=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const types={individual:'Individual',business:'Business entity'};
const tabs=[['details','Client details'],['contacts','Contact persons'],['projects','Projects']];
const label=r=>text(r?.display_name)||'Unnamed';
const statusText=r=>r?.status==='archived'||r?.active===false?'Archived':r?.status==='active'||r?.active===true?'Active':'';
const active=r=>statusText(r)!=='Archived';
const revision=v=>Number.isSafeInteger(v)&&v>=1&&v<2147483646;
const sorted=rows=>[...rows].sort((a,b)=>label(a).localeCompare(label(b),'es')||a.id.localeCompare(b.id));
let sequence=0;
function unique(rows){const map=new Map(),dupes=new Set();for(const r of Array.isArray(rows)?rows:[]){if(!object(r)||!id(r.id))continue;if(map.has(r.id))dupes.add(r.id);map.set(r.id,r);}for(const key of dupes)map.delete(key);return [...map.values()];}
function editDraft(type,row){const keys=type==='client'?['display_name','kind','email','phone','address']:['display_name','email','phone','role_label'];const values=Object.fromEntries(keys.map(k=>[k,text(row?.[k])]));return {...values,...phoneDraftValues(values)};}
function saveValues(type,draft,initial){return normalizeDirectoryInput(type,draft,initial);}
export function renderClientDirectory({document,status='idle',clients=[],contacts=[],people=[],projects=[],view={},busy=false,pending=false,message='',onView,onOpen,onEdit,onDraft,onSave,onCancel,onReload,onRetry,onCreateClient,onCreateContact,onLinkContact,onOpenProject}={}){
 if(!document?.createElement)throw TypeError('Falta el documento del directorio.');
 const prefix='ucd-'+(++sequence),ready=status==='ready',locked=busy||pending||!ready;
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const button=(caption,action,{primary=false,disabled=false,key}={})=>{const n=el('button',{type:'button',class:primary?'ucd-primary':'ucd-secondary',text:caption,disabled:locked||disabled||typeof action!=='function'});if(key)n.setAttribute('data-client-directory-action',key);n.addEventListener('click',()=>{if(!n.disabled)action();});return n;};
 const value=v=>text(v)||'—';
 const all=ready?sorted(unique(clients)):[],associations=ready?sorted(unique(contacts)):[],knownPeople=ready?sorted(unique(people)):[],jobs=ready?unique(projects):[];
 const root=el('section',{class:'unara-client-directory','aria-label':'Clientes','aria-busy':busy||status==='loading'?'true':'false'});
 const edit=object(view.editing)?view.editing:null,selected=all.find(r=>r.id===view.selectedClientId)||null,tab=tabs.some(t=>t[0]===view.tab)?view.tab:'details';
 const personRows=client=>associations.filter(p=>p.client_id===client.id),projectRows=client=>jobs.filter(p=>p.client_id===client.id);
 const sharedCount=personId=>id(personId)?new Set(associations.filter(c=>c.person_id===personId&&id(c.client_id)).map(c=>c.client_id)).size:0;
 const linkedClientNames=personId=>[...new Set(associations.filter(c=>c.person_id===personId).map(c=>c.client_id))].map(clientId=>all.find(c=>c.id===clientId)?.display_name).filter(Boolean);
 const linking=view.linking===true&&!edit,blockEdit=Boolean(edit)||linking;
 const cancelLink=typeof onView==='function'?()=>onView({linking:false,linkDraft:{personId:null,role_label:''}}):undefined;
 const reload=el('button',{type:'button',class:'ucd-secondary',text:'Refresh',disabled:busy||status==='loading'||typeof onReload!=='function'});reload.addEventListener('click',()=>{if(!reload.disabled)onReload();});
 const header=el('header',{class:'ucd-heading'},el('div',{},el('h1',{text:selected?label(selected):'Clientes',tabIndex:-1}),el('p',{class:'ucd-muted',text:selected?'Client · persona o entidad contratante':'Directorio UNARA · clientes y personas de contacto'})),el('div',{class:'ucd-actions'},reload,button('New client',onCreateClient,{primary:true,disabled:blockEdit,key:'create-client'})));
 if(pending&&typeof onRetry==='function'){const retry=el('button',{type:'button',class:'ucd-secondary',text:'Retry pending save',disabled:busy||status==='loading'});retry.addEventListener('click',()=>{if(!retry.disabled)onRetry();});header.lastElementChild.append(retry);}root.append(header);if(message)root.append(el('p',{class:'ucd-message',role:'status',text:message}));
 if(!ready){root.append(el('p',{class:'ucd-muted',role:status==='error'?'alert':'status',text:status==='error'?'No se pudo confirmar el directorio. Vuelve a consultar.':status==='loading'?'Consultando clientes…':'El directorio todavía no está disponible.'}));return root;}
 const table=(columns,rows,description)=>el('div',{class:'ucd-table-wrap',tabIndex:0,role:'region','aria-label':description},el('table',{class:'ucd-table'},el('thead',{},el('tr',{},columns.map(c=>el('th',{scope:'col',text:c})))),el('tbody',{},rows)));
 const empty=message=>el('p',{class:'ucd-empty',text:message});
 const td=(child)=>child?.nodeType?el('td',{},child):el('td',{text:value(child)});
 if(!selected&&(edit||linking||id(view.selectedClientId))){
  root.append(el('p',{class:'ucd-message',role:'alert',text:'El cliente ya no está disponible en esta lectura. Revisa el directorio.'}),edit?button('Cancel',onCancel,{key:'cancel-edit'}):linking?button('Cancel',cancelLink,{key:'cancel-link'}):button('All clients',typeof onOpen==='function'?()=>onOpen(null):undefined,{key:'all-clients'}));return root;
 }
 if(!selected){
  const query=el('input',{type:'search',id:prefix+'-query',value:text(view.query),placeholder:'Name, email or phone',disabled:locked,autocomplete:'off'});query.setAttribute('data-client-directory-field','query');
  const kind=el('select',{id:prefix+'-kind',disabled:locked},[['all','All clients'],...Object.entries(types)].map(([v,l])=>el('option',{value:v,text:l})));kind.value=Object.hasOwn(types,view.kind)?view.kind:'all';kind.setAttribute('data-client-directory-field','kind');
  const body=el('div',{}),count=el('p',{class:'ucd-muted','aria-live':'polite'});
  function show(){const terms=fold(query.value).split(/\s+/).filter(Boolean),result=all.filter(c=>(kind.value==='all'||c.kind===kind.value)&&terms.every(t=>fold([label(c),c.email,c.phone].join(' ')).includes(t)));count.textContent=result.length+' clients';const states=result.some(c=>statusText(c));body.replaceChildren(result.length?table(['Client','Type','Email','Mobile phone','Contacts','Projects',...(states?['Status']:[])],result.map(c=>el('tr',{},td(button(label(c),typeof onOpen==='function'?()=>onOpen(c.id):undefined,{key:'open-'+c.id})),td(types[c.kind]||''),td(c.email),td(c.phone),td(String(personRows(c).length)),td(String(projectRows(c).length)),...(states?[td(statusText(c))]:[]))),'Client directory'):empty(all.length?'No matching clients.':'No clients registered.'));}
  query.addEventListener('input',()=>{show();onView?.({query:query.value});});kind.addEventListener('change',()=>{show();onView?.({kind:kind.value});});
  root.append(el('div',{class:'ucd-filters'},el('label',{htmlFor:query.id},el('span',{text:'Search'}),query),el('label',{htmlFor:kind.id},el('span',{text:'Client type'}),kind)),count,body);show();return root;
 }
 root.append(button('All clients',typeof onOpen==='function'?()=>onOpen(null):undefined,{disabled:blockEdit,key:'all-clients'}));
 const nav=el('nav',{class:'ucd-tabs','aria-label':'Client profile'});
 for(const [key,caption] of tabs){const b=button(caption,typeof onView==='function'?()=>onView({tab:key}):undefined,{disabled:blockEdit,key:'tab-'+key});b.setAttribute('aria-current',key===tab?'page':'false');nav.append(b);}root.append(nav);
 const startEdit=(type,row)=>{if(!locked&&!blockEdit&&active(row)&&revision(row.revision)&&typeof onEdit==='function')onEdit({type,id:row.id,expectedRevision:row.revision},editDraft(type,row));};
 const editingRow=edit?.type==='client'&&edit.id===selected.id?selected:edit?.type==='contact'?personRows(selected).find(p=>p.id===edit.id):null;
 if(linking){
  const associated=new Set(personRows(selected).map(c=>c.person_id)),available=knownPeople.filter(p=>!associated.has(p.id)&&revision(p.revision));
  const draft=object(view.linkDraft)?view.linkDraft:{};
  let chosenId=available.some(p=>p.id===draft.personId)?draft.personId:null,submitted=false;
  const enabled=!locked&&active(selected)&&typeof onLinkContact==='function';
  const section=el('form',{class:'ucd-card ucd-link-form'});section.noValidate=true;
  const search=el('input',{id:prefix+'-link-search',type:'search',placeholder:'Name, email or phone',disabled:!enabled,autocomplete:'off'});
  const choice=el('select',{id:prefix+'-link-person',disabled:!enabled||!available.length});
  const role=el('select',{id:prefix+'-link-role',disabled:!enabled},contactRoleChoices().map(([value,label])=>el('option',{value,text:label})));role.value=text(draft.role_label);
  const details=el('div',{class:'ucd-link-summary','aria-live':'polite'}),count=el('p',{class:'ucd-muted','aria-live':'polite'}),feedback=el('p',{class:'ucd-message',role:'alert',hidden:true});
  const save=el('button',{type:'submit',class:'ucd-primary',text:'Link contact',disabled:true});save.setAttribute('data-client-directory-action','save-link');
  const chosen=()=>available.find(p=>p.id===chosenId)||null;
  function remember(){if(!enabled)return;feedback.hidden=true;onView?.({linkDraft:{personId:chosenId,role_label:role.value}});}
  function update(){
   const person=chosen();
   if(person){details.replaceChildren(el('strong',{text:label(person)}),el('span',{text:value(person.email)}),el('span',{text:value(person.phone)}),el('small',{class:'ucd-muted',text:linkedClientNames(person.id).length?'Linked clients: '+linkedClientNames(person.id).join(' · '):'No clients linked yet'}));}
   else details.replaceChildren(el('span',{class:'ucd-muted',text:'Select the person to link.'}));
   if(person&&!contactDetailsComplete(person))details.append(el('p',{class:'ucd-message',role:'note',text:'Completa el correo y el celular de esta persona antes de vincularla.'}));
   save.disabled=!enabled||!person||!contactDetailsComplete(person)||submitted;
  }
  function filter(){
   const terms=fold(search.value).split(/\s+/).filter(Boolean),matches=available.filter(p=>terms.every(t=>fold([label(p),p.email,p.phone].join(' ')).includes(t)));
   const shown=chosen()&&!matches.some(p=>p.id===chosenId)?[chosen(),...matches]:matches;
   choice.replaceChildren(el('option',{value:'',text:'Select a contact person'}),...shown.map(p=>el('option',{value:p.id,text:label(p)+' · '+value(p.email)+' · '+value(p.phone)+(linkedClientNames(p.id).length?' · '+linkedClientNames(p.id).slice(0,2).join(' / '):'')})));
   choice.value=chosenId||'';count.textContent=matches.length+' available contact(s)';choice.disabled=!enabled||!shown.length;update();
  }
  search.addEventListener('input',filter);
  choice.addEventListener('change',()=>{if(!enabled)return;chosenId=available.some(p=>p.id===choice.value)?choice.value:null;remember();update();});
  role.addEventListener('change',remember);
  for(const node of [search,choice,role])node.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
  section.append(el('h2',{text:'Link existing contact'}),el('p',{class:'ucd-muted',text:'Vincula una persona ya registrada a '+label(selected)+'. El nombre, email y celular pertenecen a la persona; el cargo o relación corresponde a este cliente.'}),el('div',{class:'ucd-fields'},el('label',{htmlFor:search.id},el('span',{text:'Search contact persons'}),search),el('label',{htmlFor:choice.id},el('span',{text:'Existing contact person'}),choice)),count,details,el('label',{class:'ucd-link-role',htmlFor:role.id},el('span',{text:'Role / relationship for this client · optional'}),role),feedback,el('p',{class:'ucd-muted',text:'Este vínculo no concede acceso al portal, no asigna proyectos y no designa firmantes.'}),el('div',{class:'ucd-actions'},button('Cancel',cancelLink,{key:'cancel-link'}),save));
  section.addEventListener('submit',async event=>{
   event.preventDefault();const person=chosen();if(save.disabled||submitted||!enabled||!person)return;
   let roleLabel;try{roleLabel=normalizeContactRole(role.value);if(!contactDetailsComplete(person))throw Error('Completa el correo y el celular antes de vincular.');}catch(error){feedback.textContent=error.message;feedback.hidden=false;return;}
   submitted=true;save.disabled=true;try{await onLinkContact({personId:person.id,clientId:selected.id,expectedPersonRevision:person.revision,role_label:roleLabel});}catch(error){feedback.textContent=error.message||'No se pudo confirmar el vínculo.';feedback.hidden=false;submitted=false;if(root.isConnected)update();}
  });
  if(!available.length)section.append(empty('No hay personas disponibles que no estén ya vinculadas a este cliente.'));
  root.append(section);filter();return root;
 }
 if(edit){
  const stale=!editingRow||!revision(edit.expectedRevision)||edit.expectedRevision!==editingRow.revision||!active(editingRow),canSave=!stale&&!locked&&typeof onSave==='function',isClient=edit.type==='client';
  if(!editingRow){root.append(el('p',{role:'alert',class:'ucd-message',text:'El registro ya no está disponible. Descarta la edición y actualiza.'}),button('Cancel',onCancel,{key:'cancel-edit'}));return root;}
  const working=editDraft(edit.type,editingRow);if(object(view.draft))for(const k of Object.keys(working))if(typeof view.draft[k]==='string')working[k]=view.draft[k];
  const form=el('form',{class:'ucd-card ucd-form'});form.noValidate=true;
  const feedback=el('p',{role:'alert',class:'ucd-message',hidden:true}),fields=el('div',{class:'ucd-fields'});
  function remember(){feedback.hidden=true;onDraft?.({...working});}
  function field(key,title,{type='text',max=240,required=false,choices}={}){const uid=prefix+'-'+key,n=choices?el('select',{id:uid,disabled:locked||stale},choices.map(([v,l,disabled])=>el('option',{value:v,text:l,disabled:disabled===true}))):el('input',{id:uid,type,maxLength:max,required,disabled:locked||stale});n.required=required;n.setAttribute('aria-required',required?'true':'false');n.value=working[key];n.setAttribute('data-client-directory-field',key);for(const event of ['input','change'])n.addEventListener(event,()=>{if(locked||stale)return;working[key]=n.value;remember();});return el('label',{htmlFor:uid},el('span',{text:title}),n);}
  form.append(el('h2',{text:isClient?'Edit client details':'Edit contact person'}),el('p',{class:'ucd-muted',text:isClient?'Actualiza los datos de la persona o entidad contratante.':'Edita el vínculo de esta persona con '+label(selected)+'. El cliente vinculado no cambia.'}));
  if(!isClient){const n=sharedCount(editingRow.person_id);form.append(el('p',{class:'ucd-shared-notice',role:'note',text:(n?'Nombre, email y celular se actualizan para '+String(n)+' cliente(s) vinculados a esta persona.':'Nombre, email y celular son datos compartidos de la persona.')+' Role / relationship sólo se actualiza para este cliente.'}));}
  if(stale)form.append(el('p',{class:'ucd-message',role:'alert',text:'La revisión cambió. Descarta el borrador y recupera el registro vigente antes de guardar.'}));
  if(isClient)fields.append(field('kind','Client type',{choices:Object.entries(types),required:true}));
  fields.append(field('display_name',isClient?'Full name / Entity name *':'Full name *',{required:true}),field('email','Email *',{type:'email',max:254,required:true}),renderClientPhone({document,prefix:prefix+'-phone',target:working,required:true,disabled:locked||stale,onDraft:remember}));
  fields.append(isClient?field('address','Address · optional',{max:500}):field('role_label','Role / relationship · optional',{choices:contactRoleChoices(editingRow.role_label)}));
  const save=el('button',{type:'submit',class:'ucd-primary',text:'Save changes',disabled:!canSave});save.setAttribute('data-client-directory-action','save-edit');
  form.addEventListener('submit',async event=>{event.preventDefault();if(!canSave||save.disabled)return;try{saveValues(edit.type,working,editingRow);save.disabled=true;await onSave({type:edit.type,id:edit.id,expectedRevision:edit.expectedRevision,values:{...working}});}catch(error){feedback.textContent=error.message||'Revisa los datos.';feedback.hidden=false;if(root.isConnected&&canSave)save.disabled=false;}});
  form.append(fields,feedback,el('div',{class:'ucd-actions'},button('Cancel',onCancel,{key:'cancel-edit'}),save));root.append(form);return root;
 }
 if(tab==='details'){
  const pairs=[['Client type',types[selected.kind]],['Full name / Entity name',selected.display_name],['Email',selected.email],['Mobile phone',selected.phone],['Address',selected.address]];if(statusText(selected))pairs.push(['Status',statusText(selected)]);
  root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:'Client details'}),button('Edit',typeof onEdit==='function'?()=>startEdit('client',selected):undefined,{disabled:!active(selected)||!revision(selected.revision),key:'edit-client'})),el('dl',{class:'ucd-facts'},pairs.flatMap(([k,v])=>[el('dt',{text:k}),el('dd',{text:value(v)})])),el('p',{class:'ucd-muted',text:'La ficha identifica al contratante; no concede acceso al portal ni determina quién debe firmar cada contrato.'})));
 }else if(tab==='contacts'){
  const rows=personRows(selected),linked=projectRows(selected);
  root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:'Contact persons'}),el('div',{class:'ucd-card-actions'},button('Add new contact',typeof onCreateContact==='function'?()=>onCreateContact(selected.id):undefined,{primary:true,disabled:!active(selected),key:'add-contact'}),button('Link existing contact',typeof onView==='function'&&typeof onLinkContact==='function'?()=>onView({linking:true,linkDraft:{personId:null,role_label:''}}):undefined,{disabled:!active(selected),key:'link-contact'}))),el('p',{class:'ucd-muted',text:'Personas vinculadas a este cliente. Una persona puede estar vinculada a varios clientes, con cargo distinto en cada uno. Elige los firmantes expresamente al preparar cada contrato.'}),rows.length?table(['Name','Role / relationship','Email','Mobile phone','Linked clients','Projects as contact','Actions'],rows.map(p=>el('tr',{},td(label(p)),td(p.role_label),td(p.email),td(p.phone),td(sharedCount(p.person_id)?String(sharedCount(p.person_id)):'—'),td(String(linked.filter(j=>j.contact_id===p.id).length)),td(button('Edit',typeof onEdit==='function'?()=>startEdit('contact',p):undefined,{disabled:!active(selected)||!active(p)||!revision(p.revision),key:'edit-contact-'+p.id})))),'Contact persons'):empty('No contact persons registered.')));
 }else{
  const rows=projectRows(selected).sort((a,b)=>text(a.title).localeCompare(text(b.title),'es')||a.id.localeCompare(b.id));
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Projects'}),rows.length?table(['Project','Contact person','Status'],rows.map(p=>{const contact=personRows(selected).find(c=>c.id===p.contact_id),contactLabel=contact?label(contact):p.contact_id?'Contacto no disponible':selected.kind==='individual'?'El cliente':'Sin contacto asignado';return el('tr',{},td(button(text(p.title)||'Unnamed project',typeof onOpenProject==='function'?()=>onOpenProject(p.id):undefined,{disabled:!active(p),key:'open-project-'+p.id})),td(contactLabel),td(statusText(p)));}),'Client projects'):empty('No projects linked to this client.')));
 }
 return root;
}
