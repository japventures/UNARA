/**
 * Presentation only for the host's already-authorized operational-task snapshot.
 * No RPC, authentication, storage, HTML injection, or permission inference.
 *
 * renderOperationalTasks({
 *   document, firmKey, projectId=null,
 *   read: {projects:[{id,title,can_assign_client}], tasks:[{
 *     id,task_kind:'operational',firm_key,project_id,title,status,revision,
 *     starts_on,due_on,optional:false,assignment:{kind,user_id?,label?},
 *     created_at,updated_at,completed_at
 *   }], assignee_options:[{kind:'user',user_id,label}]},
 *   scope: {can_manage_operational_tasks:boolean,can_change_status:boolean},
 *   busy=false,pending=false,error='',message='',mode='list',draft=null,
 *   query='',statusFilter='all',statusDrafts={},isCurrent=()=>true,
 *   onDraft, onCreate, onEdit, onSave, onStatus, onStatusDraft,
 *   onRefresh, onBack, onQuery, onFilter
 * }) -> HTMLElement
 *
 * The host must supply scope/read only after its own proof/DTO checks. If they
 * carry firm_key, it must match firmKey. busy or missing proof hides cached rows.
 * assignee_options must contain only currently active, authorized users. Edit
 * may retain its exact original assigned user via a keep-only option; that
 * historical assignee is never offered when creating another task.
 * Client is offered only when the selected project has can_assign_client=true.
 *
 * onCreate() and onEdit(task) request a route/mode change, never a mutation.
 * onDraft(draft) remembers local edits; it must not save them automatically.
 * onSave(draft,{mode,task}) and onStatus(task,status) require an explicit submit.
 * onStatusDraft(task,{revision,status}) optionally preserves unsaved row state.
 * The host must still enforce identity, scope, revisions and idempotency.
 * Draft fields: id,revision,firm_key,project_id,task_kind,optional,title,status,
 * starts_on,due_on,assignment. Dates are ISO strings or null; assignment is
 * {kind:'unassigned'}, {kind:'client'} or {kind:'user',user_id}.
 * Edit keeps the task's project binding fixed. Missing/stale records cannot save.
 */

export const OPERATIONAL_STATUSES=Object.freeze({
 pending:'Por iniciar',in_progress:'En curso',blocked:'Bloqueada',completed:'Completada'
});

const FIRMS=Object.freeze({vision_accounts:'Vision Accounts',legalkey:'LegalKey',northreach:'Northreach',amplify:'Amplify',smartketing:'Smartketing',umber:'Umber'});
const array=value=>Array.isArray(value)?value:[];
const text=value=>typeof value==='string'?value:'';
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const status=value=>Object.hasOwn(OPERATIONAL_STATUSES,value);
const fold=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
const cleanTitle=value=>typeof value==='string'&&value.trim().length>0&&[...value.trim()].length<=500&&!/[\u0000-\u001f\u007f]/.test(value);
let viewSequence=0;
function calendarDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const year=Number(value.slice(0,4)),stamp=Date.parse(value+'T12:00:00Z');
 return year>=1&&Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value;
}
function assignmentKey(value){
 if(value?.kind==='unassigned')return 'unassigned';
 if(value?.kind==='client')return 'client';
 return value?.kind==='user'&&text(value.user_id)?'user:'+value.user_id:'';
}
function copyAssignment(value){
 return value?.kind==='user'?{kind:'user',user_id:text(value.user_id)}:
 value?.kind==='client'?{kind:'client'}:value?.kind==='unassigned'?{kind:'unassigned'}:{kind:''};
}
function dateLabel(value){
 return calendarDate(value)?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')):'';
}

export function renderOperationalTasks({document:doc,firmKey,projectId=null,read=null,scope=null,busy=false,pending=false,error='',message='',mode='list',draft=null,query='',statusFilter='all',statusDrafts={},isCurrent,onDraft,onCreate,onEdit,onSave,onStatus,onStatusDraft,onRefresh,onBack,onQuery,onFilter}={}){
 if(!doc?.createElement)throw TypeError('Falta el documento para mostrar las tareas operativas.');
 const el=(tag,props={},...children)=>{
  const node=doc.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=String(value??'');
   else if(key==='class')node.className=value;
   else if(key in node)node[key]=value;
   else node.setAttribute(key,String(value));
  }
  for(const child of children.flat())if(child!==null&&child!==undefined)node.append(child.nodeType?child:doc.createTextNode(String(child)));
  return node;
 };
 const icon=name=>{
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
  for(const[key,value]of Object.entries({viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,String(value));
  path.setAttribute('d',({add:'M12 5v14M5 12h14',refresh:'M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1',search:'m21 21-4.3-4.3M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0',edit:'m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z',task:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 13l2 2 5-5',back:'m14 6-6 6 6 6'})[name]||'M5 12h14');
  svg.append(path);return svg;
 };
 const root=el('section',{class:'unara-operational-tasks uot','aria-label':'Tareas operativas','aria-busy':String(busy),'data-operational-firm':text(firmKey)});
 const live=()=>{
  if(!root.isConnected)return false;
  try{return typeof isCurrent!=='function'||isCurrent()===true;}catch{return false;}
 };
 const validScope=plain(scope)&&typeof scope.can_manage_operational_tasks==='boolean'&&typeof scope.can_change_status==='boolean'&&(!Object.hasOwn(scope,'firm_key')||scope.firm_key===firmKey);
 const ready=Object.hasOwn(FIRMS,firmKey)&&validScope&&plain(read)&&Array.isArray(read.projects)&&Array.isArray(read.tasks)&&Array.isArray(read.assignee_options)&&read.complete!==false&&(!Object.hasOwn(read,'firm_key')||read.firm_key===firmKey);
 const manage=ready&&scope.can_manage_operational_tasks===true;
 const changeStatus=ready&&scope.can_change_status===true;
 const projects=ready?array(read.projects).filter(row=>text(row?.id)&&text(row?.title)):[];
 const projectMap=new Map(projects.map(row=>[row.id,row]));
 const projectLocked=typeof projectId==='string'&&projectId.length>0;
 const projectContextAvailable=!projectLocked||projectMap.has(projectId);
 const locked=busy||Boolean(pending)||!ready||!projectContextAvailable;
 const tasks=ready?array(read.tasks).filter(task=>task?.task_kind==='operational'&&task.optional===false&&task.firm_key===firmKey&&text(task.id)&&projectMap.has(task.project_id)&&status(task.status)&&Number.isSafeInteger(task.revision)&&task.revision>0&&(!projectLocked||task.project_id===projectId)):[];
 const button=(label,callback,{primary=false,disabled=false,iconName=null,title=null}={})=>{
  const node=el('button',{type:'button',class:'uot-button'+(primary?' uot-button--primary':''),disabled:disabled||typeof callback!=='function','aria-disabled':String(disabled||typeof callback!=='function'),...(title?{title}:{})});
  if(iconName)node.append(icon(iconName));node.append(el('span',{text:label}));
  node.addEventListener('click',()=>{if(!node.disabled&&live())callback();});return node;
 };
 const canRefresh=!busy&&typeof onRefresh==='function';
 const title=mode==='create'?'Nueva tarea operativa':mode==='edit'?'Editar tarea operativa':'Tareas operativas';
 const heading=el('header',{class:'uot-heading'},el('div',{class:'uot-heading-copy'},el('p',{class:'uot-eyebrow',text:FIRMS[firmKey]||'Empresa'}),el('h2',{text:title}),el('p',{class:'uot-subtitle',text:'Pendientes y actividades del equipo en cada proyecto.'})),el('div',{class:'uot-heading-actions'},button('Actualizar',onRefresh,{disabled:!canRefresh,iconName:'refresh'}),button('Nueva tarea',onCreate,{primary:true,disabled:locked||!manage||mode!=='list',iconName:'add',title:manage?'Crear una tarea operativa':'Sin permiso para crear tareas'})));
 root.append(heading);
 const safeMessage=typeof message==='string'?message:'',safeError=typeof error==='string'?error:typeof error?.message==='string'?error.message:'';
 if(safeMessage)root.append(el('p',{class:'uot-notice',role:'status',text:safeMessage}));
 if(safeError)root.append(el('p',{class:'uot-notice uot-notice--error',role:'alert',text:safeError}));
 if(pending)root.append(el('p',{class:'uot-notice',role:'status',text:'Hay un guardado pendiente de confirmar. Actualiza para consultar su resultado antes de guardar otro cambio.'}));

 function choicesFor(selectedProject){
  const result=[{key:'unassigned',label:'Sin asignar',assignment:{kind:'unassigned'}}],seen=new Set(['unassigned']);
  if(projectMap.get(selectedProject)?.can_assign_client===true){result.push({key:'client',label:'Cliente',assignment:{kind:'client'}});seen.add('client');}
  for(const row of ready?array(read.assignee_options):[]){
   if(row?.kind!=='user'||!text(row.user_id)||!text(row.label))continue;
   const key='user:'+row.user_id;if(seen.has(key))continue;seen.add(key);
   result.push({key,label:row.label,assignment:{kind:'user',user_id:row.user_id}});
  }
  if(mode==='edit'&&source?.project_id===selectedProject&&source.assignment?.kind==='user'){
   const key=assignmentKey(source.assignment);
   if(key&&!seen.has(key))result.push({key,label:'Conservar responsable actual · '+(text(source.assignment.label)||'Usuario asignado'),assignment:{kind:'user',user_id:source.assignment.user_id}});
  }
  return result;
 }
 function loadingPanel(){
  const copy=busy?'Actualizando las tareas autorizadas…':!Object.hasOwn(FIRMS,firmKey)?'Selecciona una empresa disponible.':!projectContextAvailable?'El proyecto no está disponible en esta empresa.':'Actualiza el acceso para consultar las tareas de esta empresa.';
  return el('div',{class:'uot-empty',role:'status'},icon('task'),el('h3',{text:busy?'Actualizando tareas':'Tareas no disponibles'}),el('p',{text:copy}));
 }
 function filterToolbar(){
  const search=el('input',{type:'search',name:'operational_query',value:text(query),maxLength:240,placeholder:'Buscar tarea o proyecto','aria-label':'Buscar tarea o proyecto',disabled:busy||!ready,autocomplete:'off','data-focus-key':'op:'+firmKey+':'+(projectId||'all')+':query'});
  const filter=el('select',{name:'operational_status_filter','aria-label':'Filtrar por estado',disabled:busy||!ready},el('option',{value:'all',text:'Todos los estados'}),...Object.entries(OPERATIONAL_STATUSES).map(([value,label])=>el('option',{value,text:label})));filter.value=status(statusFilter)?statusFilter:'all';
  filter.setAttribute('data-focus-key','op:'+firmKey+':'+(projectId||'all')+':filter');
  const toolbar=el('div',{class:'uot-toolbar',role:'search','aria-label':'Buscar y filtrar tareas'},el('label',{class:'uot-search'},icon('search'),search),el('label',{class:'uot-filter'},el('span',{class:'uot-visually-hidden',text:'Estado'}),filter));
  return {toolbar,search,filter};
 }

 if(mode!=='create'&&mode!=='edit'){
  const {toolbar,search,filter}=filterToolbar(),count=el('p',{class:'uot-count',role:'status','aria-live':'polite'}),list=el('div',{class:'uot-list'});
  root.append(toolbar,count,list);
  if(busy||!ready||!projectContextAvailable){list.append(loadingPanel());return root;}
  function paint(){
   list.replaceChildren();
   const needle=fold(search.value),selected=filter.value;
   const rows=tasks.filter(task=>(selected==='all'||task.status===selected)&&(!needle||fold(task.title+' '+projectMap.get(task.project_id)?.title).includes(needle))).sort((a,b)=>(a.due_on||'9999-12-31').localeCompare(b.due_on||'9999-12-31')||text(a.title).localeCompare(text(b.title),'es',{sensitivity:'base'}));
   count.textContent=rows.length+(rows.length===1?' tarea':' tareas')+(projectLocked?' en este proyecto':' en esta empresa');
   if(!rows.length){list.append(el('div',{class:'uot-empty'},icon('task'),el('h3',{text:tasks.length?'Sin resultados':'Todavía no hay tareas operativas'}),el('p',{text:tasks.length?'Prueba otro estado o una búsqueda diferente.':'Crea una actividad y asígnala al proyecto correspondiente.'})));return;}
   for(const task of rows){
    const remembered=plain(statusDrafts?.[task.id])?statusDrafts[task.id]:null;
    let selectedStatus=remembered&&status(remembered.status)?remembered.status:task.status;
    const stale=Boolean(remembered&&remembered.revision!==task.revision);
    const dates=[calendarDate(task.starts_on)?'Inicio '+dateLabel(task.starts_on):'',calendarDate(task.due_on)?'Vence '+dateLabel(task.due_on):'Sin vencimiento'].filter(Boolean).join(' · ');
    const assignment=task.assignment?.kind==='client'?'Cliente':task.assignment?.kind==='user'?(text(task.assignment.label)||'Usuario asignado'):'Sin asignar';
    const row=el('article',{class:'uot-task','data-operational-task':task.id},el('div',{class:'uot-task-copy'},el('span',{class:'uot-project',text:projectMap.get(task.project_id).title}),el('h3',{text:task.title}),el('p',{class:'uot-task-meta',text:dates}),el('p',{class:'uot-assignee',text:assignment})),el('span',{class:'uot-state','data-status':task.status,text:OPERATIONAL_STATUSES[task.status]}));
    const select=el('select',{name:'operational_status_'+task.id,'aria-label':'Estado de '+task.title,disabled:locked||!changeStatus||stale||typeof onStatus!=='function'},Object.entries(OPERATIONAL_STATUSES).map(([value,label])=>el('option',{value,text:label})));select.value=selectedStatus;
    select.setAttribute('data-focus-key','op:'+firmKey+':'+task.id+':status');
    const save=button('Guardar estado',()=>{if(!locked&&changeStatus&&!stale&&status(selectedStatus)&&selectedStatus!==task.status)onStatus(task,selectedStatus);},{disabled:locked||!changeStatus||stale||selectedStatus===task.status||typeof onStatus!=='function'});
    select.addEventListener('change',()=>{if(select.disabled||!live())return;selectedStatus=select.value;save.disabled=locked||!changeStatus||stale||selectedStatus===task.status||typeof onStatus!=='function';save.setAttribute('aria-disabled',String(save.disabled));if(typeof onStatusDraft==='function')onStatusDraft(task,{revision:task.revision,status:selectedStatus});});
    row.append(el('div',{class:'uot-row-actions'},select,save,button('Editar',typeof onEdit==='function'?()=>onEdit(task):null,{disabled:locked||!manage,iconName:'edit',title:manage?'Editar tarea':'Sin permiso para editar tareas'})));
    if(stale)row.append(el('p',{class:'uot-inline-error',role:'status',text:'La tarea cambió. Actualiza y revisa el estado antes de guardar.'}));
    list.append(row);
   }
  }
  search.addEventListener('input',()=>{if(busy||!live())return;if(typeof onQuery==='function')onQuery(search.value);paint();});
  filter.addEventListener('change',()=>{if(busy||!live())return;if(typeof onFilter==='function')onFilter(filter.value);paint();});
  paint();return root;
 }

 if(busy||!ready||!projectContextAvailable){root.append(loadingPanel());return root;}
 const wrongDraftContext=plain(draft)&&(
  Object.hasOwn(draft,'firm_key')&&draft.firm_key!==firmKey||
  Object.hasOwn(draft,'task_kind')&&draft.task_kind!=='operational'||
  Object.hasOwn(draft,'optional')&&draft.optional!==false||
  projectLocked&&text(draft.project_id)&&draft.project_id!==projectId
 );
 if(wrongDraftContext){root.append(el('p',{class:'uot-notice uot-notice--error',role:'alert',text:'Este borrador pertenece a otro contexto. Vuelve a las tareas sin reasignarlo automáticamente.'}),button('Volver a las tareas',onBack,{iconName:'back'}));return root;}
 const source=mode==='edit'?tasks.find(task=>task.id===draft?.id)||null:null;
 if(mode==='edit'&&!source){root.append(el('p',{class:'uot-notice uot-notice--error',role:'alert',text:'Esta tarea ya no está disponible en el proyecto y la empresa seleccionados.'}),button('Volver a las tareas',onBack,{iconName:'back'}));return root;}
 const base={...(source||{}),...(plain(draft)?draft:{})};
 const local={
  id:mode==='edit'?source.id:text(base.id)||null,
  revision:base.revision??(source?.revision||0),
  firm_key:firmKey,project_id:projectLocked?projectId:mode==='edit'?source.project_id:text(base.project_id),
  task_kind:'operational',optional:false,title:text(base.title),
  status:base.status??source?.status??'pending',starts_on:base.starts_on??null,due_on:base.due_on??null,
  assignment:copyAssignment(base.assignment??source?.assignment??{kind:'unassigned'})
 };
 const stale=mode==='edit'&&local.revision!==source.revision;
 const form=el('form',{class:'uot-form','aria-label':title,noValidate:true});
 const field=(label,node,hint='')=>el('label',{class:'uot-field'},el('span',{class:'uot-label',text:label}),node,hint?el('small',{text:hint}):null);
 const project=el('select',{name:'operational_project',required:true,disabled:locked||!manage||projectLocked||mode==='edit'},el('option',{value:'',text:'Selecciona un proyecto'}),projects.map(row=>el('option',{value:row.id,text:row.title})));project.value=local.project_id;
 const titleInput=el('input',{type:'text',name:'operational_title',value:local.title,maxLength:500,required:true,disabled:locked||!manage,autocomplete:'off',placeholder:'¿Qué hay que hacer?'});
 const starts=el('input',{type:'date',name:'operational_starts_on',value:text(local.starts_on),min:'0001-01-01',max:'9999-12-31',disabled:locked||!manage});
 const due=el('input',{type:'date',name:'operational_due_on',value:text(local.due_on),min:'0001-01-01',max:'9999-12-31',disabled:locked||!manage});
 const statusInput=el('select',{name:'operational_task_status',disabled:true},Object.entries(OPERATIONAL_STATUSES).map(([value,label])=>el('option',{value,text:label})));statusInput.value=local.status;
 const assignee=el('select',{name:'operational_assignment',disabled:locked||!manage,'aria-label':'Responsable de la tarea'});
 let statusSave=null,statusChoice=source?.status||'pending';
 const metadataDirty=()=>mode==='edit'&&(local.title.trim()!==source.title||(local.starts_on||null)!==source.starts_on||(local.due_on||null)!==source.due_on||assignmentKey(local.assignment)!==assignmentKey(source.assignment));
 const feedbackId='uot-feedback-'+(++viewSequence),feedback=el('p',{id:feedbackId,class:'uot-inline-error',role:'alert',hidden:true}),save=el('button',{type:'submit',class:'uot-button uot-button--primary',text:'Guardar tarea',disabled:true,'aria-disabled':'true'});
 for(const control of [project,titleInput,starts,due,statusInput,assignee])control.setAttribute('aria-describedby',feedbackId);
 for(const [key,control]of Object.entries({project,title:titleInput,starts_on:starts,due_on:due,status:statusInput,assignment:assignee}))control.setAttribute('data-focus-key','op:'+firmKey+':'+(local.id||'new')+':'+key);
 save.setAttribute('data-focus-key','op:'+firmKey+':'+(local.id||'new')+':save');
 const payload=()=>({...local,title:local.title.trim(),starts_on:local.starts_on||null,due_on:local.due_on||null,assignment:copyAssignment(local.assignment)});
 function validation(){
  const errors=[];
  if(!projectMap.has(local.project_id))errors.push(['project','Selecciona un proyecto de esta empresa.']);
  if(!cleanTitle(local.title))errors.push(['title','Escribe un nombre de tarea de hasta 500 caracteres, sin saltos de línea.']);
  if(local.starts_on&&!calendarDate(local.starts_on))errors.push(['starts','Revisa la fecha de inicio.']);
  if(local.due_on&&!calendarDate(local.due_on))errors.push(['due','Revisa la fecha de vencimiento.']);
  if(calendarDate(local.starts_on)&&calendarDate(local.due_on)&&local.due_on<local.starts_on)errors.push(['due','El vencimiento no puede ser anterior al inicio.']);
  if(!status(local.status))errors.push(['status','Selecciona un estado válido.']);
  if(mode==='create'&&local.revision!==0)errors.push(['revision','Revisa la referencia del borrador antes de crear la tarea.']);
  if(!changeStatus&&local.status!==(source?.status||'pending'))errors.push(['status','No tienes permiso para cambiar el estado de esta tarea.']);
  if(!choicesFor(local.project_id).some(row=>row.key===assignmentKey(local.assignment)))errors.push(['assignee','Selecciona un usuario activo, Cliente cuando esté disponible o Sin asignar.']);
  if(stale)errors.unshift(['revision','La tarea cambió. Conservamos tu borrador; actualiza y revísalo antes de guardar.']);
  return errors;
 }
 function renderAssignees(){
  assignee.replaceChildren(el('option',{value:'',text:'Selecciona responsable',disabled:true}),...choicesFor(local.project_id).map(row=>el('option',{value:row.key,text:row.label})));
  const value=assignmentKey(local.assignment);assignee.value=choicesFor(local.project_id).some(row=>row.key===value)?value:'';
 }
 let touched=mode==='edit';
 function update(){
  const errors=validation(),blocked=locked||!manage||stale||typeof onSave!=='function'||errors.length>0;
  save.disabled=blocked;save.setAttribute('aria-disabled',String(blocked));
  if(statusSave){const disabled=locked||!changeStatus||stale||metadataDirty()||statusChoice===source.status;statusSave.disabled=disabled;statusSave.setAttribute('aria-disabled',String(disabled));}
  for(const node of [project,titleInput,starts,due,statusInput,assignee])node.removeAttribute('aria-invalid');
  const bindings={project,title:titleInput,starts,due,status:statusInput,assignee};
  for(const[key]of errors)bindings[key]?.setAttribute('aria-invalid','true');
  feedback.textContent=errors.map(([,label])=>label).join(' ');feedback.hidden=errors.length===0||(!stale&&!touched&&!pending);
 }
 function remember(){if(!live()||locked||!manage)return;touched=true;if(typeof onDraft==='function')onDraft({...local,assignment:copyAssignment(local.assignment)});update();}
 project.addEventListener('change',()=>{if(project.disabled||!live())return;local.project_id=project.value;renderAssignees();remember();});
 titleInput.addEventListener('input',()=>{if(titleInput.disabled)return;local.title=titleInput.value;remember();});
 starts.addEventListener('input',()=>{if(starts.disabled)return;local.starts_on=starts.value||null;remember();});
 due.addEventListener('input',()=>{if(due.disabled)return;local.due_on=due.value||null;remember();});
 statusInput.addEventListener('change',()=>{if(statusInput.disabled)return;local.status=statusInput.value;remember();});
 assignee.addEventListener('change',()=>{if(assignee.disabled)return;const choice=choicesFor(local.project_id).find(row=>row.key===assignee.value);if(!choice)return;local.assignment=copyAssignment(choice.assignment);remember();});
 renderAssignees();
 form.append(field('Proyecto *',project),field('Nombre de la tarea *',titleInput),el('div',{class:'uot-form-grid'},field('Inicio',starts,'Opcional'),field('Vencimiento',due,'Opcional'),field('Responsable',assignee),field('Estado actual',statusInput,mode==='create'?'Las tareas nuevas comienzan Por iniciar.':'Cambia el estado con el control de seguimiento de abajo.')),feedback,el('footer',{class:'uot-form-actions'},button('Volver a las tareas',onBack,{disabled:busy,iconName:'back'}),save));
 form.addEventListener('submit',event=>{event.preventDefault();touched=true;update();if(!live()||save.disabled||locked||!manage||typeof onSave!=='function')return;onSave(payload(),{mode,task:source});});
 root.append(form);
 if(mode==='edit'){
  const stored=statusDrafts[source.id],statusStale=stored&&stored.revision!==source.revision;
  statusChoice=!statusStale&&status(stored?.status)?stored.status:source.status;
  const tracking=el('section',{class:'uot-form','aria-label':'Seguimiento de la tarea'},el('h3',{text:'Seguimiento'}));
  const choice=el('select',{name:'operational_tracking_status','aria-label':'Estado de '+source.title,disabled:locked||!changeStatus||stale||Boolean(statusStale)},Object.entries(OPERATIONAL_STATUSES).map(([value,label])=>el('option',{value,text:label})));choice.value=statusChoice;
  statusSave=button('Guardar estado',()=>{if(!statusSave.disabled&&live()&&typeof onStatus==='function')onStatus(source,statusChoice);},{disabled:true,primary:true});
  choice.addEventListener('change',()=>{if(choice.disabled||!live())return;statusChoice=choice.value;if(typeof onStatusDraft==='function')onStatusDraft(source,{revision:source.revision,status:statusChoice});update();});
  tracking.append(field('Estado',choice),el('p',{text:statusStale?'La tarea cambió. Actualiza antes de guardar el estado.':'Guarda primero los cambios de nombre, fechas o responsable. El estado se confirma por separado.'}),statusSave);root.append(tracking);
 }
 update();return root;
}
