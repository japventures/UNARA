/** Settings presentation only. All data, authority and mutations are supplied
 * by the host. No provider, database, identity, cache or delivery calls here. */
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'?value:'';
const own=(value,key)=>Object.hasOwn(value,key);
const revision=value=>Number.isSafeInteger(value)&&value>=0;
const COMPANY_FIELDS=[['legal_name','Razón social',240],['display_name','Nombre comercial',120],['email','Correo de contacto',254,'email'],['phone','Teléfono',40,'tel'],['website','Sitio web (HTTPS)',500,'url'],['address','Dirección',1000,'textarea']];
const NOTICE_EVENTS=[['task_assigned','Tareas asignadas','Cuando se te asigna una tarea.'],['task_due','Fechas de tareas','Cuando una tarea necesita atención por su fecha.'],['service_milestone','Hitos de servicio','Cuando se registra un hito de coordinación.'],['document_uploaded','Documentos','Cuando se registra un documento.'],['signature_completed','Firmas','Cuando se confirma una firma por la fuente correspondiente.']];
const NOTICE_CHANNELS=[['in_app','Dentro del portal','Preferencia de avisos en UNARA.'],['email','Correo electrónico','Preferencia de aviso por correo.']];
const TEAM_ROLES=[['overview','Equipo · Vista general (sólo lectura)'],['admin','Admin · Acceso global']];
const ACCOUNT_LABELS={confirmed:'Correo confirmado',pending:'Pendiente de confirmar',blocked:'Cuenta bloqueada',client:'Cuenta de cliente'};
let sequence=0;

function elements(document){
 if(!document?.createElement)throw new TypeError('Falta el contenedor de configuración.');
 const el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const [key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const button=(label,callback,{primary=false,disabled=false,action,link=false}={})=>{const node=el('button',{type:'button',class:link?'sp-link':primary?'sp-primary':'sp-secondary',text:label,disabled:disabled||typeof callback!=='function'});if(action)node.setAttribute('data-settings-action',action);node.addEventListener('click',()=>{if(!node.disabled)callback();});return node;};
 return {el,button,prefix:'sp-'+(++sequence)};
}
function header(ui,title,description,{onClose,busy=false}={}){const {el,button}=ui;return el('header',{class:'sp-heading'},el('div',{},el('h1',{text:title,tabIndex:-1}),el('p',{text:description})),typeof onClose==='function'?button('Volver al portal',onClose,{disabled:busy,action:'close-settings'}):null);}
function statusMessage(ui,status,record,message){
 const {el}=ui;
 if(status==='loading')return el('p',{class:'sp-status',role:'status',text:message||'Consultando preferencias…'});
 if(status==='error')return el('p',{class:'sp-status is-error',role:'alert',text:message||'No se pudo confirmar la lectura. Actualiza antes de guardar.'});
 if(status!=='ready'||!record)return el('p',{class:'sp-status',role:'status',text:message||'Las preferencias todavía no están disponibles.'});
 return message?el('p',{class:'sp-status',role:'status',text:message}):null;
}
function nullable(value,max,{multiline=false,email=false,website=false}={}){
 let result=text(value).trim();const controls=multiline?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/;
 if(result.length>max||controls.test(text(value)))throw Error('Revisa este campo y su longitud.');if(!result)return null;
 if(email){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))throw Error('Escribe un correo válido.');result=result.toLowerCase();}
 if(website){try{const url=new URL(result);if(url.protocol!=='https:'||!url.hostname||url.username||url.password)throw Error();}catch{throw Error('Escribe una dirección web HTTPS válida.');}}
 return result;
}
function basePanel({document,record,draft,draftExpectedRevision,status='idle',busy=false,saveBlocked=false,message='',onDraft,onSave,onDiscard,onClose,onReload,firmKey},scope,title,description,fields){
 const ui=elements(document),{el,button,prefix}=ui;
 const sameScope=object(record)&&record.scope===scope&&revision(record.revision)&&object(record.values)&&(scope==='notifications'?record.firm_key==null:record.firm_key===firmKey);
 const hasDraft=object(draft)&&Object.keys(draft).length>0,tracked=hasDraft&&draftExpectedRevision!==undefined,staleDraft=tracked&&sameScope&&(!revision(draftExpectedRevision)||draftExpectedRevision!==record.revision);
 const canonical=sameScope?record.values:null,ready=status==='ready'&&sameScope,disabled=busy||saveBlocked||staleDraft||!ready,inputs=new Map();
 const root=el('section',{class:'unara-settings-panel','aria-label':title,'aria-busy':busy||status==='loading'?'true':'false'}),form=el('form',{class:'sp-form'});form.noValidate=true;
 const feedback=el('p',{class:'sp-feedback',role:'alert',hidden:true});
 root.append(header(ui,title,description,{onClose,busy}));const statusNode=statusMessage(ui,status,canonical,message);if(statusNode)root.append(statusNode);if(saveBlocked&&!busy)root.append(el('p',{class:'sp-status is-error',role:'alert',text:'Falta confirmar el resultado anterior. Actualiza antes de volver a guardar.'}));
 if(staleDraft)root.append(el('p',{class:'sp-status is-error',role:'alert',text:'La revisión cambió después de iniciar este borrador. Se conservaron tus datos; descarta el borrador y revisa la versión actual antes de guardar.'}));
 form.append(feedback);
 const initial=key=>own(object(draft)?draft:{},key)?draft[key]:canonical?.[key];
 function inputField(key,label,{type='text',max=240,options,help,readonly=false,wide=false,fixed}={}){
  const id=prefix+'-'+key;let node;
  if(options){node=el('select',{id,name:key,disabled:disabled||readonly},options.map(([value,label])=>el('option',{value,text:label})));node.value=text(initial(key));}
  else if(type==='textarea'){node=el('textarea',{id,name:key,maxLength:max,disabled:disabled||readonly});node.value=text(initial(key));}
  else{node=el('input',{id,name:key,type,maxLength:max,disabled:disabled||readonly,readOnly:readonly});node.value=fixed===undefined?text(initial(key)):fixed;}
  node.setAttribute('data-settings-field',key);inputs.set(key,{node,readonly});
  const row=el('label',{class:'sp-field'+(wide?' sp-wide':''),htmlFor:id},el('span',{text:label}),node);
  if(help)row.append(el('small',{class:'sp-help',text:help}));return row;
 }
 function toggle(key,label,description){
  const node=el('input',{type:'checkbox',name:key,checked:initial(key)===true,disabled,id:prefix+'-'+key});node.setAttribute('data-settings-field',key);inputs.set(key,{node,readonly:false});
  return el('label',{class:'sp-toggle',htmlFor:node.id},el('span',{class:'sp-toggle-copy'},el('strong',{text:label}),el('small',{text:description})),node);
 }
 const capture=()=>Object.fromEntries([...inputs].map(([key,{node}])=>[key,node.type==='checkbox'?node.checked:node.value]));
 let discardControl=null;
 const change=()=>{if(disabled)return;feedback.hidden=true;feedback.textContent='';for(const{node}of inputs.values())node.removeAttribute('aria-invalid');if(discardControl)discardControl.disabled=false;onDraft?.(capture());};
 const bag={ui,form,card:(heading,description,...contents)=>el('section',{class:'sp-card'},el('h2',{text:heading}),description?el('p',{class:'sp-muted',text:description}):null,...contents),inputField,toggle,capture};
 const config=fields(bag);
 for(const{node,readonly}of inputs.values())if(!readonly)for(const event of ['input','change'])node.addEventListener(event,change);
 const save=el('button',{type:'submit',class:'sp-primary',text:busy?'Guardando…':'Guardar preferencias',disabled:disabled||typeof onSave!=='function'});save.setAttribute('data-settings-action','save-'+scope);
 const refresh=button(status==='error'?'Reintentar consulta':'Actualizar',onReload,{disabled:busy||status==='loading',action:'reload-'+scope});
 discardControl=typeof onDiscard==='function'?button('Descartar borrador',onDiscard,{disabled:busy||saveBlocked||!hasDraft,action:'discard-'+scope}):null;
 form.append(el('footer',{class:'sp-actions'},el('p',{class:'sp-help',text:canonical?record.revision===0?'Preferencias iniciales; aún no se han guardado cambios.':'Revisión confirmada: '+record.revision:'Consulta pendiente.'}),el('div',{class:'sp-action-buttons'},refresh,discardControl,save)));
 form.onsubmit=event=>{event.preventDefault();if(save.disabled)return;let values;try{values=config.validate(capture());}catch(cause){feedback.textContent=cause.message||'Revisa los campos señalados.';feedback.hidden=false;const field=inputs.get(cause.field);if(field){field.node.setAttribute('aria-invalid','true');field.node.focus?.();}return;}onSave({expectedRevision:tracked?draftExpectedRevision:record.revision,values});};
 root.append(form);return root;
}
function fieldError(field,operation){try{return operation();}catch(cause){cause.field=field;throw cause;}}

export function renderCompanyPreferences(props={}){
 return basePanel(props,'company','Empresa','Edita los datos de contacto y la información comercial de la empresa seleccionada.',({ui:{el},form,card,inputField})=>{
  const inputs=COMPANY_FIELDS.map(([key,label,max,type])=>inputField(key,label,{max,type:type||'text',wide:key==='address',help:key==='website'?'Usa una dirección que comience con https://.':null}));
  form.append(card('Datos de la empresa','Los datos se guardan para la empresa seleccionada. No cambian los permisos ni las cuentas de acceso.',el('div',{class:'sp-fields'},inputs)));
  return {validate(values){return Object.fromEntries(COMPANY_FIELDS.map(([key,,max,type])=>[key,fieldError(key,()=>nullable(values[key],max,{multiline:type==='textarea',email:type==='email',website:type==='url'}))]));}};
 });
}
export function renderDocumentPreferences(props={}){
 return basePanel(props,'documents','Documentos','Define una convención sugerida para los nombres y títulos de documentos.',({ui:{el},form,card,inputField})=>{
  const prefix=inputField('document_prefix','Prefijo de empresa',{max:20,help:'Entre 1 y 20 caracteres: A–Z, números, guion o guion bajo.'});
  const pattern=inputField('naming_pattern','Convención de nombre',{options:[['client_partner_document','Cliente · Empresa · Documento'],['client_partner_document_date','Cliente · Empresa · Documento · Fecha']]});
  const visibility=inputField('default_visibility','Visibilidad predeterminada',{readonly:true,fixed:'private',help:'Privada. Esta preferencia no concede acceso a archivos.'});
  const tips=inputField('title_tips','Indicaciones para títulos · opcional',{type:'textarea',max:500,wide:true});
  form.append(card('Nomenclatura','Estas convenciones son sugerencias; no renombran archivos ni modifican su visibilidad real.',el('div',{class:'sp-fields'},prefix,pattern,visibility,tips)),card('Ejemplo de convención',null,el('p',{class:'sp-help',text:'Cliente_Empresa_Contrato o Cliente_Empresa_Contrato_AAAA-MM-DD'})));
  return {validate(values){const document_prefix=text(values.document_prefix).trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(document_prefix))throw Object.assign(Error('Escribe un prefijo válido.'),{field:'document_prefix'});if(!['client_partner_document','client_partner_document_date'].includes(values.naming_pattern))throw Object.assign(Error('Selecciona una convención válida.'),{field:'naming_pattern'});return {document_prefix,naming_pattern:values.naming_pattern,default_visibility:'private',title_tips:fieldError('title_tips',()=>nullable(values.title_tips,500,{multiline:true}))};}};
 });
}
export function renderNotificationPreferences(props={}){
 return basePanel(props,'notifications','Notificaciones','Administra tus preferencias personales de avisos.',({ui:{el},form,card,toggle})=>{
  form.append(card('Qué avisos prefieres','Selecciona los tipos de novedades que te interesan.',el('div',{class:'sp-toggles'},NOTICE_EVENTS.map(row=>toggle(...row)))),card('Canales','Estas preferencias se guardan; las entregas automáticas de avisos todavía están pendientes de conexión.',el('div',{class:'sp-toggles'},NOTICE_CHANNELS.map(row=>toggle(...row)))));
  return {validate(values){return Object.fromEntries([...NOTICE_EVENTS,...NOTICE_CHANNELS].map(([key])=>[key,values[key]===true]));}};
 });
}

export function renderGoogleConnections({document,onClose}={}){
 const ui=elements(document),{el}=ui,root=el('section',{class:'unara-settings-panel','aria-label':'Correo y calendario'});
 root.append(header(ui,'Correo y calendario','Consulta el estado de las conexiones con Google.',{onClose}),el('div',{class:'sp-grid'},...[
  ['Gmail','G','Conectar el correo permitirá una integración futura con el flujo de comunicación.'],
  ['Google Calendar','31','Conectar el calendario permitirá una integración futura con fechas y reuniones.']
 ].map(([title,mark,copy])=>el('section',{class:'sp-card sp-connection'},el('span',{class:'sp-connection-mark','aria-hidden':'true',text:mark}),el('div',{class:'sp-connection-copy'},el('h2',{text:title}),el('span',{class:'sp-badge',text:'Pendiente de conectar Google'}),el('p',{class:'sp-muted',text:copy}))))),el('p',{class:'sp-help',text:'La conexión OAuth aún no está habilitada. UNARA no consulta tu correo ni tu calendario desde esta sección.'}));return root;
}

export function renderTeamSettings({document,rows=[],draft={},status='idle',busy=false,saveBlocked=false,message='',lookupState={},inviteStatus={},currentUserId=null,onDraft,onLookup,onSave,onInvite,onReload,onClose}={}){
 const ui=elements(document),{el,button,prefix}=ui,ready=status==='ready'&&Array.isArray(rows),disabled=busy||saveBlocked||!ready,entries=Array.isArray(rows)?rows:[],savedDraft=object(draft)?draft:{};
 lookupState=object(lookupState)?lookupState:{};inviteStatus=object(inviteStatus)?inviteStatus:{};
 const root=el('section',{class:'unara-settings-panel','aria-label':'Equipo','aria-busy':busy||status==='loading'?'true':'false'});
 let lookupEmail=own(savedDraft,'lookupEmail')?text(savedDraft.lookupEmail):text(lookupState.user?.email),inviteEmail=text(savedDraft.inviteEmail),rowDrafts=object(savedDraft.rows)?{...savedDraft.rows}:{};
 const remember=()=>{if(!busy)onDraft?.({lookupEmail,inviteEmail,rows:structuredClone(rowDrafts)});};
 root.append(header(ui,'Equipo','Gestiona el acceso interno al portal entre las cuentas existentes.',{onClose,busy}));const statusNode=statusMessage(ui,status,ready?entries:null,message);if(statusNode)root.append(statusNode);if(saveBlocked&&!busy)root.append(el('p',{class:'sp-status is-error',role:'alert',text:'Falta confirmar el resultado anterior. Actualiza el equipo antes de modificar otra cuenta.'}));
 const roles=el('section',{class:'sp-card'},el('h2',{text:'Alcance del acceso'}),el('p',{class:'sp-muted',text:'Admin: acceso global, incluida información confidencial y administración. Equipo · Vista general: sólo lectura de la vista general. Estos son permisos internos, no acceso de cliente.'}));
 root.append(roles);
 function rowEditor(row){
  const key=row.user_id;let stored=object(rowDrafts[key])?rowDrafts[key]:null,stale=stored!==null&&stored.expectedRevision!==row.revision;
  const allowed=!disabled&&row.can_change===true&&key!==currentUserId&&revision(row.revision)&&typeof onSave==='function';
  const label=display=>text(display)||'Cuenta sin nombre',name=el('div',{class:'sp-team-name'},el('strong',{text:label(row.display_name||row.email)}),row.email?el('small',{text:row.email}):null);
  const role=el('select',{'aria-label':'Rol de '+label(row.display_name||row.email),disabled:!allowed},TEAM_ROLES.map(([value,label])=>el('option',{value,text:label})));role.value=stored?.role??row.role;role.setAttribute('data-settings-field','team-role-'+key);
  const active=el('input',{type:'checkbox','aria-label':'Acceso activo de '+label(row.display_name||row.email),checked:stored?stored.active===true:row.active===true,disabled:!allowed});active.setAttribute('data-settings-field','team-active-'+key);
  const save=button('Guardar',()=>onSave({user_id:key,expectedRevision:stored?.expectedRevision??row.revision,role:role.value,active:active.checked}),{primary:true,disabled:true,action:'save-team-'+key});
  const staleNotice=el('p',{class:'sp-help',hidden:!stale,text:'La revisión cambió. Descarta este borrador y revisa la fila.'});
  const reset=button('Descartar',()=>{delete rowDrafts[key];stored=null;stale=false;staleNotice.hidden=true;role.value=row.role;active.checked=row.active===true;remember();update();},{link:true,disabled:!allowed||!stored,action:'reset-team-'+key});
  function update(){const dirty=role.value!==row.role||active.checked!==(row.active===true);save.disabled=!allowed||stale||!dirty||!TEAM_ROLES.some(([key])=>key===role.value);reset.disabled=!allowed||!dirty&&!stale;}
  function changed(){if(!allowed)return;stored={expectedRevision:stored?.expectedRevision??row.revision,role:role.value,active:active.checked};rowDrafts[key]=stored;remember();update();}
  role.addEventListener('change',changed);active.addEventListener('change',changed);update();
  const actions=el('div',{},save,reset,staleNotice);
  return el('tr',{},el('td',{},name),el('td',{},el('span',{class:'sp-badge'+(row.account_status==='confirmed'?' is-active':''),text:ACCOUNT_LABELS[row.account_status]||'Estado no informado'})),el('td',{},role),el('td',{},active),el('td',{},actions,row.can_change!==true||key===currentUserId?el('p',{class:'sp-help',text:'No editable'}):null));
 }
 function table(entries){return el('div',{class:'sp-table-wrap',tabIndex:0,role:'region','aria-label':'Cuentas internas; desplazamiento horizontal'},el('table',{class:'sp-table'},el('thead',{},el('tr',{},['Cuenta','Estado de cuenta','Rol','Activo','Acciones'].map(title=>el('th',{scope:'col',text:title})))),el('tbody',{},entries.map(rowEditor))));}
 const tableCard=el('section',{class:'sp-card'},el('h2',{text:'Cuentas del equipo'}));
 if(ready&&entries.length)tableCard.append(table(entries));else tableCard.append(el('p',{class:'sp-empty',text:ready?'No hay cuentas internas registradas.':'La lista todavía no está disponible.'}));
 tableCard.append(el('div',{class:'sp-actions'},button('Actualizar equipo',onReload,{disabled:busy||status==='loading',action:'reload-teams'})));root.append(tableCard);
 const emailForm=(id,label,value,available,actionText,onInput,onAction)=>{
  const input=el('input',{id:prefix+'-'+id,type:'email',maxLength:254,value,disabled:!available,autocomplete:'email'});input.setAttribute('data-settings-field',id);
  input.addEventListener('input',()=>onInput(input.value));const error=el('p',{class:'sp-feedback',role:'alert',hidden:true});
  const form=el('form',{class:'sp-form'},el('label',{class:'sp-field',htmlFor:input.id},el('span',{text:label}),input),error);form.noValidate=true;
  const submit=el('button',{type:'submit',class:'sp-primary',disabled:!available,text:actionText});submit.setAttribute('data-settings-action',id);form.append(el('div',{class:'sp-action-buttons'},submit));
  form.onsubmit=event=>{event.preventDefault();if(submit.disabled)return;let email;try{email=nullable(input.value,254,{email:true});if(!email)throw Error('Escribe el correo de la cuenta.');}catch(cause){error.textContent=cause.message;error.hidden=false;input.focus?.();return;}error.hidden=true;onAction(email);};return form;
 };
 const lookup=el('section',{class:'sp-card'},el('h2',{text:'Agregar una cuenta existente'}),el('p',{class:'sp-muted',text:'Busca por correo exacto. Consultar una cuenta no cambia sus permisos.'})),lookupResult=el('div',{'aria-live':'polite'});
 lookup.append(emailForm('lookup-team','Correo de la cuenta existente',lookupEmail,!disabled&&lookupState.status!=='loading'&&typeof onLookup==='function','Buscar cuenta',value=>{lookupEmail=value;remember();lookupResult.replaceChildren(el('p',{class:'sp-help',text:'Busca este correo nuevamente antes de modificar una cuenta.'}));},onLookup));
 if(lookupState.status==='loading')lookupResult.append(el('p',{class:'sp-help',role:'status',text:'Buscando cuenta…'}));
 if(lookupState.status==='error')lookupResult.append(el('p',{class:'sp-feedback',role:'alert',text:'No se pudo confirmar la búsqueda. Intenta consultarla de nuevo.'}));
 if(lookupState.status==='ready'){
  const user=lookupState.user;
  if(!user)lookupResult.append(el('p',{class:'sp-empty',text:'No se encontró una cuenta existente para ese correo.'}));
  else if(text(user.email).toLowerCase()!==lookupEmail.trim().toLowerCase())lookupResult.append(el('p',{class:'sp-help',text:'Busca este correo nuevamente antes de modificar una cuenta.'}));
  else if(entries.some(row=>row.user_id===user.user_id))lookupResult.append(el('p',{class:'sp-help',text:'La cuenta ya figura en el equipo. Puedes revisar su fila.'}));
  else lookupResult.append(table([user]));
 }
 lookup.append(lookupResult);root.append(lookup);
 const invitation=el('section',{class:'sp-card'},el('h2',{text:'Invitar una cuenta nueva'}),el('p',{class:'sp-muted',text:'La invitación crea una cuenta pendiente. Un administrador deberá habilitar después su acceso a Vista general; no concede acceso a clientes.'}));
 const inviteReady=inviteStatus.ready===true&&typeof onInvite==='function';
 if(!inviteReady)invitation.append(el('p',{class:'sp-status',role:'status',text:text(inviteStatus.message)||'Invitaciones pendientes de conectar con el servicio de correo.'}));
 invitation.append(emailForm('invite-team','Correo de la nueva cuenta',inviteEmail,!disabled&&inviteReady,'Invitar como Vista general',value=>{inviteEmail=value;remember();},onInvite));root.append(invitation);return root;
}
