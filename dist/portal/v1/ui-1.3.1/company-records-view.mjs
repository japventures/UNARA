import {archiveStateFor} from './archive-data.mjs';
import {canonicalSelection} from './directory-model.mjs';
const selections=new WeakMap();
import {FIRMS} from '../1.3.0/model.mjs';
import {renderClientPhone} from '../1.5.47/phone-input.mjs';
import {CONTACT_ROLES} from '../1.5.47/contact-fields.mjs';

const firmName=key=>FIRMS[key]||'Empresa';
const asDate=value=>{try{return new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeZone:'America/Mexico_City'}).format(new Date(value));}catch{return 'Fecha por revisar';}};
const labelFor=(directory,kind,id)=>directory?.[kind==='client'?'clients':'people']?.find(r=>r.id===id)?.display_name||'Registro no disponible';
function logicalRows(rows=[]){const result=new Map();for(const row of rows){const key=row.access==='full'?row.canonical_id:row.id;if(!result.has(key)||row.id===key)result.set(key,row);}return [...result.values()];}

/** Pure renderer. All reads, writes, authorization and recovery belong to its controller. */
export function renderCompanyRecords({document,state,projectEntry=null,onResumeLifecycle,onFilter,onOpenProject,onArchive,onMerge,onTab,onQuery,onSelect,onNew,onEdit,onDraft,onCancel,onSaveProfile,onOpenLink,onEditRole,onLinkDraft,onSaveLink,onCancelLink,onRefresh,onStatus,onProjectSelect,onBack,onRecordTab}={}){
 if(!document?.createElement)throw TypeError('Falta el documento del directorio.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=value;else if(key==='class')node.className=value;else if(key.startsWith('on'))node.addEventListener(key.slice(2),value);else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(text,action,{disabled=false,secondary=false,focus=''}={})=>{const node=el('button',{type:'button',text,disabled:disabled||typeof action!=='function',class:secondary?'crv-secondary':'crv-primary',...(focus?{'data-focus-key':focus}:{})});node.addEventListener('click',()=>{if(!node.disabled&&typeof action==='function')action();});return node;};
 const recordLink=(caption,recordKind,id)=>{const a=el('a',{href:'#crm-'+recordKind+'-'+id,class:'ucd161-record-name','aria-disabled':String(busy),tabIndex:busy?-1:0,text:caption});a.addEventListener('click',e=>{if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(!busy)onSelect?.(recordKind,id);});return a;};
 const muted=text=>el('p',{class:'crv-muted',text});
 const box=(text,error=false)=>el('p',{class:'crv-message'+(error?' crv-error':''),role:error?'alert':'status',text});
 const field=(caption,node)=>el('label',{class:'crv-field'},el('span',{text:caption}),node);
 const input=(name,value,{type='text',required=false,maxLength=240,disabled=false}={})=>el('input',{name,type,value:value??'',required,maxLength,disabled,'data-focus-key':name});
 const busy=state.busy===true,blocked=busy||state.writeBlocked===true;
 const manifest=state.manifest,canWrite=manifest?.clients_manage_write===true&&manifest.effective_permissions?.includes('clients.manage')&&!blocked;
 const crmPanel=state.panel!=='documents'&&state.panel!=='billing';const root=el('section',{class:'crv'+(crmPanel?' unara-client-directory ucd161 crv162':''),'aria-busy':busy?'true':'false'});
 if(projectEntry)root.classList.add('co-inline-record');
 const title=projectEntry?'Crear proyecto · '+firmName(state.firmKey):state.panel==='documents'?'Archivos':state.panel==='billing'?'Billing':state.tab==='contacts'?'Contactos':'Clientes';
 const headerActions=el('div',{class:'ucd-actions'},button('Actualizar',onRefresh,{disabled:busy,secondary:true,focus:'refresh'}));if(projectEntry)headerActions.prepend(button('Volver al proyecto',projectEntry.back,{disabled:busy,secondary:true}));
 if(!projectEntry&&crmPanel&&!state.selection&&!state.editor&&!state.linkEditor)headerActions.append(button(state.tab==='contacts'?'Nuevo contacto':'Nuevo cliente',()=>onNew?.(state.tab==='contacts'?'person':'client'),{disabled:!canWrite||Boolean(state.editor)||Boolean(state.linkEditor)||typeof onNew!=='function',focus:'new'}));root.append(el('header',{class:'crv-header'},el('div',{},crmPanel?null:muted(firmName(state.firmKey)),el('h2',{text:title,tabIndex:-1,'data-focus-key':'heading'})),headerActions));
 if(projectEntry)root.append(muted('El borrador del proyecto se conserva. Los registros que guardes estarán disponibles en el directorio de esta empresa.'));
 if(!projectEntry&&crmPanel&&state.lifecycleUnavailable)root.append(box('El directorio sigue disponible. Actualiza para confirmar los estados de archivo y las acciones de fusión.'));
 if(state.message)root.append(box(state.message,state.status==='error'));
 if(state.pending){root.append(el('section',{class:'crv-recovery'},box('Hay un guardado pendiente de confirmación. Conservamos su referencia en esta pestaña.'),button('Consultar resultado',onStatus,{disabled:busy||!manifest?.crm_read,secondary:true,focus:'status'})));}
 if(state.lifecyclePending)root.append(el('section',{class:'crv-recovery'},box('Hay una operación CRM pendiente en '+firmName(state.lifecyclePending.firmKey)+'. Consulta su resultado antes de guardar otro cambio.'),button('Consultar operación CRM pendiente',onResumeLifecycle,{disabled:busy,secondary:true})));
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

 if(projectEntry){
  if(!manifest.crm_read||!manifest.clients_manage_write||!manifest.effective_permissions?.includes('clients.manage')){
   root.append(muted('Necesitas permiso para administrar clientes en esta empresa. Puedes volver al proyecto y elegir un registro existente.'));
   return root;
  }
  const detail=el('section',{class:'crv-detail','aria-label':'Registro para el proyecto'});
  if(state.editor)appendProfile(detail);
  else if(state.linkEditor)appendLink(detail,state.directory);
  else if(!blocked&&!state.message)detail.append(muted('Vuelve al proyecto para seleccionar un registro.'));
  root.append(detail);
  return root;
 }
 function appendProfile(detail){
  const editor=state.editor,draft={...editor.draft},client=editor.kind==='client';
  detail.append(el('h3',{text:editor.mode==='create'?(client?'Nuevo cliente':'Nuevo contacto'):(client?'Editar cliente':'Editar contacto')}),muted(client?'Persona o entidad que contrata los servicios.':'Persona de contacto. Puede vincularse a varios clientes.'));
  const form=el('form'),name=input('display_name',draft.display_name,{required:true,disabled:blocked}),email=input('email',draft.email,{type:'email',required:true,maxLength:254,disabled:blocked});
  const remember=()=>onDraft?.({...draft});for(const[key,node]of [['display_name',name],['email',email]])node.addEventListener('input',()=>{draft[key]=node.value;remember();});
  form.append(field(client?'Nombre o razón social *':'Nombre completo *',name));
  if(client){const select=el('select',{name:'kind',required:true,disabled:blocked,'data-focus-key':'client-kind'},el('option',{value:'individual',text:'Persona'}),el('option',{value:'business',text:'Empresa'}));select.value=draft.kind||'individual';select.addEventListener('change',()=>{draft.kind=select.value;remember();});form.append(field('Tipo de cliente',select));}
  form.append(field('Email *',email),renderClientPhone({document,prefix:'crv-'+editor.kind+'-'+editor.mode,target:draft,required:true,disabled:blocked,onDraft:remember}));
  if(client){const address=input('address',draft.address,{maxLength:500,disabled:blocked});address.addEventListener('input',()=>{draft.address=address.value;remember();});form.append(field('Dirección · opcional',address));}
  const actions=el('div',{class:'crv-actions'},button('Cancelar',projectEntry?.cancel||onCancel,{secondary:true,disabled:busy}));const save=el('button',{type:'submit',text:projectEntry?(client?'Crear cliente':'Crear contacto y continuar'):editor.mode==='create'?'Crear registro':'Guardar cambios',disabled:blocked,class:'crv-primary'});actions.append(save);form.append(actions);form.addEventListener('submit',event=>{event.preventDefault();if(!blocked)onSaveProfile?.({...draft});});detail.append(form);
 }
 function appendLink(detail,directory){
  const edit=state.linkEditor,local={...edit},form=el('form',{class:'crv-link-form'});form.append(el('h3',{text:projectEntry?'Vincular contacto al proyecto':edit.mode==='role'?'Editar relación':'Vincular contacto existente'}));
  const choose=(kind,value)=>{const select=el('select',{required:true,disabled:blocked||edit.mode==='role'||Boolean(projectEntry&&kind==='client'),'data-focus-key':'link-'+kind});select.append(el('option',{value:'',text:'Seleccionar '+(kind==='client'?'cliente':'contacto')}));const candidates=logicalRows(directory[kind==='client'?'clients':'people']).filter(r=>r.access==='full'&&r.can_edit);if(value&&!candidates.some(r=>r.id===value)){const actual=directory[kind==='client'?'clients':'people'].find(r=>r.id===value);if(actual)candidates.push(actual);}for(const r of candidates)select.append(el('option',{value:r.id,text:r.display_name}));select.value=value||'';select.addEventListener('change',()=>{local[kind+'_id']=select.value;onLinkDraft?.({...local});});return select;};
  form.append(field(projectEntry?'Cliente':'Client',choose('client',edit.client_id)),field(projectEntry?'Contacto':'Contact',choose('person',edit.person_id)));
  if(projectEntry)form.append(button('+ Nuevo contacto',projectEntry.newPerson,{disabled:blocked,secondary:true}));
  const role=el('select',{required:true,disabled:blocked,'data-focus-key':'relationship'},el('option',{value:'',text:projectEntry?'Selecciona una relación':'Select role'}));if(edit.role_label&&!CONTACT_ROLES.includes(edit.role_label))role.append(el('option',{value:edit.role_label,text:edit.role_label+' · existing',disabled:true}));for(const r of CONTACT_ROLES)role.append(el('option',{value:r,text:projectEntry?({Owner:'Propietario',Staff:'Personal',Admin:'Administrador'})[r]:r}));role.value=edit.role_label||'';role.addEventListener('change',()=>{local.role_label=role.value;onLinkDraft?.({...local});});form.append(field(projectEntry?'Relación con el cliente':'Role / relationship',role),muted(projectEntry?'La relación se guarda en el directorio y no otorga acceso al portal.':'Esta relación corresponde al cliente seleccionado.'));
  const actions=el('div',{class:'crv-actions'},button('Cancelar',projectEntry?.back||onCancelLink,{secondary:true,disabled:busy}),el('button',{type:'submit',text:'Guardar relación',disabled:blocked,class:'crv-primary'}));form.append(actions);form.addEventListener('submit',event=>{event.preventDefault();if(!blocked)onSaveLink?.({...local});});detail.append(form);
 }
 const tabs=el('nav',{class:'crv-tabs ucd-tabs unara-menu2 ucd161-folders','aria-label':'Clientes y contactos','data-menu2':'clients'});
 for(const[key,label]of [['clients','Clientes'],['contacts','Contactos']]){const tab=button(label,()=>onTab?.(key),{secondary:true,disabled:busy,focus:'tab-'+key});tab.prepend(el('span',{class:'ucd161-folder','aria-hidden':'true'}));tab.setAttribute('aria-current',state.tab===key?'page':'false');tabs.append(tab);}root.append(tabs);
 if(!manifest.crm_read){root.append(muted('El directorio no está habilitado para este acceso.'));return root;}
 if(!state.directory){root.append(muted('Actualiza para consultar el directorio.'));return root;}
 const directory=state.directory,isClient=state.tab==='clients',kind=isClient?'client':'person',all=logicalRows(isClient?directory.clients:directory.people),query=(state.query||'').trim().toLocaleLowerCase('es');
 const archived=r=>r.access==='full'?(archiveStateFor(state.archiveState,kind,r.canonical_id)?.archived??null):null;
 let rows=all.filter(r=>(!query||[r.display_name,r.profile?.email,r.profile?.phone].filter(Boolean).join(' ').toLocaleLowerCase('es').includes(query))&&(state.archiveFilter==='all'||archived(r)===null||archived(r)===(state.archiveFilter==='archived')));
 const modelRow=r=>state.canonicalModel&&r.access==='full'?canonicalSelection(state.canonicalModel,kind,r.canonical_id):null;
 let byKind=selections.get(directory);if(!byKind){byKind={client:new Set(),person:new Set()};selections.set(directory,byKind);}const picked=byKind[kind];for(const id of picked)if(!rows.some(r=>r.id===id))picked.delete(id);
 const search=input('search',state.query||'',{type:'search',maxLength:240,disabled:busy});search.placeholder=isClient?'Buscar clientes':'Buscar contactos';search.setAttribute('aria-label',isClient?'Buscar clientes por nombre':'Buscar contactos por nombre');search.addEventListener('input',()=>onQuery?.(search.value));
 const toolbar=el('div',{class:'crv-toolbar ucd161-toolbar'},el('span',{class:'ucd161-count',text:rows.length+(isClient?' clientes visibles':' contactos visibles')}),el('label',{class:'ucd161-search'},el('span',{class:'ucd161-search-mark','aria-hidden':'true'}),search));
 const archiveFilters=el('nav',{class:'ucd161-state-tabs','aria-label':'Estado de las fichas'});for(const[value,caption]of [['active','Activos'],['archived','Archivados'],['all','Todos']]){const node=button(caption,()=>onFilter?.(value),{disabled:busy||!state.archiveState,secondary:true});node.setAttribute('aria-pressed',String((state.archiveFilter||'active')===value));archiveFilters.append(node);}root.append(archiveFilters,toolbar);
 const selectionBar=el('div',{class:'crm-selection-bar','aria-label':'Acciones de la selección'});
 function selectionActions(){const chosen=all.filter(r=>picked.has(r.id)),one=chosen.length===1?chosen[0]:null,ids=chosen.map(r=>r.id),active=one&&archived(one)!==true,editable=one?.access==='full'&&one.can_edit&&canWrite;
  selectionBar.replaceChildren(el('span',{'aria-live':'polite',text:chosen.length+(chosen.length===1?' seleccionado':' seleccionados')}),button('Editar',()=>onEdit?.(kind,one.id),{disabled:!editable||!active,secondary:true}),button(one&&archived(one)?'Restaurar':'Archivar',()=>onArchive?.({kind,id:one.id}),{disabled:!one||one.access!=='full'||!canWrite||!state.lifecycleReady,secondary:true}),button('Fusionar',()=>onMerge?.({kind,id:ids[0],sourceIds:ids}),{disabled:!ids.length||ids.length>10||!canWrite||!state.lifecycleReady||chosen.some(r=>r.access!=='full'||archived(r)!==false),secondary:true}),button('Limpiar selección',()=>{picked.clear();for(const node of root.querySelectorAll('[data-crm-select]')){node.checked=false;node.closest('tr').setAttribute('aria-selected','false');}selectionActions();},{disabled:!ids.length,secondary:true}));
  for(const node of root.querySelectorAll('[data-crm-select]'))node.disabled=busy||(!node.checked&&picked.size>=10);
 }root.append(selectionBar);
 const layout=el('div',{class:'crv-layout crv162-directory-layout','data-detail-open':state.selection||state.editor||state.linkEditor?'true':'false'}),list=el('section',{class:'ucd161-list','aria-label':isClient?'Clientes':'Contactos'});
 const ordering=byKind.ordering?.[kind]||{key:'name',direction:1};byKind.ordering??={};byKind.ordering[kind]=ordering;
 const sorted=()=>rows.slice().sort((a,b)=>((ordering.key==='projects'?(modelRow(a)?.projects.length||0)-(modelRow(b)?.projects.length||0):a.display_name.localeCompare(b.display_name,'es',{numeric:true,sensitivity:'base'}))*ordering.direction)||a.id.localeCompare(b.id));
 rows=sorted();const sortHeader=(caption,key)=>{const node=button(caption,()=>{ordering.direction=ordering.key===key?-ordering.direction:key==='projects'?-1:1;ordering.key=key;for(const r of sorted()){const tr=body.querySelector('[data-crm-row="'+r.id+'"]');if(tr)body.append(tr);}for(const th of table.querySelectorAll('th'))th.removeAttribute('aria-sort');node.closest('th').setAttribute('aria-sort',ordering.direction===1?'ascending':'descending');},{disabled:busy,secondary:true});node.className='ucd161-sort-heading';node.setAttribute('aria-label',caption+' · ordenar');node.append(el('span',{'aria-hidden':'true',text:' ↕'}));return node;};
 const table=el('table',{class:'crv-table ucd-table'},el('thead',{},el('tr',{},[el('span',{class:'crm-sr-only',text:'Seleccionar'}),sortHeader(isClient?'Cliente':'Contacto','name'),isClient?'Contactos':'Clientes','Email','Celular',sortHeader('Proyectos','projects'),'Estado'].map(text=>text?.nodeType?el('th',{scope:'col'},text):el('th',{scope:'col',text}))))),body=el('tbody');
 for(const row of rows){const selected=state.selection?.kind===kind&&(state.selection.id===row.id||row.access==='full'&&state.selection.canonicalId===row.canonical_id),profile=row.access==='full'?row.profile:null;
  const name=recordLink(row.display_name,kind,row.id),meta=modelRow(row),isArchived=archived(row);const select=el('input',{type:'checkbox',checked:picked.has(row.id),disabled:busy,'aria-label':'Seleccionar '+row.display_name,'data-crm-select':row.id});select.addEventListener('change',()=>{if(select.disabled)return;select.checked?picked.add(row.id):picked.delete(row.id);select.closest('tr').setAttribute('aria-selected',String(select.checked));selectionActions();});
  const access=row.access==='minimal'?'Solo información visible':row.can_edit?'Editable':'Solo lectura';
  const identity=el('div',{class:'ucd161-identity'},name,el('span',{class:'crv162-access',text:access}));
  if(profile){
   const relatedKind=isClient?'person':'client';
   const relatedRows=isClient?directory.people:directory.clients;
   const seen=new Set();
   for(const link of meta?.links||directory.links){
    for(const source of link.source_contacts||[link]){
     if(source.role_label!=='Owner')continue;
     if(!meta&&(isClient?source.client_id:source.person_id)!==row.id)continue;
     const relatedId=isClient?source.person_id:source.client_id;
     const other=relatedRows.find(item=>item.id===relatedId&&item.access==='full');
     if(!other||seen.has(other.canonical_id||other.id))continue;
     seen.add(other.canonical_id||other.id);
     identity.append(el('small',{},isClient?'Dueño: ':'Dueño de ',recordLink(other.display_name,relatedKind,other.id)));
    }
   }
  }
  body.append(el('tr',{'aria-selected':String(picked.has(row.id)),'data-crm-row':row.id},el('td',{},select),el('td',{},identity),el('td',{text:meta?String(meta.links.length):'—'}),el('td',{class:profile?'':'crv162-unavailable',text:profile?(profile.email||'Sin correo registrado'):'No disponible'}),el('td',{class:profile?'':'crv162-unavailable',text:profile?(profile.phone||'Sin celular registrado'):'No disponible'}),el('td',{text:meta?String(meta.projects.length):'—'}),el('td',{},el('span',{class:'ucd161-state','data-state':isArchived===true?'archived':isArchived===false?'active':'unknown',text:isArchived===true?'Archivado':isArchived===false?'Activo':row.access==='full'?'Sin confirmar':'Restringido'}))));
 }
 table.append(body);list.append(el('div',{class:'crv-scroll ucd-table-wrap',role:'region',tabIndex:0,'aria-label':isClient?'Lista de clientes':'Lista de contactos'},table));if(!rows.length)list.append(muted(query?'No hay resultados en esta selección.':'No hay registros disponibles en este alcance.'));layout.append(list);

 const selected=state.selection?.kind?directory[state.selection.kind==='client'?'clients':'people'].find(r=>r.id===state.selection.id):null;
 const detail=el('section',{class:'crv-detail','aria-label':'Detalle del registro'});if(state.selection||state.editor||state.linkEditor){toolbar.hidden=true;archiveFilters.hidden=true;selectionBar.hidden=true;list.hidden=true;}
 if(state.editor){
  appendProfile(detail);
 }else if(selected){
  root.querySelector('.crv-header h2').textContent=selected.display_name;toolbar.hidden=true;archiveFilters.hidden=true;selectionBar.hidden=true;list.hidden=true;
  detail.append(button(isClient?'Todos los clientes':'Todos los contactos',onBack,{secondary:true,disabled:busy,focus:'all-records'}));
  const editable=selected.access==='full'&&selected.can_edit===true&&canWrite&&typeof onEdit==='function',isArchived=archived(selected)===true,actions=el('div',{class:'ucd-detail-actions'},button(isClient?'Editar cliente':'Editar contacto',()=>onEdit?.(state.selection.kind,selected.id),{disabled:!editable,secondary:true,focus:'edit'}),button(isArchived?'Restaurar':'Archivar',()=>onArchive?.(),{disabled:selected.access!=='full'||!canWrite||!state.lifecycleReady,secondary:true,focus:'archive'}));detail.append(actions);
  if(selected.access==='minimal')detail.append(muted('El detalle está restringido por el alcance asignado.'));
  else{const p=selected.profile,meta=modelRow(selected);detail.append(el('section',{class:'ucd-card'},el('h3',{text:'Perfil actual'}),el('dl',{class:'ucd-facts'},el('dt',{text:'Nombre'}),el('dd',{text:selected.display_name}),el('dt',{text:'Email'}),el('dd',{text:p.email||'Sin correo registrado'}),el('dt',{text:'Celular'}),el('dd',{text:p.phone||'Sin celular registrado'}),...(state.selection.kind==='client'?[el('dt',{text:'Dirección'}),el('dd',{text:p.address||'Sin dirección registrada'})]:[]))));
   const links=meta?.links||directory.links.filter(link=>state.selection.kind==='client'?link.client_id===selected.id:link.person_id===selected.id),linksSection=el('section',{class:'ucd-card'},el('h3',{text:isClient?'Contactos':'Clientes vinculados'}));if(!links.length)linksSection.append(muted('No hay vínculos visibles en este alcance.'));
   for(const link of links){const otherId=isClient?link.person_id:link.client_id,other=state.canonicalModel?canonicalSelection(state.canonicalModel,isClient?'person':'client',otherId)?.profile:null,rawOther=directory[isClient?'people':'clients'].find(r=>r.id===otherId),name=other?.display_name||rawOther?.display_name;if(!name)continue;const entry=el('article',{class:'crv-link'},recordLink(name,isClient?'person':'client',otherId));for(const source of link.source_contacts||[link]){const client=directory.clients.find(r=>r.id===source.client_id),person=directory.people.find(r=>r.id===source.person_id);entry.append(el('div',{class:'crv-relationship'},muted(source.role_label||'Relación sin especificar'),button('Editar relación',()=>onEditRole?.(source.id),{secondary:true,disabled:!(client?.can_edit&&person?.can_edit&&canWrite),focus:'link-'+source.id})));}linksSection.append(entry);}
   linksSection.append(button(isClient?'Vincular contacto':'Vincular cliente',onOpenLink,{secondary:true,disabled:!editable}));detail.append(linksSection);
   const projectSection=el('section',{class:'ucd-card'},el('h3',{text:'Proyectos'}));if(!meta?.projects.length)projectSection.append(muted('No hay proyectos visibles vinculados a esta ficha.'));for(const project of meta?.projects||[])projectSection.append(button(project.title,()=>onOpenProject?.(project.id),{secondary:true,disabled:busy||project.status!=='active'||typeof onOpenProject!=='function'}));detail.append(projectSection);
   if(meta)detail.append(el('details',{class:'ucd-origins'},el('summary',{text:'Registros de origen · '+meta.sources.length}),...meta.sources.map(source=>el('p',{text:(source.display_name||'Registro')+' · '+source.id}))));
  }
 }else detail.append(muted('Selecciona un registro para consultar su información.'));

 if(state.linkEditor){
  appendLink(detail,directory);
 }
 layout.append(detail);root.append(layout);selectionActions();return root;
}
