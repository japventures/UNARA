import {FIRMS} from '../1.3.0/model.mjs';
/** Presentation only; callbacks require a connected, visible, current mount.
 * Controls are rendered only for real scoped gateways and actual row proofs. */
export function renderCompanyOperations({document,firmKey=null,state={},draft=null,focusTarget=null,busy=false,blocked=false,canEdit=false,isCurrent,onClose,onReload,onBrowse,onSelect,onNew,onProjectRecord,onDraft,onDiscard,onSave}={}){
 if(!document?.createElement)throw TypeError('Falta el documento de administración de empresa.');
 const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat(Infinity))if(c!==null&&c!==undefined)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
 const root=el('section',{class:'unara-company-admin unara-company-operations','aria-label':'Proyectos y tareas de empresa','aria-busy':busy?'true':'false'});
 const live=()=>root.isConnected&&!root.closest('[hidden],[inert]')&&typeof isCurrent==='function'&&isCurrent()===true;
 const act=(fn,{recovery=false}={})=>(...args)=>{if(live()&&!busy&&(recovery||!blocked&&canEdit&&state.phase==='ready')&&typeof fn==='function')fn(...args);};
 const button=(label,fn,{primary=false,recovery=false}={})=>{const n=el('button',{type:'button',class:primary?'ca-primary':'ca-secondary',text:label,disabled:busy||!recovery&&(blocked||!canEdit)||typeof fn!=='function'});n.addEventListener('click',()=>{if(!n.disabled)act(fn,{recovery})();});return n;};
 const known=typeof firmKey==='string'&&Object.hasOwn(FIRMS,firmKey);
 root.append(el('header',{class:'ca-heading'},el('div',{},el('p',{class:'ca-kicker',text:'Administración de empresa'}),el('h1',{text:known?FIRMS[firmKey]:'Empresa',tabIndex:-1})),el('div',{class:'ca-actions'},known?button('Actualizar',onReload,{recovery:true}):null,button(focusTarget?'Volver al proyecto':'Volver al portal',onClose,{recovery:true}))));
 if(state.message)root.append(el('p',{class:'ca-message',role:state.phase==='error'?'alert':'status',text:state.message}));
 if(!known||state.phase==='idle'){root.append(el('p',{role:'status',text:'Comprueba el acceso administrativo de esta empresa.'}));return root;}
 if(['loading','saving'].includes(state.phase)){root.append(el('div',{class:'ca-empty',role:'status',text:state.phase==='saving'?'Guardando y confirmando…':'Consultando proyectos y tareas de la empresa…'}));return root;}
 if(state.phase==='pending_other'){root.append(el('div',{class:'ca-empty',text:'La referencia anterior se conserva. Selecciona esa empresa para consultar el resultado.'}));return root;}
 if(state.phase==='unknown'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Guardado pendiente de confirmar'}),el('p',{text:'La operación puede seguir en curso. Conservamos la referencia y no se reenviará automáticamente.'}),button('Consultar estado',onReload,{primary:true,recovery:true})));return root;}
 if(state.phase==='applied_stale'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Guardado confirmado'}),el('p',{text:'Falta actualizar la lectura vigente antes de editar. No volveremos a enviar el guardado.'}),button('Actualizar lectura',onReload,{primary:true,recovery:true})));return root;}
 if(state.phase==='draft_stale'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Hay una versión más reciente'}),el('p',{text:'Tu borrador anterior se conserva. Vuelve a la lista o descártalo para ver la información vigente.'}),button(focusTarget?'Volver al proyecto':'Volver a la lista',focusTarget?onClose:()=>onBrowse?.(state.screen),{recovery:true}),button('Descartar borrador anterior',onDiscard,{recovery:true})));return root;}
 if(state.phase==='disabled'){root.append(el('section',{class:'ca-card'},el('h2',{text:'Administración no habilitada'}),el('p',{text:'Los controles estarán disponibles cuando se habiliten los permisos y los servicios de esta empresa.'})));return root;}
 if(state.phase==='error'||!state.snapshot||!state.scope){root.append(el('section',{class:'ca-card'},el('h2',{text:'No se pudo comprobar esta empresa'}),el('p',{text:'Actualiza el acceso antes de continuar.'}),button('Volver a consultar',onReload,{recovery:true})));return root;}
 const snapshot=state.snapshot,taskScreen=state.screen==='tasks',kind=taskScreen?'task':'project',management=state.scope[taskScreen?'can_manage_tasks':'can_manage_projects']===true;
 if(!focusTarget)root.append(el('nav',{class:'ca-actions','aria-label':'Administración de operaciones'},button('Proyectos',()=>onBrowse?.('projects')),button('Tareas',()=>onBrowse?.('tasks'))));
 const rows=taskScreen?snapshot.tasks:snapshot.projects;
 if(!['new','edit'].includes(state.mode)){
  const heading=el('div',{class:'ca-heading'},el('h2',{text:taskScreen?'Tareas':'Proyectos'}));if(management)heading.append(button(taskScreen?'Nueva tarea':'Nuevo proyecto',()=>onNew?.(kind),{primary:true}));root.append(heading);
  if(!rows.length){root.append(el('p',{class:'ca-empty',text:taskScreen?'No hay tareas en esta empresa.':'No hay proyectos en esta empresa.'}));return root;}
  const table=el('table',{class:'co-table'}),head=el('thead'),tr=el('tr');for(const caption of taskScreen?['Tarea','Proyecto y servicio','Estado','Acciones']:['Proyecto','Estado','Acciones'])tr.append(el('th',{scope:'col',text:caption}));head.append(tr);table.append(head);const body=el('tbody');
  for(const row of rows){const line=el('tr'),canManageRow=management&&(taskScreen?row.editability.metadata:row.can_edit);line.append(el('td',{text:row.title}));if(taskScreen){const project=snapshot.projects.find(p=>p.id===row.project_id),service=snapshot.services.find(s=>s.id===row.service_id);line.append(el('td',{text:(project?.title??'Proyecto')+' · '+(service?.title??'Servicio')}));}line.append(el('td',{text:taskScreen?({pending:'Pendiente',in_progress:'En curso',blocked:'Bloqueada',completed:'Completada',not_applicable:'No aplica'}[row.status]??row.status):row.status==='active'?'Activo':'Archivado'}));const actions=el('td');if(canManageRow)actions.append(button('Editar',()=>onSelect?.(kind,row.id)));else actions.append(el('span',{text:taskScreen?row.editability.reason||'Sin permiso de edición.':'Requiere permisos sobre todas las empresas del proyecto.'}));line.append(actions);body.append(line);}
  table.append(body);root.append(el('div',{class:'ca-card co-table-wrap'},table));return root;
 }
 const old=state.mode==='edit'?rows.find(r=>r.id===state.selectedId):null;
 if(state.mode==='edit'&&!old){root.append(el('p',{role:'alert',text:'El registro ya no está disponible.'}));return root;}
 const model=draft?structuredClone(draft):taskScreen?{kind,id:old?.id??null,revision:old?.revision??0,title:old?.title??'',projectId:old?.project_id??'',serviceId:old?.service_id??'',stageId:old?.stage_id??'',starts_on:old?.starts_on??null,due_on:old?.due_on??null,assignee:{kind:old?'keep':'unassigned'}}:{kind,id:old?.id??null,revision:old?.revision??0,title:old?.title??'',development_route:old?.development_route??null,disposition:old?.disposition??'undecided',bindingMode:old?'keep':'select',rawClientId:'',rawContactId:null};
 const editable=management&&(!old||(taskScreen?old.editability.metadata:old.can_edit)),disabled=!canEdit||blocked||busy||!editable;
 const form=el('form',{class:'ca-card co-form'});form.append(el('h2',{text:(old?'Editar ':'Crear ')+(taskScreen?'tarea':'proyecto')}));
 const announce=el('p',{role:'alert'}),remember=()=>act(onDraft)(structuredClone(model));
 const field=(caption,node,hint=null)=>el('label',{class:'co-field'},el('span',{text:caption}),node,hint?el('small',{text:hint}):null);
 const title=el('input',{'data-focus-key':'company-operation:'+firmKey+':'+model.id+':title',type:'text',required:true,maxLength:taskScreen?500:240,value:model.title,disabled});title.addEventListener('input',()=>{if(live()&&!disabled&&!busy&&!blocked&&canEdit){model.title=title.value;remember();}});form.append(field('Nombre',title));
 const option=(value,label)=>el('option',{value,text:label});
 function selectField(caption,value,options,changed,{locked=false,hint=null}={}){const n=el('select',{'data-focus-key':'company-operation:'+firmKey+':'+model.id+':'+caption,disabled:disabled||locked});n.append(...options.map(([v,label])=>option(v,label)));n.value=value;n.addEventListener('change',()=>{if(!n.disabled)act(()=>{changed(n.value);remember();})();});form.append(field(caption,n,hint));return n;}
 if(taskScreen){
  let serviceSelect,stageSelect,assigneeSelect,refreshAssignees=()=>{};
  const fill=(node,options,value)=>{node.replaceChildren(...options.map(([v,l])=>option(v,l)));node.value=value;};
  const refreshStages=()=>{if(stageSelect)fill(stageSelect,[['','Selecciona una etapa'],...snapshot.stages.filter(s=>s.service_id===model.serviceId).map(s=>[s.id,s.title])],model.stageId);};
  const refreshServices=()=>{if(serviceSelect)fill(serviceSelect,[['','Selecciona un servicio'],...snapshot.services.filter(s=>s.active&&s.project_id===model.projectId).map(s=>[s.id,s.title])],model.serviceId);refreshStages();};
  selectField('Proyecto',model.projectId,[['','Selecciona un proyecto'],...snapshot.projects.filter(p=>p.status==='active').map(p=>[p.id,p.title])],v=>{model.projectId=v;model.serviceId='';model.stageId='';refreshServices();refreshAssignees();},{locked:Boolean(old)});
  serviceSelect=selectField('Servicio',model.serviceId,[['','Selecciona un servicio'],...snapshot.services.filter(s=>s.active&&s.project_id===model.projectId).map(s=>[s.id,s.title])],v=>{model.serviceId=v;model.stageId='';refreshStages();},{locked:Boolean(old)});
  stageSelect=selectField('Etapa',model.stageId,[['','Selecciona una etapa'],...snapshot.stages.filter(s=>s.service_id===model.serviceId).map(s=>[s.id,s.title])],v=>{model.stageId=v;},{locked:Boolean(old)});
  for(const [key,caption]of [['starts_on','Inicio'],['due_on','Vencimiento']]){const n=el('input',{'data-focus-key':'company-operation:'+firmKey+':'+model.id+':'+key,type:'date',value:model[key]??'',disabled:disabled||Boolean(old&&!old.editability.dates)});n.addEventListener('change',()=>{if(!n.disabled)act(()=>{model[key]=n.value||null;remember();})();});form.append(field(caption,n,old&&!old.editability.dates?'Las fechas de esta tarea se calculan por su dependencia.':null));}
  const assignmentOptions=()=>[...(old?[['keep','Conservar asignación actual'+(old.assignee_label?' · '+old.assignee_label:'')]]:[]),...snapshot.assignee_options.filter(a=>a.kind!=='client'||Boolean(snapshot.projects.find(p=>p.id===model.projectId)?.client_id)).map(a=>[a.kind==='user'?'user:'+a.user_id:a.kind,a.label])],assignmentValue=()=>model.assignee.kind==='user'?'user:'+model.assignee.user_id:model.assignee.kind;
  assigneeSelect=selectField('Asignación',assignmentValue(),assignmentOptions(),v=>{model.assignee=v.startsWith('user:')?{kind:'user',user_id:v.slice(5)}:{kind:v};},{locked:Boolean(old&&!old.editability.assignment)});
  refreshAssignees=()=>{const options=assignmentOptions();if(!options.some(([value])=>value===assignmentValue()))model.assignee={kind:old?'keep':'unassigned'};fill(assigneeSelect,options,assignmentValue());};
  if(old?.editability.reason)form.append(el('p',{text:old.editability.reason}));
  form.append(el('p',{text:'El estado y las dependencias conservan sus controles actuales; este formulario edita los datos de la tarea.'}));
 }else{
  const routeField=selectField('Modalidad Northreach',model.development_route??'',[['','Por definir'],['shovel_ready','Shovel Ready'],['from_scratch','Desde cero']],v=>{model.development_route=v||null;});
  const dispositionField=selectField('Destino del inmueble',model.disposition,[['undecided','Por decidir'],['sell','Vender'],['retain','Conservar']],v=>{model.disposition=v;});
  const property=el('details',{class:'co-property'});
  property.open=['northreach','amplify'].includes(firmKey)||model.development_route!=null||model.disposition!=='undecided';
  property.append(el('summary',{text:'Datos del inmueble'}),el('div',{class:'co-property-fields'},routeField.parentElement,dispositionField.parentElement));
  title.parentElement.classList.add('co-title');
  let clientSelect,contactSelect;
  const refreshBinding=()=>{const selecting=model.bindingMode==='select';if(clientSelect)clientSelect.disabled=disabled||!selecting;if(contactSelect){contactSelect.disabled=disabled||!selecting;const choice=snapshot.client_choices.find(c=>c.raw_client_id===model.rawClientId);contactSelect.replaceChildren(option('','Sin contacto'),...(choice?.contacts??[]).map(c=>option(c.raw_contact_id,c.label)));contactSelect.value=model.rawContactId??'';}};
  if(old)selectField('Cliente y contacto',model.bindingMode,[['keep','Conservar relación actual'],['select','Seleccionar otra relación disponible']],v=>{model.bindingMode=v;refreshBinding();});
  clientSelect=selectField('Cliente',model.rawClientId,[['','Selecciona un cliente'],...snapshot.client_choices.map(c=>[c.raw_client_id,c.display_name])],v=>{model.rawClientId=v;model.rawContactId=null;refreshBinding();},{locked:model.bindingMode!=='select'});
  const choice=snapshot.client_choices.find(c=>c.raw_client_id===model.rawClientId);
  contactSelect=selectField('Contacto',model.rawContactId??'',[['','Sin contacto'],...(choice?.contacts??[]).map(c=>[c.raw_contact_id,c.label])],v=>{model.rawContactId=v||null;},{locked:model.bindingMode!=='select'});
  const contactHint=el('small',{role:'status'});
  const updateContactHint=()=>{
   const client=snapshot.client_choices.find(item=>item.raw_client_id===model.rawClientId);
   if(addContact)addContact.disabled=disabled||!client;
   contactSelect.disabled=disabled||model.bindingMode!=='select'||!client?.contacts.length;
   contactHint.textContent=model.bindingMode!=='select'?'':!client?'Selecciona primero el cliente.':client.contacts.length?'':'Este cliente no tiene contactos disponibles en esta empresa.';
  };
  let addContact;
  if(!old&&typeof onProjectRecord==='function'){
   const open=kind=>{remember();onProjectRecord(kind);};
   const addClient=button('+ Crear cliente',()=>open('client'));
   addContact=button('+ Agregar contacto',()=>open('contact'));
   addClient.disabled=disabled;
   for(const [select,action] of [[clientSelect,addClient],[contactSelect,addContact]]){
    const field=select.parentElement;
    const group=el('div',{class:'co-relation'});
    field.replaceWith(group);group.append(field,action);
   }
  }
  contactSelect.parentElement.append(contactHint);updateContactHint();
  form.addEventListener('change',updateContactHint);
  form.append(property);
  if(old)form.append(el('p',{text:'Conservar relación actual mantiene los identificadores de cliente y contacto del proyecto.'}));
  if(!snapshot.client_choices.length&&(old||typeof onProjectRecord!=='function'))form.append(el('p',{text:old?'No hay otras relaciones disponibles. Puedes conservar la relación actual.':'No hay clientes disponibles para crear un proyecto con este permiso.'}));
 }
 const saveButton=el('button',{type:'submit',class:'ca-primary',text:old?'Guardar cambios':'Crear '+(taskScreen?'tarea':'proyecto'),disabled});
 form.addEventListener('submit',event=>{event.preventDefault();if(disabled||!live()||busy||blocked||!canEdit)return;if(!form.reportValidity())return;announce.textContent='';act(onSave)(structuredClone(model));});
 form.append(announce,el('div',{class:'ca-actions'},button(focusTarget?'Volver al proyecto':'Volver a la lista',focusTarget?onClose:()=>onBrowse?.(state.screen),{recovery:Boolean(focusTarget)}),button('Descartar borrador',onDiscard),saveButton));root.append(form);return root;
}
