import {previewFor} from './demo-coordinator.mjs';
import {FIRMS,progress} from '../1.5.43/model.mjs';
import {operationalSummaryRows} from './operational-summary.mjs';
import {timelineRows} from '../1.3.0/timeline.mjs';

const rows=value=>Array.isArray(value)?value:[];
const text=(value,fallback='')=>typeof value==='string'&&value.trim()?value.trim():fallback;
const DAY=86400000;
function day(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const stamp=Date.parse(value+'T12:00:00Z');
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value?value:null;
}
const stamp=value=>Date.parse(value+'T12:00:00Z');
const dayText=value=>new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(stamp(value)));
const shortDate=value=>new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value));
const addDays=(value,count)=>new Date(stamp(value)+count*DAY).toISOString().slice(0,10);
const terminal=task=>['completed','not_applicable'].includes(task.status);
function taskStatus(task,today){
 if(task.status==='completed')return ['completed','Completada'];
 if(task.status==='not_applicable')return ['not_applicable','No aplica'];
 if(task.dependency_blocked===true)return ['blocked','Waiting for predecessor'];
 if(task.status==='blocked')return ['blocked','Bloqueada'];
 if(day(task.due_on)&&task.due_on<today)return ['overdue','Atrasada'];
 if(task.status==='in_progress'||task.task_kind!=='operational'&&day(task.starts_on)&&task.starts_on<=today)return ['in_progress','En curso'];
 return ['pending','Por iniciar'];
}
function taskOrder(a,b){
 const aDue=day(a.due_on),bDue=day(b.due_on);
 return (aDue||'9999-12-31').localeCompare(bDue||'9999-12-31')||(Number(a.position)||0)-(Number(b.position)||0)||String(a.id||'').localeCompare(String(b.id||''));
}
function validRange(start,end){
 const from=day(start),to=day(end);
 return from&&to&&from<=to?{start:from,end:to}:null;
}
function serviceRange(service,tasks){
 const explicit=validRange(service.start_on,service.end_on);
 if(explicit)return explicit;
 const ranges=tasks.map(task=>validRange(task.starts_on,task.due_on)).filter(Boolean);
 if(!ranges.length)return null;
 return {start:ranges.map(item=>item.start).sort()[0],end:ranges.map(item=>item.end).sort().at(-1)};
}

/** Read-only summary over the host's already-authorized project/client snapshot.
 * Navigation callbacks never save or grant access. Dates and ratios come only
 * from supplied rows; missing dates remain unprogrammed.
 */
export function renderProjectHome({document,project,client=null,contacts=[],otherProjects=[],services=[],stages=[],tasks=[],operationalTasks=[],allowedFirmKeys=null,documents=[],nowDate,busy=false,onNavigate,onOperationalTask,onOpenProject,onAssignClient,onAddClient,restrictedData=false,navigationAvailability={}}={}){
 if(!document?.createElement||!project?.id)throw new TypeError('Falta el proyecto para mostrar su resumen.');
 const el=(tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const[key,value]of Object.entries(props)){
   if(key==='text')node.textContent=String(value??'');
   else if(key==='class')node.className=value;
   else if(key in node)node[key]=value;
   else node.setAttribute(key,String(value));
  }
  for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));
  return node;
 };
 const button=(label,callback,props={})=>{
  const disabled=busy||props.disabled===true||typeof callback!=='function';
  const node=el('button',{type:'button',class:'uph-link',text:label,...props,disabled});
  node.addEventListener('click',()=>{if(!node.disabled&&typeof callback==='function')callback();});
  return node;
 };
 const navigate=(section,context={})=>navigationAvailability[section]!==false&&typeof onNavigate==='function'?()=>onNavigate(section,context):null;
 const muted=value=>el('p',{class:'uph-muted',text:value});
 const empty=value=>el('p',{class:'uph-empty',text:value});
 const card=(key,title,action=null)=>el('section',{class:'uph-card uph-'+key,'aria-label':title},el('header',{class:'uph-card-head'},el('h2',{text:title}),action));
 const today=day(nowDate)||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const activeServices=rows(services).filter(service=>service?.project_id===project.id&&service.active===true);
 const serviceMap=new Map(activeServices.map(service=>[service.id,service]));
 const stageMap=new Map(rows(stages).filter(stage=>serviceMap.has(stage?.service_id)).map(stage=>[stage.id,stage]));
 const ownTasks=rows(tasks).filter(task=>stageMap.has(task?.stage_id)),independent=operationalSummaryRows(operationalTasks,{projectId:project.id,...(Array.isArray(allowedFirmKeys)?{allowedFirms:allowedFirmKeys}:{})}),allTasks=[...ownTasks,...independent];
 const serviceTasks=service=>ownTasks.filter(task=>stageMap.get(task.stage_id)?.service_id===service.id);
 const openTasks=allTasks.filter(task=>!terminal(task)).slice().sort(taskOrder);
 const scope=task=>task.task_kind==='operational'?{taskKind:'operational',key:task.key,taskId:task.id,projectId:task.project_id,firmKey:task.firm_key,serviceId:null}:{serviceId:stageMap.get(task.stage_id)?.service_id,taskId:task.id};
 const taskNavigation=task=>task.task_kind==='operational'?(typeof onOperationalTask==='function'?()=>onOperationalTask(task,scope(task)):null):navigate('tasks',scope(task));
 const root=el('section',{class:'unara-project-home','aria-label':'Resumen del proyecto'},
  el('header',{class:'uph-heading'},
   el('h2',{class:'uph-home-title',text:'Resumen del proyecto'}),
   el('time',{dateTime:today,class:'uph-today',text:dayText(today)})));
 const grid=el('div',{class:'uph-layout'});
 const clientCard=card('client','Client info',button(client?'Editar':'Vincular cliente',onAssignClient,{'aria-label':client?'Editar cliente del proyecto':'Vincular cliente al proyecto'}));
 if(client?.id){
  const clientName=text(client.name,text(client.display_name,text(client.legal_name,'Cliente')));
  const initials=clientName.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toLocaleUpperCase('es');
  clientCard.append(el('div',{class:'uph-client-identity'},el('span',{class:'uph-avatar','aria-hidden':'true',text:initials}),el('div',{},el('h3',{text:clientName}),muted((client.kind||client.client_type)==='business'?'Empresa':(client.kind||client.client_type)==='individual'?'Persona':text(client.kind||client.client_type,'Cliente')))));
  const contactInfo=el('dl',{class:'uph-client-pairs'});
  for(const[label,value]of [['Correo',client.email],['Teléfono',client.phone],['Dirección',client.address]])if(text(value))contactInfo.append(el('dt',{text:label}),el('dd',{text:value}));
  if(contactInfo.children.length)clientCard.append(contactInfo);
  const ownContacts=rows(contacts).filter(contact=>contact?.client_id===client.id);
  if(ownContacts.length){
   const contactList=el('ul',{class:'uph-contact-list'});
   for(const contact of ownContacts){
    const name=text(contact.name,text(contact.display_name,'Contacto'));
    contactList.append(el('li',{},el('strong',{text:name}),text(contact.role_label||contact.role)?el('span',{class:'uph-contact-role',text:contact.role_label||contact.role}):null,contact.is_primary===true?el('span',{class:'uph-contact-role',text:'Principal'}):null,text(contact.email)?muted(contact.email):null,text(contact.phone)?muted(contact.phone):null));
   }
   clientCard.append(el('h3',{class:'uph-subtitle',text:'Contactos'}),contactList);
  }else clientCard.append(muted(restrictedData?'Contactos no disponibles en esta lectura.':'Sin contactos asociados.'));
  const related=rows(otherProjects).filter(item=>item?.id&&item.id!==project.id&&item.client_id===client.id);
  clientCard.append(el('h3',{class:'uph-subtitle',text:'Otros proyectos del cliente'}));
  if(related.length){
   const projectList=el('ul',{class:'uph-related-list'});
   for(const item of related)projectList.append(el('li',{},button(text(item.title,'Proyecto'),item.status!=='archived'&&typeof onOpenProject==='function'?()=>onOpenProject(item.id):null,{'aria-label':'Abrir proyecto: '+text(item.title,'Proyecto')})||el('span',{text:text(item.title,'Proyecto')}),el('span',{class:'uph-project-state',text:item.status==='archived'?'Archivado':item.status==='active'?'Activo':'Borrador'})));
   clientCard.append(projectList);
  }else clientCard.append(muted(restrictedData?'Otros proyectos no disponibles en esta lectura.':'Este es su único proyecto registrado.'));
 }else{
  clientCard.append(el('div',{class:'uph-client-empty'},el('button',{type:'button',class:'uph-empty-avatar uph-add-client',text:'+',disabled:busy||typeof onAddClient!=='function','aria-label':'Agregar cliente',title:'Agregar cliente',onclick:()=>{if(!busy&&typeof onAddClient==='function')onAddClient();}}),el('h3',{text:restrictedData?'Información del cliente':'Asigna un cliente'}),muted(restrictedData?'La información del cliente no está disponible con este acceso.':'Vincula un cliente existente o crea uno desde aquí.')));
 }
 const filesCount=rows(documents).filter(item=>item?.project_id===project.id&&item.active!==false).length;
 clientCard.append(el('footer',{class:'uph-client-footer'},button('Ver archivos'+(filesCount?' · '+filesCount:''),restrictedData?null:navigate('files'))));

 const eventsCard=card('events','Upcoming events');
 eventsCard.append(muted('Próximos vencimientos · 7 días'));
 const upcoming=openTasks.filter(task=>day(task.due_on)&&task.due_on>=today&&task.due_on<addDays(today,7));
 if(!upcoming.length)eventsCard.append(empty('No hay vencimientos próximos.'));
 else{
  const eventList=el('ul',{class:'uph-event-list'});
  for(const task of upcoming.slice(0,5))eventList.append(el('li',{},el('time',{dateTime:task.due_on,class:'uph-event-date',text:shortDate(stamp(task.due_on))}),el('div',{},button(text(task.title,'Tarea'),taskNavigation(task),{class:'uph-task-title'})||el('strong',{text:text(task.title,'Tarea')}),muted(task.task_kind==='operational'?(FIRMS[task.firm_key]+' · Tarea independiente'):(FIRMS[serviceMap.get(stageMap.get(task.stage_id)?.service_id)?.firm_key]||'Servicio')))));
  eventsCard.append(eventList);
 }
 eventsCard.append(el('p',{class:'uph-caption',text:'Fechas de tareas del proyecto.'}));

 const scheduleCard=card('schedule','Gantt del proyecto',button('Ver servicios',navigate('services')));
 const totalProgress=progress(allTasks);
 scheduleCard.append(el('div',{class:'uph-schedule-summary'},el('span',{text:activeServices.length+(activeServices.length===1?' servicio activo':' servicios activos')+(independent.length?' · '+independent.length+' tarea'+(independent.length===1?' independiente':'s independientes'):'')}),el('strong',{text:totalProgress.percent===null?'Sin tareas aplicables':totalProgress.percent+'% completado'})));
 const scheduleRows=activeServices.map(service=>({service,tasks:serviceTasks(service),range:serviceRange(service,serviceTasks(service))}));
 const scheduled=scheduleRows.filter(item=>item.range);
 const relative=timelineRows(activeServices,service=>progress(serviceTasks(service)));
 const relativeMap=new Map(relative.rows.map(row=>[row.service.id,row]));
 const relativeRows=scheduleRows.filter(row=>!row.range&&relativeMap.get(row.service.id)?.hasWindow);
 const from=scheduled.length?Math.min(...scheduled.map(item=>stamp(item.range.start))):null;
 const to=scheduled.length?Math.max(...scheduled.map(item=>stamp(item.range.end))):null;
 function ganttTable(mode,items){
  const title=mode==='relative'?'Meses desde inicio':'Fechas registradas';
  const scroll=el('div',{class:'uph-gantt-scroll',tabIndex:0,role:'region','aria-label':'Gantt · '+title+'; desplazamiento horizontal'});
  const table=el('table',{class:'uph-gantt-table','aria-label':'Gantt · '+title}),head=el('thead'),header=el('tr'),axis=el('div',{class:'uph-gantt-axis'});
  if(mode==='relative'){
   for(const tick of [...new Set([0,1,2,3,4].map(index=>Math.round(relative.horizon*index/4)))])axis.append(el('span',{text:'M'+tick}));
  }else if(scheduled.length){
   const ticks=from===to?[from]:[0,1,2,3].map(index=>from+(to-from)*index/3);
   for(const tick of ticks)axis.append(el('span',{text:shortDate(tick)}));
  }else axis.append(el('span',{text:'Sin fechas asignadas'}));
  header.append(el('th',{scope:'col',text:'Servicio'}),el('th',{scope:'col'},axis),el('th',{scope:'col',text:'Avance'}));head.append(header);table.append(head);
  const body=el('tbody');
  for(const row of items){
   const ratio=progress(row.tasks),line=el('tr',{'data-firm':row.service.firm_key}),track=el('div',{class:'uph-gantt-track'}),planned=relativeMap.get(row.service.id);
   const serviceTitle=text(row.service.title,FIRMS[row.service.firm_key]||'Servicio');
   const serviceLink=button(serviceTitle,navigate('services',{serviceId:row.service.id}),{class:'uph-gantt-service','aria-label':'Abrir servicio: '+serviceTitle})||el('strong',{text:serviceTitle});
   let rangeLabel=null,left=0,width=0;
   if(mode==='relative'&&planned?.hasWindow){
    rangeLabel='Mes '+planned.startMonth+' a mes '+planned.endMonth+' desde el inicio del proyecto';
    left=planned.startMonth/relative.horizon*100;width=(planned.endMonth-planned.startMonth)/relative.horizon*100;
   }else if(mode==='calendar'&&row.range){
    rangeLabel=dayText(row.range.start)+' a '+dayText(row.range.end);
    left=(stamp(row.range.start)-from)/Math.max(DAY,to-from)*100;width=(stamp(row.range.end)-stamp(row.range.start))/Math.max(DAY,to-from)*100;
   }
   if(rangeLabel){
    const bar=el('div',{class:'uph-gantt-bar',role:'img','aria-label':rangeLabel+(ratio.percent===null?'':'; '+ratio.percent+'% de tareas completadas')});
    bar.style.left=left+'%';bar.style.width=width+'%';bar.title=rangeLabel;
    if(ratio.percent!==null){const fill=el('span',{class:'uph-gantt-fill','aria-hidden':'true'});fill.style.width=ratio.percent+'%';bar.append(fill);}
    track.append(bar);
   }else track.append(el('span',{class:'uph-unscheduled',text:'Sin programación'}));
   line.append(el('th',{scope:'row'},serviceLink,el('small',{text:FIRMS[row.service.firm_key]||'Empresa'})),el('td',{},track),el('td',{class:'uph-gantt-ratio',text:ratio.percent===null?'—':ratio.percent+'%'}));body.append(line);
  }
  table.append(body);scroll.append(table);return scroll;
 }
 if(!scheduleRows.length&&!independent.length){
  scheduleCard.append(el('div',{class:'uph-schedule-empty'},el('span',{class:'uph-calendar-icon','aria-hidden':'true',text:'□'}),el('h3',{text:'Tu plan de trabajo empieza aquí'}),muted('Agrega los servicios contratados para ver sus etapas y tareas en el calendario.'),button('Agregar servicios',navigate('services'),{class:'uph-primary'})));
 }else if(scheduleRows.length){
  if(scheduled.length){
   scheduleCard.append(ganttTable('calendar',scheduleRows.filter(row=>row.range||!relativeMap.get(row.service.id)?.hasWindow)));
   if(relativeRows.length)scheduleCard.append(el('h3',{class:'uph-subtitle',text:'Meses desde inicio'}),ganttTable('relative',relativeRows));
  }else if(relativeRows.length)scheduleCard.append(el('p',{class:'uph-caption',text:'Meses desde el inicio del proyecto.'}),ganttTable('relative',scheduleRows));
  else scheduleCard.append(ganttTable('calendar',scheduleRows));
  scheduleCard.append(el('p',{class:'uph-caption',text:scheduled.length||relativeRows.length?'El calendario usa la programación registrada. El avance corresponde a tareas completadas.':'Asigna fechas o plazos a los servicios para programar el Gantt.'}));
 }

 if(independent.length){
  const planned=independent.filter(t=>day(t.starts_on)&&day(t.due_on)),start=planned.length?Math.min(...planned.map(t=>stamp(t.starts_on))):null,end=planned.length?Math.max(...planned.map(t=>stamp(t.due_on))):null;
  const scroll=el('div',{class:'uph-gantt-scroll',tabIndex:0,role:'region','aria-label':'Gantt de tareas independientes; desplazamiento horizontal'}),table=el('table',{class:'uph-gantt-table','aria-label':'Tareas independientes'}),head=el('tr');
  head.append(el('th',{scope:'col',text:'Tarea independiente'}),el('th',{scope:'col',text:planned.length?dayText(new Date(start).toISOString().slice(0,10))+' — '+dayText(new Date(end).toISOString().slice(0,10)):'Fechas registradas'}),el('th',{scope:'col',text:'Avance'}));table.append(el('thead',{},head));const body=el('tbody');
  for(const task of independent.slice().sort(taskOrder)){
   const track=el('div',{class:'uph-gantt-track'}),range=validRange(task.starts_on,task.due_on),label=range?dayText(range.start)+' a '+dayText(range.end):(task.starts_on?'Inicio: '+dayText(task.starts_on):'Inicio pendiente')+' · '+(task.due_on?'Entrega: '+dayText(task.due_on):'Entrega pendiente');
   if(range&&start!==null){const bar=el('div',{class:'uph-gantt-bar',role:'img','aria-label':label});bar.style.left=(stamp(range.start)-start)/Math.max(DAY,end-start+DAY)*100+'%';bar.style.width=(stamp(range.end)-stamp(range.start)+DAY)/Math.max(DAY,end-start+DAY)*100+'%';bar.title=label;if(task.status==='completed'){const fill=el('span',{class:'uph-gantt-fill','aria-hidden':'true'});fill.style.width='100%';bar.append(fill);}track.append(bar);}else track.append(el('span',{class:'uph-unscheduled',text:'Sin intervalo completo'}));
   const[state,stateText]=taskStatus(task,today);
   body.append(el('tr',{'data-task-kind':'operational','data-gantt-key':task.key,'data-firm':task.firm_key},el('th',{scope:'row'},button(task.title,taskNavigation(task),{class:'uph-gantt-service'}),el('small',{text:FIRMS[task.firm_key]}),el('span',{class:'uph-status','data-state':state,text:stateText})),el('td',{},track,el('small',{text:label})),el('td',{class:'uph-gantt-ratio',text:task.status==='completed'?'100%':'0%'})));
  }
  table.append(body);scroll.append(table);scheduleCard.append(el('h3',{class:'uph-subtitle',text:'Tareas independientes'}),scroll);
 }

 const tasksCard=card('tasks','Tareas',button('Ver todas',navigate('tasks')));
 if(!openTasks.length)tasksCard.append(empty('No hay tareas pendientes en este proyecto.'));
 else{
  const taskList=el('ul',{class:'uph-task-list'});
  for(const task of openTasks.slice(0,6)){
   const[state,stateText]=taskStatus(task,today),service=serviceMap.get(stageMap.get(task.stage_id)?.service_id),date=day(task.due_on);
   taskList.append(el('li',{},el('div',{class:'uph-task-copy'},button(text(task.title,'Tarea'),taskNavigation(task),{class:'uph-task-title'})||el('strong',{text:text(task.title,'Tarea')}),muted((task.task_kind==='operational'?FIRMS[task.firm_key]+' · Tarea independiente':FIRMS[service?.firm_key]||'Servicio')+(text(task.assignee_label)||previewFor(task,service)?' · '+(task.assignee_label||previewFor(task,service)):''))),el('div',{class:'uph-task-meta'},el('span',{class:'uph-status','data-state':state,text:stateText}),el('span',{class:'uph-task-date',text:date?dayText(date):'Sin fecha'}))));
  }
  tasksCard.append(taskList);
 }
 const billingCard=card('billing','Billing',button('Ver cobros',navigate('billing')));
 billingCard.append(el('div',{class:'uph-billing-empty'},el('span',{class:'uph-billing-symbol','aria-hidden':'true',text:'$'}),el('h3',{text:'Cobros del proyecto'}),muted(restrictedData?'Sin acceso a la información de cobros.':'Sin información de cobros en esta vista.')));
 const aside=el('aside',{class:'uph-aside'},clientCard,eventsCard);
 const main=el('div',{class:'uph-main'},scheduleCard,el('div',{class:'uph-bottom'},tasksCard,billingCard));
 grid.append(aside,main);root.append(grid);return root;
}
