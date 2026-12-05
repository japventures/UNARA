import {STATUSES,progress} from '../1.3.0/model.mjs';
import {normalizeVisionProfile,normalizeVisionBilling} from './vision-data.mjs';

const list=value=>Array.isArray(value)?value:[];
const copy=value=>structuredClone(value);
const caption=value=>typeof value==='string'&&value.trim()?value.trim():'Sin registrar';
const unfinished=task=>!['completed','not_applicable'].includes(task.status);
const ordered=rows=>rows.slice().sort((a,b)=>(Number.isFinite(a.position)?a.position:Infinity)-(Number.isFinite(b.position)?b.position:Infinity)||String(a.id).localeCompare(String(b.id)));
function day(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const stamp=Date.parse(value+'T12:00:00Z');
 return Number.isFinite(stamp)&&new Date(stamp).getUTCFullYear()>0&&new Date(stamp).toISOString().slice(0,10)===value?value:null;
}
const stamp=value=>Date.parse(value+'T12:00:00Z');
const formatDay=value=>day(value)?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(stamp(value))):'Sin fecha';
const duration=value=>Number.isSafeInteger(value)&&value>=0?value+' días naturales':'Duración sin registrar';
function knownWindow(row,tasks=[],stages=[]){
 const explicitStart=day(row.start_on),explicitEnd=day(row.end_on);
 const starts=[...tasks.flatMap(task=>[day(task.starts_on),day(task.due_on)]),...stages.flatMap(stage=>[day(stage.start_on),day(stage.end_on)])].filter(Boolean).sort();
 const start=explicitStart||starts[0]||null,end=explicitEnd||starts.at(-1)||null;
 return start&&end&&end>=start?{start,end,derived:!explicitStart||!explicitEnd}:null;
}
const DOCTYPES=new Set(['EIN','ARTICLES','OPERATING','TAX','REPORT','OTHER']);
/** Suggests a filename only. It never changes a document or uses personal data. */
export function suggestVisionDocumentName({companyCode,documentType,date,version=1}={}){
 const code=typeof companyCode==='string'?companyCode.trim().toUpperCase():'',type=typeof documentType==='string'?documentType.toUpperCase():'',dateValue=day(date);
 if(!/^[A-Z0-9]{3}$/.test(code)||!DOCTYPES.has(type)||!dateValue||!Number.isSafeInteger(version)||version<1||version>99)return null;
 return code+'-VA-'+type+'-'+dateValue.replaceAll('-','')+'-v'+String(version).padStart(2,'0')+'.pdf';
}
let visionSequence=0;
/** Authorized Admin snapshot only. The host owns reads, writes and session scope. */
export function renderVisionHome({document,data={},workspaceInfo={},profiles=[],billing=[],loadState={status:'idle'},view={},busy=false,nowDate,onViewChange,onEditProfile,onSaveProfile,onSaveBilling,onOpenProject,onTask,onAllTasks,onFiles,onRefresh,onAllProjects,onDiscardPending,showDocumentNaming=false}={}){
 if(!document?.createElement)throw TypeError('Falta el documento de Vision Accounts.');
 const prefix='vision-home-'+(++visionSequence),el=(tag,props={},...children)=>{const node=document.createElement(tag);for(const[key,value]of Object.entries(props)){if(key==='text')node.textContent=String(value??'');else if(key==='class')node.className=value;else if(key in node)node[key]=value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));return node;};
 const root=el('section',{class:'unara-vision-home','aria-label':'Home de Vision Accounts','aria-busy':busy?'true':'false'}),content=el('div',{class:'vh-content'});
 const writable=!busy&&loadState.status==='ready'&&loadState.uncertain!==true;
 const today=day(nowDate),clients=new Map(list(workspaceInfo.clients??data.clients).map(row=>[row.id,row])),instances=new Map(list(workspaceInfo.instances).map(row=>[row.service_id,row]));
 const vaServices=list(data.services).filter(row=>row.firm_key==='vision_accounts'&&row.active===true),projectIds=new Set(vaServices.map(row=>row.project_id)),projects=list(data.projects).filter(row=>row.status==='active'&&projectIds.has(row.id)).sort((a,b)=>String(a.title).localeCompare(String(b.title),'es'));
 const serviceIds=new Set(vaServices.map(row=>row.id)),allStages=ordered(list(data.stages).filter(row=>serviceIds.has(row.service_id))),stageIds=new Set(allStages.map(row=>row.id)),allTasks=list(data.tasks).filter(row=>stageIds.has(row.stage_id));
 const profileMap=new Map(list(profiles).map(row=>[row.project_id,row])),billingMap=new Map(list(billing).map(row=>[row.service_id,row]));
 const local={projectId:projects.some(row=>row.id===view.projectId)?view.projectId:projects.length===1?projects[0].id:null,expandedServiceIds:list(view.expandedServiceIds).filter(id=>serviceIds.has(id)),expandedStageIds:list(view.expandedStageIds).filter(id=>stageIds.has(id)),profileEditing:view.profileEditing===true,profileDrafts:copy(view.profileDrafts||{}),billingEditingServiceId:view.billingEditingServiceId||null,billingDrafts:copy(view.billingDrafts||{}),einVisible:view.einVisible===true};
 const remember=()=>onViewChange?.(copy(local));
 const button=(text,fn,{className='',disabled=false,...props}={})=>{const node=el('button',{type:'button',class:'vh-button'+(className?' '+className:''),text,disabled:busy||disabled||typeof fn!=='function',...props});node.addEventListener('click',()=>{if(!node.disabled)fn();});return node;};
 const card=(name,title,action)=>el('section',{class:'vh-card vh-'+name,'aria-label':title},el('header',{class:'vh-card-heading'},el('h2',{text:title}),action));
 const muted=text=>el('p',{class:'vh-muted',text});
 const note=(text,error=false)=>el('p',{class:error?'vh-notice vh-notice--error':'vh-notice',role:error?'alert':'status',text});
 const clientName=project=>caption(clients.get(project.client_id)?.display_name);
 const selector=el('select',{name:'vision_project','aria-label':'Cliente y proyecto de Vision Accounts',disabled:busy},el('option',{value:'',text:projects.length?'Selecciona un cliente / proyecto':'No hay proyectos activos'}),...projects.map(project=>el('option',{value:project.id,text:(clients.get(project.client_id)?.display_name||(!project.client_id?'Cliente por asignar':'Cliente no disponible'))+' · '+(project.title||'Proyecto sin título')})));selector.value=local.projectId||'';
 const picker=el('label',{class:'vh-project-picker'},el('span',{text:'Cliente / proyecto'}),selector),toolbar=el('header',{class:'vh-toolbar'},picker,button('Actualizar',onRefresh,{className:'vh-button--quiet','aria-label':'Actualizar ficha de Vision Accounts'}));
 root.append(toolbar,content);
 selector.addEventListener('change',()=>{if(busy)return;local.projectId=projects.some(row=>row.id===selector.value)?selector.value:null;local.profileEditing=false;local.billingEditingServiceId=null;local.einVisible=false;remember();renderContent();});
 function taskScope(task){const stage=allStages.find(row=>row.id===task.stage_id),service=vaServices.find(row=>row.id===stage?.service_id);return service?{projectId:service.project_id,serviceId:service.id}:null;}
 function taskDue(task){
  const date=day(task.due_on),late=Boolean(date&&today&&date<today&&unfinished(task));
  return {late,text:date?(late?'Atrasada · ':'Vence · ')+formatDay(date):'Sin fecha'};
 }
 function ratio(value,label){
  const block=el('div',{class:'vh-ratio'},el('div',{class:'vh-ratio-label'},el('span',{text:label}),el('strong',{text:value.percent===null?'—':value.percent+'%'})));
  if(value.percent!==null)block.append(el('progress',{max:100,value:value.percent,'aria-label':value.completed+' de '+value.total+' tareas aplicables completadas'}));
  block.append(muted(value.percent===null?'Sin tareas aplicables':value.completed+'/'+value.total+' tareas completadas'));return block;
 }
 function renderGantt(project,services,stages,tasks){
  const panel=card('gantt','Progreso del proyecto'),totals=progress(tasks);panel.append(ratio(totals,'Servicios de Vision Accounts'));
  const windows=services.map(service=>{const ownStages=stages.filter(stage=>stage.service_id===service.id),ids=new Set(ownStages.map(stage=>stage.id)),instance=instances.get(service.id),dates={start_on:day(service.start_on)||day(instance?.start_on),end_on:day(service.end_on)||day(instance?.end_on)};return {service,window:knownWindow(dates,tasks.filter(task=>ids.has(task.stage_id)),ownStages)};}),dated=windows.filter(row=>row.window);
  panel.append(muted('Fechas planificadas y avance calculado con tareas aplicables.'));
  if(!dated.length){panel.append(el('div',{class:'vh-empty vh-empty--timeline'},el('strong',{text:'Sin periodos completos programados'}),muted('Registra inicio y cierre del servicio o fechas en sus etapas y tareas. Las fechas parciales se conservan en los servicios.')));return panel;}
  const earliest=dated.map(row=>row.window.start).sort()[0],latest=dated.map(row=>row.window.end).sort().at(-1),range=Math.max(86400000,stamp(latest)-stamp(earliest));
  const scroll=el('div',{class:'vh-gantt-scroll',tabIndex:0,'aria-label':'Cronograma planificado; desplázate horizontalmente para ver las fechas'}),chart=el('div',{class:'vh-gantt-chart'}),axis=el('div',{class:'vh-gantt-axis'},el('span',{text:formatDay(earliest)}),el('span',{text:formatDay(latest)}));
  chart.append(axis);
  for(const{service,window}of windows){
   const ownStages=stages.filter(stage=>stage.service_id===service.id),ids=new Set(ownStages.map(stage=>stage.id)),rows=tasks.filter(task=>ids.has(task.stage_id)),p=progress(rows),row=el('div',{class:'vh-gantt-row'},el('div',{class:'vh-gantt-name'},el('strong',{text:service.title||'Servicio sin título'}),el('span',{text:p.percent===null?'Sin tareas aplicables':p.completed+'/'+p.total+' tareas'}))),track=el('div',{class:'vh-gantt-track'});
   if(window){const milestone=window.start===window.end,left=Math.max(0,Math.min(100,(stamp(window.start)-stamp(earliest))*100/range)),width=(stamp(window.end)-stamp(window.start))*100/range,bar=el('div',{class:'vh-gantt-bar'+(milestone?' is-milestone':''),title:milestone?'Fecha registrada · '+formatDay(window.start):formatDay(window.start)+' → '+formatDay(window.end)});bar.style.left=left+'%';if(!milestone)bar.style.width=Math.min(100-left,Math.max(.8,width))+'%';if(p.percent!==null){const fill=el('span',{class:'vh-gantt-completion'});fill.style.width=p.percent+'%';bar.append(fill);}track.append(bar);}
   else track.append(el('span',{class:'vh-gantt-undated',text:'Sin fechas'}));
   row.append(track,el('span',{class:'vh-gantt-percent',text:p.percent===null?'—':p.percent+'%'}));chart.append(row);
   chart.append(el('p',{class:'vh-gantt-window',text:window?(window.derived?'Fechas de etapas/tareas · ':'Programado · ')+formatDay(window.start)+' → '+formatDay(window.end):'Sin fechas registradas'}));
   if(ownStages.length){const firstOpen=ownStages.find(stage=>{const stats=progress(tasks.filter(task=>task.stage_id===stage.id));return stats.total>0&&stats.percent!==100;}),milestones=el('ol',{class:'vh-milestones','aria-label':'Etapas de '+(service.title||'servicio')});
    for(const stage of ownStages){const stats=progress(tasks.filter(task=>task.stage_id===stage.id)),done=stats.percent===100,current=!done&&stage.id===firstOpen?.id;milestones.append(el('li',{class:'vh-milestone'+(done?' is-complete':current?' is-current':''),'aria-current':current?'step':'false'},el('span',{class:'vh-milestone-dot','aria-hidden':'true',text:done?'✓':''}),el('span',{text:stage.title||'Etapa sin título'}),el('small',{text:done?'Completada':stats.total===0?'Sin tareas aplicables':current?'Siguiente etapa':'Por iniciar'})));}chart.append(milestones);}
  }
  scroll.append(chart);panel.append(scroll);return panel;
 }
 function renderServices(project,services,stages,tasks){
  const panel=card('services','Servicios y tareas',button('Ver todas las tareas',()=>onAllTasks?.(project.id),{disabled:typeof onAllTasks!=='function',className:'vh-button--quiet'}));
  if(!services.length){panel.append(muted('No hay servicios activos de Vision Accounts.'));return panel;}
  for(const service of services){
   const ownStages=stages.filter(stage=>stage.service_id===service.id),ids=new Set(ownStages.map(stage=>stage.id)),rows=tasks.filter(task=>ids.has(task.stage_id)),p=progress(rows),late=rows.filter(task=>taskDue(task).late).length,instance=instances.get(service.id),source=instance?.snapshot||list(workspaceInfo.templates).find(template=>template.id===service.template_id&&instance&&template.revision===instance.template_revision),details=el('details',{class:'vh-service',open:local.expandedServiceIds.includes(service.id),'data-service-id':service.id}),summary=el('summary',{},el('div',{},el('strong',{text:service.title||'Servicio sin título'}),el('span',{class:'vh-summary-meta',text:ownStages.length+' etapas · '+(p.percent===null?'Sin tareas aplicables':p.completed+'/'+p.total+' tareas completadas')})),el('span',{class:'vh-service-percent',text:p.percent===null?'—':p.percent+'%'}));
   if(late)summary.append(el('span',{class:'vh-overdue',text:late+' atrasada'+(late===1?'':'s')}));details.append(summary,el('div',{class:'vh-service-meta'},muted(source?.duration_days==null?'Duración sin registrar':duration(source.duration_days)),muted(day(service.start_on)||day(instance?.start_on)||day(service.end_on)||day(instance?.end_on)?'Programado · '+formatDay(day(service.start_on)||day(instance?.start_on))+' → '+formatDay(day(service.end_on)||day(instance?.end_on)):'Sin fechas de servicio')));
   details.addEventListener('toggle',()=>{const open=new Set(local.expandedServiceIds);details.open?open.add(service.id):open.delete(service.id);local.expandedServiceIds=[...open];remember();});
   if(!ownStages.length)details.append(muted('Este servicio aún no tiene etapas registradas.'));
   for(const stage of ownStages){
    const stageRows=ordered(tasks.filter(task=>task.stage_id===stage.id)),stats=progress(stageRows),stageSource=list(source?.stages).find(row=>row.key===stage.template_key),step=el('details',{class:'vh-stage',open:local.expandedStageIds.includes(stage.id)}),stepSummary=el('summary',{},el('strong',{text:stage.title||'Etapa sin título'}),el('span',{text:stats.percent===null?'Sin tareas aplicables':stats.completed+'/'+stats.total}));
    step.append(stepSummary,el('div',{class:'vh-stage-meta'},muted(stageSource?.duration_days==null?'Duración sin registrar':duration(stageSource.duration_days)),muted(day(stage.start_on)||day(stage.end_on)?'Programado · '+formatDay(stage.start_on)+' → '+formatDay(stage.end_on):'Sin fechas de etapa')));
    step.addEventListener('toggle',()=>{const open=new Set(local.expandedStageIds);step.open?open.add(stage.id):open.delete(stage.id);local.expandedStageIds=[...open];remember();});
    const taskList=el('ul',{class:'vh-task-list'});
    for(const task of stageRows){const due=taskDue(task),target=taskScope(task),name=task.title||'Tarea sin título',taskButton=button(name,()=>onTask?.(task,target),{className:'vh-task-open',disabled:typeof onTask!=='function'}),dates=(day(task.starts_on)?'Inicio · '+formatDay(task.starts_on)+' · ':'')+due.text;
     taskList.append(el('li',{class:'vh-task-row'+(due.late?' is-overdue':'')},el('div',{class:'vh-task-copy'},taskButton,el('p',{class:'vh-task-responsible',text:typeof task.assignee_label==='string'&&task.assignee_label.trim()?task.assignee_label.trim():'Sin responsable'})),el('div',{class:'vh-task-meta'},el('span',{class:due.late?'vh-overdue':'',text:dates}),el('span',{class:'vh-task-status',text:STATUSES[task.status]||'Estado por revisar'}))));}
    step.append(stageRows.length?taskList:muted('Sin tareas registradas.'));details.append(step);
   }
   panel.append(details);
  }
  return panel;
 }

 function profilePayload(row={}){
  return {legal_name:row.legal_name??'',company_code:row.company_code??'',entity_type:row.entity_type??'',tax_classification:row.tax_classification??'',ein:row.ein??'',formation_date:row.formation_date??'',registration_state:row.registration_state??'',country:row.country??'',assigned_accountant_name:row.assigned_accountant_name??'',assigned_accountant_email:row.assigned_accountant_email??'',owners:copy(list(row.owners)),preferred_contact:row.preferred_contact?copy(row.preferred_contact):null};
 }
 function renderProfileEditor(project,profile){
  if(!local.profileDrafts[project.id])local.profileDrafts[project.id]={values:profilePayload(profile),expectedRevision:profile?.revision??0};
  const saved=local.profileDrafts[project.id],model=copy(saved.values),form=el('form',{class:'vh-profile-form'}),bindings=new Map(),ownerBindings=new Map(),ownerBox=el('div',{class:'vh-owner-list'}),feedback=el('p',{class:'vh-form-error',role:'alert',hidden:true}),preferred=el('fieldset',{class:'vh-preferred-picker'}),preferredOptions=el('div',{class:'vh-preferred-options'}),nonOwner=el('div',{class:'vh-nonowner-fields'}),nonOwnerBindings=new Map();
  const preferredName=prefix+'-preferred',initialPreferred=list(model.owners).find(row=>row.preferred)?.id||(model.preferred_contact?'other':'none');
  let preferredChoice=initialPreferred;
  function field(label,key,value,{type='text',max=80,required=false,min,maxNumber}={}){
   const id=prefix+'-'+key,node=el('input',{type,name:key,id,value:value??'',maxLength:max,required,disabled:!writable});
   if(type==='number'){node.step='any';if(min!=null)node.min=min;if(maxNumber!=null)node.max=maxNumber;}
   bindings.set(key,node);node.addEventListener('input',notify);return el('label',{class:'vh-field',htmlFor:id},el('span',{text:label}),node);
  }
  const basics=el('div',{class:'vh-form-grid'},field('Razón social','legal_name',model.legal_name,{max:240,required:true}),field('Código de empresa · 3 caracteres','company_code',model.company_code,{max:3}),field('Tipo de entidad','entity_type',model.entity_type),field('Clasificación fiscal','tax_classification',model.tax_classification),field('EIN','ein',model.ein,{type:'password',max:24}),field('Fecha de constitución','formation_date',model.formation_date,{type:'date'}),field('Estado de registro','registration_state',model.registration_state),field('País','country',model.country),field('Contador asignado','assigned_accountant_name',model.assigned_accountant_name,{max:150}),field('Correo del contador','assigned_accountant_email',model.assigned_accountant_email,{type:'email',max:254}));
  bindings.get('ein').autocomplete='off';
  const showEin=button('Mostrar EIN',()=>{const input=bindings.get('ein');input.type=input.type==='password'?'text':'password';showEin.textContent=input.type==='password'?'Mostrar EIN':'Ocultar EIN';showEin.setAttribute('aria-pressed',String(input.type==='text'));},{className:'vh-button--quiet',disabled:!writable,'aria-pressed':'false'});basics.append(showEin);form.append(basics);
  function capture(){
   const result=Object.fromEntries([...bindings].map(([key,node])=>[key,node.value]));
   result.owners=[...ownerBindings].map(([id,nodes])=>({id,name:nodes.name.value,email:nodes.email.value,ownership_percent:nodes.percent.validity.badInput||nodes.percent.getAttribute('data-vh-invalid-number')==='true'?'invalid':nodes.percent.value===''?null:Number(nodes.percent.value),preferred:preferredChoice===id}));
   result.preferred_contact=preferredChoice==='other'?Object.fromEntries([...nonOwnerBindings].map(([key,node])=>[key,node.value])):null;return result;
  }
  function notify(){if(!writable)return;local.profileDrafts[project.id]={values:capture(),expectedRevision:saved.expectedRevision};for(const radio of preferredOptions.querySelectorAll('input[type="radio"]')){const owner=ownerBindings.get(radio.value);if(owner)radio.nextElementSibling.textContent=owner.name.value||'Socio sin nombre';}remember();feedback.hidden=true;}
  function inputForOwner(label,owner,key,{type='text',max=150}={}){
   const input=el('input',{type,name:'owner.'+owner.id+'.'+key,value:owner[key]??'',maxLength:max,disabled:!writable});
   if(type==='number'){input.min='0';input.max='100';input.step='any';const invalid=owner[key]==='invalid';input.setAttribute('data-vh-invalid-number',String(invalid));input.setCustomValidity(invalid?'Corrige la participación antes de guardar.':'');if(invalid)input.setAttribute('aria-invalid','true');}
   input.addEventListener('input',()=>{if(type==='number'){const invalid=input.validity.badInput;input.setAttribute('data-vh-invalid-number',String(invalid));input.setCustomValidity(invalid?'Corrige la participación antes de guardar.':'');if(invalid)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');}notify();});return {input,label:el('label',{class:'vh-field'},el('span',{text:label}),input)};
  }
  function drawOwners(){
   ownerBindings.clear();ownerBox.replaceChildren();for(const owner of list(model.owners)){
    const name=inputForOwner('Nombre del socio',owner,'name'),email=inputForOwner('Correo',owner,'email',{type:'email',max:254}),percent=inputForOwner('Participación · %',owner,'ownership_percent',{type:'number'});name.input.required=true;
    ownerBindings.set(owner.id,{name:name.input,email:email.input,percent:percent.input});
    const remove=button('Quitar socio',()=>{const current=capture();model.owners=current.owners.filter(row=>row.id!==owner.id);if(preferredChoice===owner.id)preferredChoice='none';drawOwners();drawPreferred();notify();},{className:'vh-button--quiet',disabled:!writable});
    ownerBox.append(el('fieldset',{class:'vh-owner'},el('legend',{text:'Socio'}),name.label,email.label,percent.label,remove));
   }
   if(!model.owners.length)ownerBox.append(muted('Aún no hay socios registrados.'));
  }
  function drawPreferred(){
   preferredOptions.replaceChildren();
   const choices=[['none','Sin contacto preferente'],...list(model.owners).map(owner=>[owner.id,ownerBindings.get(owner.id)?.name.value||'Socio sin nombre']),['other','Otro contacto']];
   for(const[value,label]of choices){const radio=el('input',{type:'radio',name:preferredName,value,checked:preferredChoice===value,disabled:!writable});radio.addEventListener('change',()=>{if(!radio.checked||!writable)return;preferredChoice=value;nonOwner.hidden=value!=='other';notify();});preferredOptions.append(el('label',{class:'vh-radio'},radio,el('span',{text:label})));}
   nonOwner.hidden=preferredChoice!=='other';
  }
  preferred.append(el('legend',{text:'Contacto preferente'}),preferredOptions,nonOwner);
  for(const[key,label,max,type]of [['name','Nombre',150,'text'],['email','Correo',254,'email'],['phone','Teléfono',80,'tel']]){
   const input=el('input',{type,name:'preferred_contact.'+key,value:model.preferred_contact?.[key]??'',maxLength:max,disabled:!writable});input.addEventListener('input',notify);nonOwnerBindings.set(key,input);nonOwner.append(el('label',{class:'vh-field'},el('span',{text:label}),input));
  }
  const addOwner=button('Agregar socio',()=>{const current=capture();if(current.owners.length>=30)return;model.owners=[...current.owners,{id:crypto.randomUUID(),name:'',email:'',ownership_percent:null,preferred:false}];drawOwners();drawPreferred();notify();[...ownerBindings.values()].at(-1)?.name.focus();},{disabled:!writable,className:'vh-button--quiet'});
  form.append(el('div',{class:'vh-subheading'},el('h3',{text:'Socios / propietarios'}),addOwner),ownerBox,muted('Los porcentajes pueden quedar pendientes. El total registrado no puede superar 100%.'),preferred,feedback);
  drawOwners();drawPreferred();
  const submit=el('button',{type:'submit',class:'vh-button vh-button--primary',text:busy?'Guardando y confirmando…':'Guardar ficha',disabled:!writable||typeof onSaveProfile!=='function'}),cancel=button('Descartar cambios',()=>{delete local.profileDrafts[project.id];local.profileEditing=false;remember();renderContent();},{className:'vh-button--quiet',disabled:!writable});
  form.append(el('footer',{class:'vh-form-actions'},cancel,submit));
  form.addEventListener('submit',event=>{event.preventDefault();if(!writable||submit.disabled)return;const raw=capture();local.profileDrafts[project.id]={values:raw,expectedRevision:saved.expectedRevision};remember();let value;try{value=normalizeVisionProfile(raw);}catch(error){feedback.textContent=error.message||'Revisa los datos de la empresa.';feedback.hidden=false;feedback.tabIndex=-1;feedback.focus();return;}onSaveProfile?.(project.id,value,{expectedRevision:saved.expectedRevision});});
  return form;
 }
 function appendClientLinks(panel,project){
  const others=list(data.projects).filter(row=>project.client_id&&row.client_id===project.client_id&&row.id!==project.id&&row.status==='active');
  if(others.length){panel.append(el('h3',{text:'Otros proyectos disponibles'}));for(const row of others)panel.append(button(row.title||'Proyecto sin título',()=>onOpenProject?.(row.id),{className:'vh-button--quiet',disabled:typeof onOpenProject!=='function'}));}
  if(typeof onFiles==='function')panel.append(button('Ver documentos',()=>onFiles(project.id),{className:'vh-button--quiet'}));
 }
 function renderClient(project,profile){
  const edit=button(profile?'Editar':'Registrar datos',()=>{if(!writable)return;local.profileEditing=true;if(!local.profileDrafts[project.id])local.profileDrafts[project.id]={values:profilePayload(profile),expectedRevision:profile?.revision??0};remember();onEditProfile?.(project.id);renderContent();content.querySelector('[name="legal_name"]')?.focus();},{className:'vh-button--quiet',disabled:!writable||typeof onSaveProfile!=='function'}),panel=card('client','Client info',edit);
  panel.append(el('p',{class:'vh-client-name',text:clients.get(project.client_id)?.display_name||(!project.client_id?'Cliente por asignar':'Cliente no disponible')}),button(project.title||'Abrir proyecto',()=>onOpenProject?.(project.id),{className:'vh-button--quiet',disabled:typeof onOpenProject!=='function'}));
  if(loadState.status!=='ready'){panel.append(muted(loadState.status==='error'?'La ficha corporativa no está disponible en esta lectura.':'Consultando ficha corporativa…'));appendClientLinks(panel,project);return panel;}
  if(local.profileEditing){panel.append(renderProfileEditor(project,profile));return panel;}
  if(!profile){panel.append(muted('Sin información corporativa registrada.'));appendClientLinks(panel,project);return panel;}
  const ein=profile.ein?String(profile.ein).replace(/\D/g,''):'',einText=ein?(local.einVisible?ein:'••-•••'+ein.slice(-4)):'Sin registrar',pairs=el('dl',{class:'vh-client-pairs'});
  for(const[label,value]of [['Razón social',profile.legal_name],['Código',profile.company_code],['Tipo de entidad',profile.entity_type],['Clasificación fiscal',profile.tax_classification],['EIN',einText],['Constitución',day(profile.formation_date)?formatDay(profile.formation_date):null],['Estado de registro',profile.registration_state],['País',profile.country],['Contador asignado',profile.assigned_accountant_name],['Correo del contador',profile.assigned_accountant_email]])pairs.append(el('dt',{text:label}),el('dd',{text:caption(value)}));
  panel.append(pairs);
  if(ein)panel.append(button(local.einVisible?'Ocultar EIN':'Mostrar EIN',()=>{local.einVisible=!local.einVisible;remember();renderContent();},{className:'vh-button--quiet','aria-pressed':String(local.einVisible)}));
  const owners=list(profile.owners);panel.append(el('h3',{text:'Socios / propietarios'}));if(!owners.length)panel.append(muted('Sin registrar'));else{const rows=el('ul',{class:'vh-owners'});for(const owner of owners)rows.append(el('li',{},el('strong',{text:caption(owner.name)}),el('span',{text:owner.ownership_percent==null?'Participación sin registrar':owner.ownership_percent+'%'}),el('small',{text:caption(owner.email)})));panel.append(rows);}
  appendClientLinks(panel,project);return panel;
 }
 function renderContact(profile){
  const panel=card('contact','Contacto preferente');
  if(loadState.status!=='ready'){panel.append(muted(loadState.status==='error'?'No disponible en esta lectura.':'Consultando contacto…'));return panel;}
  const owner=list(profile?.owners).find(row=>row.preferred===true),contact=owner||profile?.preferred_contact;
  if(!contact){panel.append(muted('Sin registrar'));return panel;}
  panel.append(el('strong',{text:caption(contact.name)}),el('p',{class:'vh-contact-email',text:caption(contact.email)}));
  if(!owner&&contact.phone)panel.append(el('p',{class:'vh-contact-phone',text:contact.phone}));panel.append(el('small',{class:'vh-muted',text:owner?'Socio / propietario':'Contacto designado'}));return panel;
 }
 function renderBilling(project,services){
  const panel=card('billing','Billing');panel.append(muted('Registro manual. Mercury y QuickBooks aún no están conectados. No se emiten facturas desde esta vista.'));
  if(loadState.status!=='ready'){panel.append(muted(loadState.status==='error'?'No se pudo consultar el estado de cobro.':'Consultando cobros…'));return panel;}
  const names={unknown:'Sin verificar',pending:'Pendiente',paid:'Pagado'};
  for(const service of services){
   const row=billingMap.get(service.id),status=row?.status||'unknown',entry=el('article',{class:'vh-billing-row'},el('div',{},el('strong',{text:service.title||'Servicio sin título'}),el('span',{class:'vh-billing-status','data-status':status,text:names[status]||'Sin verificar'})));
   entry.append(button('Editar registro',()=>{if(!writable)return;local.billingEditingServiceId=service.id;if(!local.billingDrafts[service.id])local.billingDrafts[service.id]={values:{status:row?.status||'unknown',invoice_reference:row?.invoice_reference||'',notes:row?.notes||''},expectedRevision:row?.revision??0};remember();renderContent();},{disabled:!writable||typeof onSaveBilling!=='function',className:'vh-button--quiet'}));
   if(row?.invoice_reference)entry.append(el('p',{class:'vh-billing-reference',text:'Referencia · '+row.invoice_reference}));if(row?.notes)entry.append(el('p',{class:'vh-billing-notes',text:row.notes}));
   if(local.billingEditingServiceId===service.id){
    if(!local.billingDrafts[service.id])local.billingDrafts[service.id]={values:{status:row?.status||'unknown',invoice_reference:row?.invoice_reference||'',notes:row?.notes||''},expectedRevision:row?.revision??0};
    const stored=local.billingDrafts[service.id],draft=stored.values,form=el('form',{class:'vh-billing-form'}),select=el('select',{name:'billing_status',disabled:!writable},...Object.entries(names).map(([value,text])=>el('option',{value,text})));select.value=draft.status;
    const reference=el('input',{name:'invoice_reference',maxLength:120,value:draft.invoice_reference||'',disabled:!writable}),notes=el('textarea',{name:'billing_notes',maxLength:500,rows:3,value:draft.notes||'',disabled:!writable}),error=el('p',{class:'vh-form-error',role:'alert',hidden:true});
    const capture=()=>({status:select.value,invoice_reference:reference.value,notes:notes.value}),notify=()=>{local.billingDrafts[service.id]={values:capture(),expectedRevision:stored.expectedRevision};remember();error.hidden=true;};
    for(const input of[select,reference,notes])input.addEventListener(input===select?'change':'input',notify);
    form.append(el('label',{class:'vh-field'},el('span',{text:'Estado manual'}),select),el('label',{class:'vh-field'},el('span',{text:'Referencia de factura / cobro · opcional'}),reference),el('label',{class:'vh-field'},el('span',{text:'Notas · opcional'}),notes),error);
    const save=el('button',{type:'submit',class:'vh-button vh-button--primary',text:'Guardar registro',disabled:!writable||typeof onSaveBilling!=='function'});
    form.append(el('div',{class:'vh-form-actions'},button('Descartar',()=>{delete local.billingDrafts[service.id];local.billingEditingServiceId=null;remember();renderContent();},{className:'vh-button--quiet',disabled:!writable}),save));
    form.addEventListener('submit',event=>{event.preventDefault();if(!writable||save.disabled)return;const raw=capture();local.billingDrafts[service.id]={values:raw,expectedRevision:stored.expectedRevision};remember();let value;try{value=normalizeVisionBilling(raw);}catch(problem){error.textContent=problem.message||'Revisa el registro.';error.hidden=false;return;}onSaveBilling?.(project.id,service.id,value,{expectedRevision:stored.expectedRevision});});entry.append(form);
   }
   panel.append(entry);
  }
  return panel;
 }
 function renderNaming(profile,project){
  const panel=card('naming','Nombre de documento'),type=el('select',{'aria-label':'Tipo de documento'},el('option',{value:'',text:'Tipo de documento'}),...[...DOCTYPES].map(value=>el('option',{value,text:value}))),date=el('input',{type:'date','aria-label':'Fecha del documento',value:today||''}),output=el('output',{class:'vh-document-name'}),update=()=>{output.textContent=suggestVisionDocumentName({companyCode:profile?.company_code,documentType:type.value,date:date.value})||'Registra el código de empresa, elige tipo y fecha.';};
  type.addEventListener('change',update);date.addEventListener('input',update);panel.append(muted('Sugerencia para guardar documentos. No renombra ni modifica archivos.'),el('div',{class:'vh-naming-fields'},type,date),output);update();if(typeof onFiles==='function')panel.append(button('Ver documentos',()=>onFiles(project.id),{className:'vh-button--quiet'}));return panel;
 }
 function renderContent(){
  content.replaceChildren();
  if(loadState.message)content.append(note(loadState.message,loadState.status==='error'||loadState.uncertain===true));
  if(loadState.uncertain===true){content.append(note('El último guardado aún no está confirmado. Actualiza la lectura antes de guardar otra vez.',true));if(loadState.canDiscardPending===true&&typeof onDiscardPending==='function')content.append(button('Descartar intento y cargar datos actuales',onDiscardPending,{className:'vh-button--quiet'}));}
  const project=projects.find(row=>row.id===local.projectId);
  if(!project){const empty=el('div',{class:'vh-empty'},el('h2',{text:projects.length?'Elige un cliente / proyecto':'Todavía no hay proyectos activos de Vision Accounts'}),muted(projects.length?'Consulta su ficha corporativa, servicios y avance en un solo lugar.':'Activa un servicio de Vision Accounts en un proyecto para verlo aquí.'));if(!projects.length&&typeof onAllProjects==='function')empty.append(button('Ver proyectos',onAllProjects));content.append(empty);return;}
  const services=vaServices.filter(row=>row.project_id===project.id),ids=new Set(services.map(row=>row.id)),stages=allStages.filter(row=>ids.has(row.service_id)),stageSet=new Set(stages.map(row=>row.id)),tasks=allTasks.filter(row=>stageSet.has(row.stage_id)),profile=profileMap.get(project.id),layout=el('div',{class:'vh-layout'+(local.profileEditing?' is-profile-editing':'')}),left=el('aside',{class:'vh-client-column','aria-label':'Ficha y contacto del cliente'}),right=el('div',{class:'vh-work-column'});
  left.append(renderClient(project,profile),renderContact(profile));if(showDocumentNaming)left.append(renderNaming(profile,project));
  right.append(renderGantt(project,services,stages,tasks),renderServices(project,services,stages,tasks),renderBilling(project,services));
  if(loadState.profileMessage)left.prepend(note(loadState.profileMessage,Boolean(loadState.profileError)));if(loadState.billingMessage)right.append(note(loadState.billingMessage,Boolean(loadState.billingError)));
  layout.append(left,right);content.append(layout);
 }
 renderContent();return root;
}
