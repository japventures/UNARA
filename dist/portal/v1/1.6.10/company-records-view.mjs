import {FIRMS} from '../1.3.0/model.mjs';
import {renderClientPhone} from '../1.5.47/phone-input.mjs';
import {CONTACT_ROLES} from '../1.5.47/contact-fields.mjs';

const firmName=key=>FIRMS[key]||'Empresa';
const asDate=value=>{try{return new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeZone:'America/Mexico_City'}).format(new Date(value));}catch{return 'Fecha por revisar';}};
const labelFor=(directory,kind,id)=>directory?.[kind==='client'?'clients':'people']?.find(r=>r.id===id)?.display_name||'Registro no disponible';
function logicalRows(rows=[]){const result=new Map();for(const row of rows){const key=row.access==='full'?row.canonical_id:row.id;if(!result.has(key)||row.id===key)result.set(key,row);}return [...result.values()];}

/** Pure renderer. All reads, writes, authorization and recovery belong to its controller. */
export function renderCompanyRecords({document,state,onTab,onQuery,onSelect,onNew,onEdit,onDraft,onCancel,onSaveProfile,onOpenLink,onEditRole,onLinkDraft,onSaveLink,onCancelLink,onRefresh,onStatus,onProjectSelect,onBack,onCheck,getRecordHref}={}){
 if(!document?.createElement)throw TypeError('Falta el documento del directorio.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=value;else if(key==='class')node.className=value;else if(key.startsWith('on'))node.addEventListener(key.slice(2),value);else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(text,action,{disabled=false,secondary=false,focus=''}={})=>{const node=el('button',{type:'button',text,disabled:disabled||typeof action!=='function',class:secondary?'crv-secondary':'crv-primary',...(focus?{'data-focus-key':focus}:{})});node.addEventListener('click',()=>{if(!node.disabled&&typeof action==='function')action();});return node;};
 const muted=text=>el('p',{class:'crv-muted',text});
 const box=(text,error=false)=>el('p',{class:'crv-message'+(error?' crv-error':''),role:error?'alert':'status',text});
 const field=(caption,node)=>el('label',{class:'crv-field'},el('span',{text:caption}),node);
 const input=(name,value,{type='text',required=false,maxLength=240,disabled=false}={})=>el('input',{name,type,value:value??'',required,maxLength,disabled,'data-focus-key':name});
 const busy=state.busy===true,blocked=busy||state.writeBlocked===true,navigationLocked=busy||state.navigationLocked===true||Boolean(state.editor)||Boolean(state.linkEditor)||Boolean(state.pending);
 const iconPaths={edit:'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z',archive:'M3 4h18v4H3z M5 8v12h14V8 M10 12h4',merge:'M6 3v4c0 3 6 3 6 6v8 M18 3v4c0 3-6 3-6 6 M9 18l3 3 3-3'};
 const iconButton=(label,action,{disabled=false,key=''}={})=>{const b=button('',action,{disabled,secondary:true,focus:key});b.classList.add('crm-record-icon-button');b.setAttribute('aria-label',label);b.title=label;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',iconPaths[key.split('-')[0]]||iconPaths.edit);svg.append(path);b.append(svg);return b;};
 const recordHref=(kind,id)=>{try{const value=getRecordHref?.(kind,id);if(typeof value!=='string'||!value)return null;const target=new URL(value,document.baseURI),base=new URL(document.baseURI);return ['http:','https:'].includes(target.protocol)&&target.origin===base.origin&&!target.hash?target.href:null;}catch{return null;}};
 const recordLink=(text,kind,id,focus='')=>{const href=recordHref(kind,id);if(!href){const b=button(text,()=>onSelect?.(kind,id),{secondary:true,disabled:navigationLocked||typeof onSelect!=='function',focus});b.classList.add('crm-record-link');return b;}const a=el('a',{href,text,class:'crm-record-link',...(focus?{'data-focus-key':focus}:{}),'aria-disabled':String(navigationLocked)});if(navigationLocked)a.tabIndex=-1;a.addEventListener('click',event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();if(!navigationLocked&&a.isConnected&&typeof onSelect==='function')onSelect(kind,id);});return a;};
 const manifest=state.manifest,canWrite=manifest?.clients_manage_write===true&&manifest.effective_permissions?.includes('clients.manage')&&!blocked;
 const crmPanel=state.panel!=='documents'&&state.panel!=='billing';const root=el('section',{class:'crv'+(crmPanel?' unara-client-directory ucd161 crv162 crm-record-layout crv610':''),'aria-busy':busy?'true':'false'});
 const title=state.panel==='documents'?'Archivos':state.panel==='billing'?'Billing':state.tab==='contacts'?'Contactos':'Clientes';
 const headerActions=el('div',{class:'ucd-actions'},button('Actualizar',onRefresh,{disabled:busy,secondary:true,focus:'refresh'}));if(crmPanel)headerActions.append(button(state.tab==='contacts'?'Nuevo contacto':'Nuevo cliente',()=>onNew?.(state.tab==='contacts'?'person':'client'),{disabled:!canWrite||Boolean(state.editor)||Boolean(state.linkEditor)||typeof onNew!=='function',focus:'new'}));if(crmPanel&&(state.selection||state.editor||state.linkEditor))headerActions.hidden=true;root.append(el('header',{class:'crv-header ucd-heading'},el('div',{},muted(firmName(state.firmKey)),el('h2',{text:title,tabIndex:-1,'data-focus-key':'heading'})),headerActions));
 if(state.message)root.append(box(state.message,state.status==='error'));
 if(state.pending){root.append(el('section',{class:'crv-recovery'},box('Hay un guardado pendiente de confirmación. Conservamos su referencia en esta pestaña.'),button('Consultar resultado',onStatus,{disabled:busy||!manifest?.crm_read,secondary:true,focus:'status'})));}
 if(state.storageFault)root.append(box('No se pudo conservar la referencia de guardado. Actualiza esta pestaña antes de hacer cambios.',true));
 if(state.status==='idle'||state.status==='loading'&&!state.directory&&!state.documents&&!state.billing){root.append(box('Consultando la información autorizada…'));return root;}
 if(!manifest){root.append(muted('Actualiza para comprobar el acceso a esta sección.'));return root;}

 if(state.panel==='documents'||state.panel==='billing'){
  const projects=state.projects||[],selected=projects.find(p=>p.id===state.projectId);
  const choose=el('select',{'aria-label':'Proyecto',disabled:busy,'data-focus-key':'project'});choose.append(el('option',{value:'',text:'Seleccionar proyecto'}));
  for(const p of projects)choose.append(el('option',{value:p.id,text:p.title}));choose.value=state.projectId||'';choose.addEventListener('change',()=>onProjectSelect?.(choose.value||null));
  root.append(field('Proyecto',choose));
  if(!state.projectId){root.append(muted('Selecciona un proyecto de esta empresa.'));return root;}
  if(selected)root.append(el('h3',{text:selected.title}));
  if(state.panel==='documents'){
   if(!manifest.documents_read){root.append(muted('La consulta de documentos no está habilitada para este acceso.'));return root;}
   if(!state.documents){root.append(muted('Actualiza para consultar los documentos de este proyecto.'));return root;}
   if(!state.documents.documents.length){root.append(muted('No hay documentos disponibles en este alcance.'));return root;}
   const table=el('table',{class:'crv-table'},el('thead',{},el('tr',{},['Documento','Archivo','Fecha','Visibilidad'].map(text=>el('th',{scope:'col',text}))))),body=el('tbody');
   for(const d of state.documents.documents)body.append(el('tr',{},el('td',{text:d.title}),el('td',{},el('span',{text:d.file_name}),muted(d.media_type||'Tipo sin especificar')),el('td',{text:asDate(d.created_at)}),el('td',{text:d.shared_with_client?'Compartido con el cliente':'Interno'})));
   table.append(body);root.append(el('div',{class:'crv-scroll'},table),muted('Consulta de metadatos.'));return root;
  }
  if(state.firmKey!=='vision_accounts'||!manifest.billing_read){root.append(muted('Billing no está habilitado en este alcance.'));return root;}
  if(!state.billing){root.append(muted('Actualiza para consultar los registros manuales del proyecto.'));return root;}
  root.append(muted('Registros manuales de Vision Accounts.'));
  const labels={unknown:'Unknown',pending:'Pending',paid:'Paid'};
  if(!state.billing.billing.length)root.append(muted('No hay registros manuales disponibles para este proyecto.'));
  for(const b of state.billing.billing)root.append(el('article',{class:'crv-card'},el('h3',{text:labels[b.status]||b.status}),el('dl',{},el('dt',{text:'Invoice reference'}),el('dd',{text:b.invoice_reference||'Sin referencia'}),el('dt',{text:'Notes'}),el('dd',{text:b.notes||'Sin notas'}),el('dt',{text:'Updated'}),el('dd',{text:asDate(b.updated_at)})),muted('Fuente: captura manual.')));
  return root;
 }

 const tabs=el('nav',{class:'crv-tabs ucd-tabs unara-menu2 ucd161-folders','aria-label':'Clientes y contactos','data-menu2':'clients'});
 for(const[key,label]of [['clients','Clientes'],['contacts','Contactos']]){const tab=button(label,()=>onTab?.(key),{secondary:true,disabled:navigationLocked,focus:'tab-'+key});tab.prepend(el('span',{class:'ucd161-folder','aria-hidden':'true'}));tab.setAttribute('aria-current',state.tab===key?'page':'false');tabs.append(tab);}root.append(tabs);
 if(!manifest.crm_read){root.append(muted('El directorio no está habilitado para este acceso.'));return root;}
 if(!state.directory){root.append(muted('Actualiza para consultar el directorio.'));return root;}
 const directory=state.directory,isClient=state.tab==='clients',kind=isClient?'client':'person',all=logicalRows(isClient?directory.clients:directory.people),query=(state.query||'').trim().toLocaleLowerCase('es');
 const familyIds=(record,recordKind)=>new Set((record.access==='full'?directory[recordKind==='client'?'clients':'people'].filter(r=>r.access==='full'&&r.canonical_id===record.canonical_id):[record]).map(r=>r.id));
 const visibleLinks=(record,recordKind)=>{const ids=familyIds(record,recordKind);return directory.links.filter(link=>ids.has(recordKind==='client'?link.client_id:link.person_id));};
 const relatedRows=(record,recordKind)=>{const seen=new Set(),otherKind=recordKind==='client'?'person':'client',collection=directory[otherKind==='client'?'clients':'people'];return visibleLinks(record,recordKind).flatMap(link=>{const r=collection.find(r=>r.id===(recordKind==='client'?link.person_id:link.client_id));if(!r)return[];const key=r.access==='full'?r.canonical_id:r.id;if(seen.has(key))return[];seen.add(key);return[r];});};
 const rows=all.filter(r=>!query||r.display_name.toLocaleLowerCase('es').includes(query));
 const checked=state.checked?.kind===kind?all.find(r=>r.id===state.checked.id):null;
 const search=input('search',state.query||'',{type:'search',maxLength:240,disabled:navigationLocked});search.placeholder=isClient?'Buscar clientes':'Buscar contactos';search.setAttribute('aria-label',isClient?'Buscar clientes por nombre':'Buscar contactos por nombre');search.addEventListener('input',()=>{if(!navigationLocked)onQuery?.(search.value);});
 const selectedNotice=el('span',{class:'crm-record-selection-notice',role:'status',text:checked?'1 seleccionado':''});
 const listActions=el('div',{class:'crm-record-list-actions','aria-label':'Acciones de la selección'},selectedNotice,
  iconButton('Editar',checked?()=>onEdit?.(kind,checked.id):null,{disabled:!checked||checked.access!=='full'||checked.can_edit!==true||!canWrite||navigationLocked,key:'edit-selected'}),
  iconButton('Archivar',null,{disabled:true,key:'archive-selected'}),iconButton('Fusionar duplicados',null,{disabled:true,key:'merge-selected'}));
 const toolbar=el('div',{class:'crv-toolbar ucd161-toolbar'},el('span',{class:'ucd161-count',text:rows.length+(isClient?' clientes visibles':' contactos visibles')}),listActions,el('label',{class:'ucd161-search'},el('span',{class:'ucd161-search-mark','aria-hidden':'true'}),search));root.append(toolbar);
 const layout=el('div',{class:'crv-layout crv162-directory-layout','data-detail-open':state.selection||state.editor||state.linkEditor?'true':'false'}),list=el('section',{class:'ucd161-list','aria-label':isClient?'Clientes':'Contactos'});
 const table=el('table',{class:'crv-table ucd-table crv610-table'},el('thead',{},el('tr',{},el('th',{scope:'col','aria-label':'Seleccionar un registro'}),...[isClient?'Cliente':'Contacto',isClient?'Contactos':'Clientes','Email','Celular'].map(text=>el('th',{scope:'col',text}))))),body=el('tbody');
 for(const row of rows){const selected=checked?.id===row.id,profile=row.access==='full'?row.profile:null;
  const checkbox=el('input',{type:'checkbox',checked:selected,disabled:navigationLocked,class:'crv610-row-select','aria-label':'Seleccionar '+(isClient?'cliente: ':'contacto: ')+row.display_name,'data-focus-key':'check-'+kind+'-'+row.id});checkbox.addEventListener('change',()=>{if(!checkbox.disabled)onCheck?.(kind,row.id,checkbox.checked);});
  const name=recordLink(row.display_name,kind,row.id,'record-'+row.id);name.classList.add('ucd161-record-name');
  const related=relatedRows(row,kind),relationships=el('div',{class:'crm-record-related-links'});for(const target of related.slice(0,2))relationships.append(recordLink(target.display_name,isClient?'person':'client',target.id,'related-'+row.id+'-'+target.id));if(related.length>2)relationships.append(el('span',{text:'+'+(related.length-2)}));if(!related.length)relationships.append(el('span',{class:'crv-muted',text:'Sin vínculos visibles'}));
  const access=row.access==='minimal'?'Solo información visible':row.can_edit?'Editable':'Solo lectura';
  body.append(el('tr',{'aria-selected':selected?'true':'false'},el('td',{},checkbox),el('td',{},el('div',{class:'ucd161-identity'},name,el('span',{class:'crv162-access',text:access}))),el('td',{},relationships),el('td',{class:profile?'':'crv162-unavailable',text:profile?(profile.email||'Sin correo registrado'):'No disponible en este alcance'}),el('td',{class:profile?'':'crv162-unavailable',text:profile?(profile.phone||'Sin celular registrado'):'No disponible en este alcance'})));
 }
 table.append(body);list.append(el('div',{class:'crv-scroll ucd-table-wrap',role:'region',tabIndex:0,'aria-label':isClient?'Lista de clientes':'Lista de contactos'},table));if(!rows.length)list.append(muted(query?'No hay resultados en esta selección.':'No hay registros disponibles en este alcance.'));layout.append(list);
 const selected=state.selection?.kind?directory[state.selection.kind==='client'?'clients':'people'].find(r=>r.id===state.selection.id):null;
 const detail=el('section',{class:'crv-detail','aria-label':'Detalle del registro'});if(state.selection||state.editor||state.linkEditor){toolbar.hidden=true;list.hidden=true;}
 if(state.editor){
  const editor=state.editor,draft={...editor.draft},client=editor.kind==='client';
  detail.append(el('h3',{text:editor.mode==='create'?(client?'New client':'New contact'):'Edit '+(client?'client':'contact')}),muted(client?'Persona o entidad que contrata los servicios.':'Persona de contacto. Puede vincularse a varios clientes.'));
  const form=el('form'),name=input('display_name',draft.display_name,{required:true,disabled:blocked}),email=input('email',draft.email,{type:'email',required:true,maxLength:254,disabled:blocked});
  const remember=()=>onDraft?.({...draft});for(const[key,node]of [['display_name',name],['email',email]])node.addEventListener('input',()=>{draft[key]=node.value;remember();});
  form.append(field(client?'Full name / Entity name *':'Full name *',name));
  if(client){const select=el('select',{name:'kind',required:true,disabled:blocked,'data-focus-key':'client-kind'},el('option',{value:'individual',text:'Individual'}),el('option',{value:'business',text:'Business entity'}));select.value=draft.kind||'individual';select.addEventListener('change',()=>{draft.kind=select.value;remember();});form.append(field('Client type',select));}
  form.append(field('Email *',email),renderClientPhone({document,prefix:'crv-'+editor.kind+'-'+editor.mode,target:draft,required:true,disabled:blocked,onDraft:remember}));
  if(client){const address=input('address',draft.address,{maxLength:500,disabled:blocked});address.addEventListener('input',()=>{draft.address=address.value;remember();});form.append(field('Address · optional',address));}
  const actions=el('div',{class:'crv-actions'},button('Cancelar',onCancel,{secondary:true,disabled:busy}));const save=el('button',{type:'submit',text:editor.mode==='create'?'Crear registro':'Guardar cambios',disabled:blocked,class:'crv-primary'});actions.append(save);form.append(actions);form.addEventListener('submit',event=>{event.preventDefault();if(!blocked)onSaveProfile?.({...draft});});detail.append(form);
 }else if(selected){
  root.querySelector('.crv-header h2').textContent=selected.display_name;
  detail.append(button(state.selection.kind==='client'?'Todos los clientes':'Todos los contactos',onBack,{secondary:true,disabled:navigationLocked,focus:'all-records'}));
  const editable=selected.access==='full'&&selected.can_edit===true&&canWrite&&typeof onEdit==='function',actions=el('div',{class:'crm-record-list-actions crm-record-detail-actions','aria-label':'Acciones del registro'},iconButton('Editar',()=>onEdit?.(state.selection.kind,selected.id),{disabled:!editable||navigationLocked,key:'edit-record'}),iconButton('Archivar',null,{disabled:true,key:'archive-record'}));headerActions.replaceChildren(...actions.childNodes);headerActions.classList.add('crm-record-list-actions','crm-record-detail-actions');headerActions.hidden=false;
  const sections=el('div',{class:'crm-record-sections'}),profile=el('section',{class:'crm-record-section','data-crm-section':'profile'},el('h3',{text:'Perfil'}));
  if(selected.access==='minimal')profile.append(muted('No disponible en este alcance.'));
  else{const p=selected.profile;profile.append(el('dl',{class:'ucd-facts'},el('dt',{text:'Nombre'}),el('dd',{text:selected.display_name}),el('dt',{text:'Email'}),el('dd',{text:p.email||'Sin correo registrado'}),el('dt',{text:'Celular'}),el('dd',{text:p.phone||'Sin celular registrado'}),...(state.selection.kind==='client'?[el('dt',{text:'Dirección'}),el('dd',{text:p.address||'Sin dirección registrada'})]:[])));}sections.append(profile);
  const selectedIsClient=state.selection.kind==='client',links=visibleLinks(selected,state.selection.kind),relationships=el('section',{class:'crm-record-section','data-crm-section':'links'},el('h3',{text:selectedIsClient?'Contactos':'Clientes'}));
  if(!links.length)relationships.append(muted('No hay vínculos visibles en este alcance.'));
  for(const link of links){const client=directory.clients.find(r=>r.id===link.client_id),person=directory.people.find(r=>r.id===link.person_id),target=selectedIsClient?person:client;if(!target)continue;const entry=el('article',{class:'crv-link crm-record-related-links'},recordLink(target.display_name,selectedIsClient?'person':'client',target.id,'linked-record-'+link.id),muted(link.role_label||'Relación sin especificar'));entry.append(button('Editar relación',()=>onEditRole?.(link.id),{secondary:true,disabled:navigationLocked||!(client?.can_edit&&person?.can_edit&&canWrite&&typeof onEditRole==='function'),focus:'link-'+link.id}));relationships.append(entry);}
  relationships.append(button(selectedIsClient?'Vincular contacto':'Vincular cliente',()=>onOpenLink?.(),{secondary:true,disabled:navigationLocked||!(selected.access==='full'&&selected.can_edit&&canWrite&&typeof onOpenLink==='function'),focus:'link-new'}));sections.append(relationships);
  for(const[key,label]of [['projects','Proyectos'],['history','Registros de origen']])sections.append(el('section',{class:'crm-record-section crm-record-section--unavailable','data-crm-section':key,'data-crm-available':'false'},el('h3',{text:label}),muted('No disponible en este alcance.')));
  detail.append(sections);
 }else if(!state.editor&&!state.linkEditor)detail.hidden=true;

 if(state.linkEditor){
  const edit=state.linkEditor,local={...edit},form=el('form',{class:'crv-link-form'});form.append(el('h3',{text:edit.mode==='role'?'Editar relación':'Vincular contacto existente'}));
  const choose=(kind,value)=>{const select=el('select',{required:true,disabled:blocked||edit.mode==='role','data-focus-key':'link-'+kind});select.append(el('option',{value:'',text:'Seleccionar '+(kind==='client'?'cliente':'contacto')}));const candidates=logicalRows(directory[kind==='client'?'clients':'people']).filter(r=>r.access==='full'&&r.can_edit);if(value&&!candidates.some(r=>r.id===value)){const actual=directory[kind==='client'?'clients':'people'].find(r=>r.id===value);if(actual)candidates.push(actual);}for(const r of candidates)select.append(el('option',{value:r.id,text:r.display_name}));select.value=value||'';select.addEventListener('change',()=>{local[kind+'_id']=select.value;onLinkDraft?.({...local});});return select;};
  form.append(field('Client',choose('client',edit.client_id)),field('Contact',choose('person',edit.person_id)));
  const role=el('select',{required:true,disabled:blocked,'data-focus-key':'relationship'},el('option',{value:'',text:'Select role'}));if(edit.role_label&&!CONTACT_ROLES.includes(edit.role_label))role.append(el('option',{value:edit.role_label,text:edit.role_label+' · existing',disabled:true}));for(const r of CONTACT_ROLES)role.append(el('option',{value:r,text:r}));role.value=edit.role_label||'';role.addEventListener('change',()=>{local.role_label=role.value;onLinkDraft?.({...local});});form.append(field('Role / relationship',role),muted('Esta relación corresponde al cliente seleccionado.'));
  const actions=el('div',{class:'crv-actions'},button('Cancelar',onCancelLink,{secondary:true,disabled:busy}),el('button',{type:'submit',text:'Guardar relación',disabled:blocked,class:'crv-primary'}));form.append(actions);form.addEventListener('submit',event=>{event.preventDefault();if(!blocked)onSaveLink?.({...local});});detail.append(form);
 }
 layout.append(detail);root.append(layout);return root;
}
