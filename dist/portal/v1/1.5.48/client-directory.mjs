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
export function renderClientDirectory({document,status='idle',clients=[],contacts=[],projects=[],view={},busy=false,pending=false,message='',onView,onOpen,onEdit,onDraft,onSave,onCancel,onReload,onRetry,onCreateClient,onCreateContact,onOpenProject}={}){
 if(!document?.createElement)throw TypeError('Falta el documento del directorio.');
 const prefix='ucd-'+(++sequence),ready=status==='ready',locked=busy||pending||!ready;
 const el=(tag,props={},...children)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const button=(caption,action,{primary=false,disabled=false,key}={})=>{const n=el('button',{type:'button',class:primary?'ucd-primary':'ucd-secondary',text:caption,disabled:locked||disabled||typeof action!=='function'});if(key)n.setAttribute('data-client-directory-action',key);n.addEventListener('click',()=>{if(!n.disabled)action();});return n;};
 const value=v=>text(v)||'—';
 const all=ready?sorted(unique(clients)):[],people=ready?sorted(unique(contacts)):[],jobs=ready?unique(projects):[];
 const root=el('section',{class:'unara-client-directory','aria-label':'Clientes','aria-busy':busy||status==='loading'?'true':'false'});
 const edit=object(view.editing)?view.editing:null,selected=all.find(r=>r.id===view.selectedClientId)||null,tab=tabs.some(t=>t[0]===view.tab)?view.tab:'details';
 const personRows=client=>people.filter(p=>p.client_id===client.id),projectRows=client=>jobs.filter(p=>p.client_id===client.id);
 const blockEdit=Boolean(edit);
 const reload=el('button',{type:'button',class:'ucd-secondary',text:'Refresh',disabled:busy||status==='loading'||typeof onReload!=='function'});reload.addEventListener('click',()=>{if(!reload.disabled)onReload();});
 const header=el('header',{class:'ucd-heading'},el('div',{},el('h1',{text:selected?label(selected):'Clientes',tabIndex:-1}),el('p',{class:'ucd-muted',text:selected?'Client · persona o entidad contratante':'Directorio UNARA · clientes y personas de contacto'})),el('div',{class:'ucd-actions'},reload,button('New client',onCreateClient,{primary:true,disabled:blockEdit,key:'create-client'})));
 if(pending&&typeof onRetry==='function'){const retry=el('button',{type:'button',class:'ucd-secondary',text:'Retry pending save',disabled:busy||status==='loading'});retry.addEventListener('click',()=>{if(!retry.disabled)onRetry();});header.lastElementChild.append(retry);}root.append(header);if(message)root.append(el('p',{class:'ucd-message',role:'status',text:message}));
 if(!ready){root.append(el('p',{class:'ucd-muted',role:status==='error'?'alert':'status',text:status==='error'?'No se pudo confirmar el directorio. Vuelve a consultar.':status==='loading'?'Consultando clientes…':'El directorio todavía no está disponible.'}));return root;}
 const table=(columns,rows,description)=>el('div',{class:'ucd-table-wrap',tabIndex:0,role:'region','aria-label':description},el('table',{class:'ucd-table'},el('thead',{},el('tr',{},columns.map(c=>el('th',{scope:'col',text:c})))),el('tbody',{},rows)));
 const empty=message=>el('p',{class:'ucd-empty',text:message});
 const td=(child)=>child?.nodeType?el('td',{},child):el('td',{text:value(child)});
 if(!selected&&(edit||id(view.selectedClientId))){
  root.append(el('p',{class:'ucd-message',role:'alert',text:'El cliente ya no está disponible en esta lectura. Revisa el directorio.'}),edit?button('Cancel',onCancel,{key:'cancel-edit'}):button('All clients',typeof onOpen==='function'?()=>onOpen(null):undefined,{key:'all-clients'}));return root;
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
 if(edit){
  const stale=!editingRow||!revision(edit.expectedRevision)||edit.expectedRevision!==editingRow.revision||!active(editingRow),canSave=!stale&&!locked&&typeof onSave==='function',isClient=edit.type==='client';
  if(!editingRow){root.append(el('p',{role:'alert',class:'ucd-message',text:'El registro ya no está disponible. Descarta la edición y actualiza.'}),button('Cancel',onCancel,{key:'cancel-edit'}));return root;}
  const working=editDraft(edit.type,editingRow);if(object(view.draft))for(const k of Object.keys(working))if(typeof view.draft[k]==='string')working[k]=view.draft[k];
  const form=el('form',{class:'ucd-card ucd-form'});form.noValidate=true;
  const feedback=el('p',{role:'alert',class:'ucd-message',hidden:true}),fields=el('div',{class:'ucd-fields'});
  function remember(){feedback.hidden=true;onDraft?.({...working});}
  function field(key,title,{type='text',max=240,required=false,choices}={}){const uid=prefix+'-'+key,n=choices?el('select',{id:uid,disabled:locked||stale},choices.map(([v,l])=>el('option',{value:v,text:l}))):el('input',{id:uid,type,maxLength:max,required,disabled:locked||stale});n.value=working[key];n.setAttribute('data-client-directory-field',key);for(const event of ['input','change'])n.addEventListener(event,()=>{if(locked||stale)return;working[key]=n.value;remember();});return el('label',{htmlFor:uid},el('span',{text:title}),n);}
  form.append(el('h2',{text:isClient?'Edit client details':'Edit contact person'}),el('p',{class:'ucd-muted',text:isClient?'Actualiza los datos de la persona o entidad contratante.':'Actualiza esta persona dentro de '+label(selected)+'. Su cliente no cambia.'}));
  if(stale)form.append(el('p',{class:'ucd-message',role:'alert',text:'La revisión cambió. Descarta el borrador y recupera el registro vigente antes de guardar.'}));
  if(isClient)fields.append(field('kind','Client type',{choices:Object.entries(types),required:true}));
  fields.append(field('display_name',isClient?'Full name / Entity name *':'Full name *',{required:true}),field('email',isClient?'Email *':'Email · optional',{type:'email',max:254,required:isClient}),renderClientPhone({document,prefix:prefix+'-phone',target:working,required:isClient,disabled:locked||stale,onDraft:remember}));
  fields.append(isClient?field('address','Address · optional',{max:500}):field('role_label','Role / relationship · optional',{max:120}));
  const save=el('button',{type:'submit',class:'ucd-primary',text:'Save changes',disabled:!canSave});save.setAttribute('data-client-directory-action','save-edit');
  form.addEventListener('submit',async event=>{event.preventDefault();if(!canSave||save.disabled)return;try{const values=saveValues(edit.type,working,editingRow);save.disabled=true;await onSave({type:edit.type,id:edit.id,expectedRevision:edit.expectedRevision,values});}catch(error){feedback.textContent=error.message||'Revisa los datos.';feedback.hidden=false;if(root.isConnected&&canSave)save.disabled=false;}});
  form.append(fields,feedback,el('div',{class:'ucd-actions'},button('Cancel',onCancel,{key:'cancel-edit'}),save));root.append(form);return root;
 }
 if(tab==='details'){
  const pairs=[['Client type',types[selected.kind]],['Full name / Entity name',selected.display_name],['Email',selected.email],['Mobile phone',selected.phone],['Address',selected.address]];if(statusText(selected))pairs.push(['Status',statusText(selected)]);
  root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:'Client details'}),button('Edit',typeof onEdit==='function'?()=>startEdit('client',selected):undefined,{disabled:!active(selected)||!revision(selected.revision),key:'edit-client'})),el('dl',{class:'ucd-facts'},pairs.flatMap(([k,v])=>[el('dt',{text:k}),el('dd',{text:value(v)})])),el('p',{class:'ucd-muted',text:'La ficha identifica al contratante; no concede acceso al portal ni determina quién debe firmar cada contrato.'})));
 }else if(tab==='contacts'){
  const rows=personRows(selected),linked=projectRows(selected);
  root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:'Contact persons'}),button('Add contact',typeof onCreateContact==='function'?()=>onCreateContact(selected.id):undefined,{primary:true,disabled:!active(selected),key:'add-contact'})),el('p',{class:'ucd-muted',text:'Personas vinculadas a este cliente. Elige los firmantes expresamente al preparar cada contrato.'}),rows.length?table(['Name','Role / relationship','Email','Mobile phone','Projects as contact','Actions'],rows.map(p=>el('tr',{},td(label(p)),td(p.role_label),td(p.email),td(p.phone),td(String(linked.filter(j=>j.contact_id===p.id).length)),td(button('Edit',typeof onEdit==='function'?()=>startEdit('contact',p):undefined,{disabled:!active(selected)||!active(p)||!revision(p.revision),key:'edit-contact-'+p.id})))),'Contact persons'):empty('No contact persons registered.')));
 }else{
  const rows=projectRows(selected).sort((a,b)=>text(a.title).localeCompare(text(b.title),'es')||a.id.localeCompare(b.id));
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Projects'}),rows.length?table(['Project','Contact person','Status'],rows.map(p=>{const contact=personRows(selected).find(c=>c.id===p.contact_id),contactLabel=contact?label(contact):p.contact_id?'Contacto no disponible':selected.kind==='individual'?'El cliente':'Sin contacto asignado';return el('tr',{},td(button(text(p.title)||'Unnamed project',typeof onOpenProject==='function'?()=>onOpenProject(p.id):undefined,{disabled:!active(p),key:'open-project-'+p.id})),td(contactLabel),td(statusText(p)));}),'Client projects'):empty('No projects linked to this client.')));
 }
 return root;
}
