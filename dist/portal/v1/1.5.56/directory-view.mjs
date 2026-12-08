import {renderClientPhone} from '../1.5.47/phone-input.mjs';
import {contactRoleChoices,contactDetailsComplete} from '../1.5.47/contact-fields.mjs';
import {canonicalProfileDraft,normalizeCanonicalProfile,canonicalRelationshipRole} from './directory-input.mjs';
import {canonicalDirectoryRows,canonicalSelection} from './directory-model.mjs';
import {renderDirectoryCreate} from './directory-create-view.mjs';
const text=value=>typeof value==='string'?value:'';
const label=row=>text(row?.display_name)||'Sin nombre';
let sequence=0;
export function renderCanonicalDirectory({document,status='idle',model=null,view={},capabilities={},busy=false,pending=false,message='',onView,onEditProfile,onDraft,onSaveProfile,onEditRelationship,onSaveRelationship,onLink,onReload,onConfirmPending,onCancel,onCreateClient,onCreateContact,onSaveCreate,onOpenProject,onMerge}={}){
 if(!document?.createElement)throw TypeError('Falta el documento del directorio.');
 const prefix='crm-directory-v2-'+(++sequence),kind=view.folder==='contacts'?'person':'client',ready=status==='ready'&&model!==null,locked=busy||pending||!ready;
 const editing=Boolean(view.editing)||Boolean(view.relationship)||Boolean(view.creating)||view.linking===true;
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!==null&&child!==undefined)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(caption,action,{disabled=false,key,primary=false,allowPending=false}={})=>{const node=el('button',{type:'button',class:primary?'ucd-primary':'ucd-secondary',text:caption,disabled:(allowPending?busy:locked)||disabled||typeof action!=='function'});if(key)node.setAttribute('data-client-directory-action',key);node.addEventListener('click',()=>{if(!node.disabled)action();});return node;};
 const table=(columns,rows,title)=>el('div',{class:'ucd-table-wrap',role:'region',tabIndex:0,'aria-label':title},el('table',{class:'ucd-table'},el('thead',{},el('tr',{},columns.map(caption=>el('th',{scope:'col',text:caption})))),el('tbody',{},rows)));
 const td=value=>value?.nodeType?el('td',{},value):el('td',{text:String(value??'')||'—'});
 const empty=caption=>el('p',{class:'ucd-empty',text:caption});
 const note=caption=>el('p',{class:'ucd-muted',text:caption});
 const root=el('section',{class:'unara-client-directory','aria-label':kind==='client'?'Clientes':'Contactos','aria-busy':busy||status==='loading'?'true':'false'});
 const selected=ready?canonicalSelection(model,kind,view.selectedId):null;
 const setView=patch=>{if(!locked&&!editing)onView?.(patch);};
 const open=(nextKind,id)=>setView({folder:nextKind==='person'?'contacts':'clients',selectedId:id,tab:'details'});
 const nav=el('nav',{class:'ucd-tabs unara-menu2','aria-label':'Clientes y contactos','data-menu2':'clients'});
 for(const[folder,caption]of [['clients','Clientes'],['contacts','Contactos']]){const node=button(caption,()=>setView({folder,selectedId:null,query:'',tab:'details'}),{disabled:editing,key:'folder-'+folder});node.setAttribute('aria-current',view.folder===folder||folder==='clients'&&view.folder!=='contacts'?'page':'false');nav.append(node);}root.append(nav);
 const actions=el('div',{class:'ucd-actions'},button('Actualizar',onReload,{allowPending:true,key:'refresh'}));
 if(kind==='client'&&typeof onCreateClient==='function')actions.append(button('Nuevo cliente',onCreateClient,{disabled:editing||capabilities.can_create_clients!==true,primary:true,key:'new-client'}));
 if(kind==='person'&&typeof onCreateContact==='function')actions.append(button('Nuevo contacto',()=>onCreateContact(null),{disabled:editing||capabilities.can_create_people!==true,primary:true,key:'new-person'}));
 root.append(el('header',{class:'ucd-heading'},el('div',{},el('h1',{text:selected?label(selected.profile):kind==='client'?'Clientes':'Contactos',tabIndex:-1}),note('Identidades CRM · los contactos y las relaciones no conceden acceso al portal.')),actions));
 if(message)root.append(el('p',{class:'ucd-message',role:'status',text:message}));
 if(pending)root.append(note('Hay una operación pendiente de confirmar. Consulta su resultado antes de guardar otro cambio.'),button('Consultar guardado pendiente',onConfirmPending,{allowPending:true,key:'confirm-pending'}));
 if(!ready){root.append(el('p',{class:'ucd-muted',role:status==='error'?'alert':'status',text:status==='error'?'No se pudo confirmar el directorio completo. Vuelve a consultar.':status==='loading'?'Consultando directorio…':'El directorio todavía no está disponible.'}));return root;}
 if(view.creating){root.append(renderDirectoryCreate({document,prefix,model,view,capabilities,locked,onDraft,onSave:onSaveCreate,onCancel}));return root;}
 if(view.selectedId&&!selected){root.append(el('p',{class:'ucd-message',role:'alert',text:'La ficha cambió o ya no está disponible en esta lectura.'}),button('Volver al directorio',()=>open(kind,null),{key:'all-records'}));return root;}
 if(!selected){
  const search=el('input',{type:'search',value:text(view.query),placeholder:'Nombre, email o celular','aria-label':'Buscar en el directorio',disabled:locked,autocomplete:'off'}),count=el('p',{class:'ucd-muted','aria-live':'polite'}),body=el('div',{});
  const show=()=>{const rows=canonicalDirectoryRows(model,kind,search.value);count.textContent=rows.length+(kind==='client'?' cliente(s)':' contacto(s)');body.replaceChildren(rows.length?table([kind==='client'?'Cliente':'Contacto','Email','Mobile phone',kind==='client'?'Contactos':'Clientes','Proyectos','Registros de origen'],rows.map(row=>el('tr',{},td(button(label(row.profile),()=>open(kind,row.profile.id),{key:'open-'+row.profile.id})),td(row.profile.email),td(row.profile.phone),td(String(row.links.length)),td(String(row.projects.length)),td(row.profile.grouped?String(row.profile.member_ids.length)+' consolidados':'1'))),'Directorio canónico'):empty('No hay fichas que coincidan con la búsqueda.'));};
  search.addEventListener('input',()=>{show();onView?.({query:search.value});});root.append(search,count,body);show();return root;
 }
 const profile=selected.profile,isClient=kind==='client';
 root.append(button(isClient?'Todos los clientes':'Todos los contactos',()=>open(kind,null),{disabled:editing,key:'all-records'}));
 if(view.editing){
  const edit=view.editing,stale=edit.kind!==kind||edit.id!==profile.id||edit.expectedRevision!==profile.revision,working=canonicalProfileDraft(kind,profile);
  for(const key of Object.keys(working))if(typeof view.draft?.[key]==='string')working[key]=view.draft[key];
  const form=el('form',{class:'ucd-card ucd-form'});form.noValidate=true;const fields=el('div',{class:'ucd-fields'}),feedback=el('p',{class:'ucd-message',role:'alert',hidden:true});let submitted=false;
  const disabled=locked||stale||capabilities.can_edit_profiles!==true;
  const remember=()=>{feedback.hidden=true;onDraft?.({...working});};
  const field=(key,caption,{type='text',required=true,max=240,choices}={})=>{const id=prefix+'-'+key,node=choices?el('select',{id,disabled,required},choices.map(([value,caption])=>el('option',{value,text:caption}))):el('input',{id,type,disabled,required,maxLength:max});node.value=working[key];node.setAttribute('aria-required',required?'true':'false');node.setAttribute('data-client-directory-field',key);for(const event of ['input','change'])node.addEventListener(event,()=>{if(disabled)return;working[key]=node.value;remember();});return el('label',{htmlFor:id},el('span',{text:caption}),node);};
  form.append(el('h2',{text:'Editar perfil actual'}),note(profile.grouped?'Los cambios actualizan el perfil canónico. Los registros de origen y los vínculos históricos se conservan.':'Los cambios se guardan por la ruta CRM V2 y respetan la revisión actual.'));
  if(stale)form.append(el('p',{class:'ucd-message',role:'alert',text:'La revisión cambió. Descarta el borrador y recupera la ficha vigente.'}));
  if(isClient)fields.append(field('kind','Client type',{choices:[['individual','Individual'],['business','Business entity']]}));
  fields.append(field('display_name',isClient?'Full name / Entity name *':'Full name *'),field('email','Email *',{type:'email',max:254}),renderClientPhone({document,prefix:prefix+'-phone',target:working,required:true,disabled,onDraft:remember}));
  if(isClient)fields.append(field('address','Address · optional',{required:false,max:Math.max(500,text(profile.address).length)}));
  const save=el('button',{type:'submit',class:'ucd-primary',text:'Guardar perfil',disabled:disabled||typeof onSaveProfile!=='function'});save.setAttribute('data-client-directory-action','save-profile');
  form.addEventListener('submit',async event=>{event.preventDefault();if(save.disabled||submitted)return;try{normalizeCanonicalProfile(kind,working,profile);submitted=true;save.disabled=true;await onSaveProfile?.({kind,id:profile.id,expectedRevision:edit.expectedRevision,values:{...working}});}catch(error){feedback.textContent=error.message||'Revisa los datos del perfil.';feedback.hidden=false;submitted=false;if(root.isConnected)save.disabled=disabled;}});
  form.append(fields,feedback,el('div',{class:'ucd-actions'},button('Cancelar',onCancel,{key:'cancel'}),save));root.append(form);return root;
 }
 if(view.relationship){
  const relation=view.relationship,link=model.links.find(row=>row.key===relation.linkKey),source=link?.source_contacts.find(row=>row.id===relation.id),stale=!source||source.revision!==relation.expectedRevision;
  const form=el('form',{class:'ucd-card'});form.noValidate=true;const role=el('select',{'aria-label':'Role / relationship',disabled:locked||stale||capabilities.can_edit_relationships!==true},contactRoleChoices(source?.role_label||'').map(([value,caption,disabled])=>el('option',{value,text:caption,disabled:disabled===true})));role.value=text(view.relationshipDraft??source?.role_label);let submitted=false;
  const feedback=el('p',{class:'ucd-message',role:'alert',hidden:true}),save=el('button',{type:'submit',class:'ucd-primary',text:'Guardar relación',disabled:locked||stale||typeof onSaveRelationship!=='function'||capabilities.can_edit_relationships!==true});
  role.addEventListener('change',()=>{feedback.hidden=true;onDraft?.({role_label:role.value});});
  form.append(el('h2',{text:'Editar relación con el cliente'}),note('Owner, Admin y Staff describen esta relación CRM. No cambian permisos del portal, el perfil de la persona ni la firma de contratos.'),note('Registro de relación: '+(source?.id||'no disponible')),role,feedback,el('div',{class:'ucd-actions'},button('Cancelar',onCancel,{key:'cancel'}),save));
  form.addEventListener('submit',async event=>{event.preventDefault();if(save.disabled||submitted)return;try{const roleLabel=canonicalRelationshipRole(role.value,source.role_label);submitted=true;save.disabled=true;await onSaveRelationship?.({id:source.id,expectedRevision:source.revision,clientId:link.client_id,personId:link.person_id,role_label:roleLabel});}catch(error){feedback.textContent=error.message||'No se pudo confirmar la relación.';feedback.hidden=false;submitted=false;if(root.isConnected)save.disabled=locked||stale;}});root.append(form);return root;
 }
 if(view.linking){
  const existing=new Set(selected.links.map(link=>isClient?link.person_id:link.client_id)),candidates=(isClient?model.people:model.clients).filter(row=>!existing.has(row.profile.id));
  const form=el('form',{class:'ucd-card'});form.noValidate=true;const select=el('select',{'aria-label':isClient?'Contacto existente':'Cliente existente',disabled:locked},el('option',{value:'',text:isClient?'Selecciona un contacto':'Selecciona un cliente'}),...candidates.map(row=>el('option',{value:row.profile.id,text:label(row.profile)+' · '+(row.profile.email||'sin email')}))),role=el('select',{'aria-label':'Role / relationship',disabled:locked},contactRoleChoices().map(([value,caption])=>el('option',{value,text:caption})));
  select.value=text(view.linkDraft?.selectedId);role.value=text(view.linkDraft?.role_label);let submitted=false;
  const feedback=el('p',{class:'ucd-message',role:'alert',hidden:true}),details=el('div',{class:'ucd-link-summary','aria-live':'polite'}),save=el('button',{type:'submit',class:'ucd-primary',text:'Vincular contacto',disabled:true});
  const chosen=()=>candidates.find(row=>row.profile.id===select.value);
  const available=()=>{const other=chosen(),person=isClient?other?.profile:profile;return !locked&&capabilities.can_link_grouped===true&&Boolean(other)&&contactDetailsComplete(person)&&typeof onLink==='function'&&!submitted;};
  const update=()=>{feedback.hidden=true;onView?.({linkDraft:{selectedId:select.value,role_label:role.value}});const other=chosen(),person=isClient?other?.profile:profile;details.replaceChildren(...(other?[el('strong',{text:label(other.profile)}),note(other.profile.email||'Sin email'),note(other.profile.phone||'Sin celular')]:[note('Selecciona una ficha existente.')]));if(other&&!contactDetailsComplete(person))details.append(el('p',{class:'ucd-message',role:'note',text:'Completa el email y el celular del contacto antes de vincularlo.'}));save.disabled=!available();};select.addEventListener('change',update);role.addEventListener('change',update);
  form.append(el('h2',{text:isClient?'Vincular contacto existente':'Vincular cliente existente'}),note('Se conservan las identidades de origen. Este vínculo no asigna proyectos ni autoriza a firmar contratos.'),select,details,role,feedback,el('div',{class:'ucd-actions'},button('Cancelar',onCancel,{key:'cancel'}),save));
  form.addEventListener('submit',async event=>{event.preventDefault();if(!available())return;const other=chosen(),client=isClient?profile:other.profile,person=isClient?other.profile:profile;try{const roleLabel=canonicalRelationshipRole(role.value);submitted=true;save.disabled=true;await onLink?.({clientId:client.id,personId:person.id,expectedClientRevision:client.revision,expectedPersonRevision:person.revision,role_label:roleLabel});}catch(error){feedback.textContent=error.message||'No se pudo confirmar el vínculo.';feedback.hidden=false;submitted=false;if(root.isConnected)save.disabled=!available();}});root.append(form);update();return root;
 }
 const tab=['details','links','projects','history'].includes(view.tab)?view.tab:'details',tabs=el('nav',{class:'ucd-tabs','aria-label':'Ficha CRM'});
 for(const[key,caption]of [['details','Perfil actual'],['links',isClient?'Contactos':'Clientes'],['projects','Proyectos'],['history','Registros de origen']]){const node=button(caption,()=>setView({tab:key}),{key:'tab-'+key});node.setAttribute('aria-current',tab===key?'page':'false');tabs.append(node);}root.append(tabs);
 if(tab==='details'){
  const facts=[...(isClient?[['Client type',profile.kind==='business'?'Business entity':'Individual']]:[]),['Full name / Entity name',profile.display_name],['Email',profile.email],['Mobile phone',profile.phone],...(isClient?[['Address',profile.address]]:[])];
  root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:'Perfil actual'}),button('Editar perfil',()=>onEditProfile?.({kind,id:profile.id,expectedRevision:profile.revision},canonicalProfileDraft(kind,profile)),{disabled:capabilities.can_edit_profiles!==true,key:'edit-profile'})),el('dl',{class:'ucd-facts'},facts.flatMap(([caption,value])=>[el('dt',{text:caption}),el('dd',{text:value||'—'})])),note(profile.grouped?profile.member_ids.length+' registros se muestran como una sola identidad. El historial se conserva.':'Esta ficha corresponde a un registro de origen.')));
  if(typeof onMerge==='function')root.append(button('Revisar duplicados',()=>onMerge({kind,id:profile.id,revision:profile.revision}),{key:'review-duplicates'}));
 }else if(tab==='links'){
  const otherRows=isClient?model.people:model.clients,other=id=>otherRows.find(row=>row.profile.id===id)?.profile;
  const rows=selected.links.map(link=>{const target=other(isClient?link.person_id:link.client_id),relationship=el('div',{},...link.source_contacts.map(source=>el('div',{},el('span',{text:source.role_label||'Sin relación definida'}),button('Editar relación',()=>onEditRelationship?.({linkKey:link.key,id:source.id,expectedRevision:source.revision}),{disabled:capabilities.can_edit_relationships!==true,key:'edit-relationship-'+source.id}))));return el('tr',{},td(button(label(target),()=>open(isClient?'person':'client',target.id),{key:'open-linked-'+target.id})),td(relationship),td(String(link.projects.length)),td(String(link.source_contacts.length)));});
  const headerActions=el('div',{class:'ucd-card-actions'},button(isClient?'Vincular contacto':'Vincular cliente',()=>onView?.({linking:true,linkDraft:{selectedId:null,role_label:''}}),{disabled:capabilities.can_link_grouped!==true,key:'link-existing'}));
  if(isClient&&typeof onCreateContact==='function')headerActions.append(button('Nuevo contacto',()=>onCreateContact(profile.id),{disabled:capabilities.can_create_people!==true,key:'new-contact'}));
  root.append(el('section',{class:'ucd-card'},el('div',{class:'ucd-card-heading'},el('h2',{text:isClient?'Contactos vinculados':'Clientes vinculados'}),headerActions),note('Cada relación conserva su registro y su rol. Los proyectos se agrupan por identidad canónica.'),rows.length?table([isClient?'Contacto':'Cliente','Role / relationship','Proyectos','Relaciones de origen'],rows,'Vínculos CRM'):empty('No hay vínculos registrados.')));
 }else if(tab==='projects'){
  const rows=[...selected.projects].sort((a,b)=>a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id));
  root.append(el('section',{class:'ucd-card'},el('h2',{text:'Proyectos vinculados'}),rows.length?table(['Proyecto','Cliente','Contacto','Status'],rows.map(project=>{const client=model.clients.find(row=>row.profile.id===project.canonical_client_id)?.profile,person=model.people.find(row=>row.profile.id===project.canonical_person_id)?.profile;return el('tr',{},td(button(project.title,()=>onOpenProject?.(project.id),{disabled:project.status!=='active',key:'open-project-'+project.id})),td(label(client)),td(person?label(person):'Sin contacto asignado'),td(project.status));}),'Proyectos de la ficha'):empty('No hay proyectos vinculados.')));
 }else{
  const values=selected.sources.map(source=>el('details',{class:'ucd-card'},el('summary',{text:label(source)+' · '+source.id}),el('dl',{class:'ucd-facts'},Object.entries(source).flatMap(([field,value])=>[el('dt',{text:field}),el('dd',{text:String(value??'')||'—'})]))));
  root.append(el('section',{},el('h2',{text:'Registros de origen · solo lectura'}),note('Estos valores conservan su procedencia. Editar el perfil actual no cambia los IDs de origen ni el cliente y contacto guardados en proyectos anteriores.'),...values));
 }
 return root;
}
