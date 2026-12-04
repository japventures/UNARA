import {FIRMS,STATUSES,progress,projectTasks} from '../1.3.0/model.mjs';

const label=(value,fallback)=>typeof value==='string'&&value.trim()?value.trim():fallback;
const pending=task=>!['completed','not_applicable'].includes(task.status);
const list=value=>Array.isArray(value)?value:[];
const statusLabel=value=>({active:'Activo',archived:'Archivado',draft:'Borrador'})[value]||'Estado no disponible';

// Reject invalid calendar days (including JS Date rollover); no date for
// unknown values and no appointment implied by a task deadline.
function calendar(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const stamp=Date.parse(value+'T12:00:00Z');
 return Number.isFinite(stamp)&&new Date(stamp).getUTCFullYear()>0&&new Date(stamp).toISOString().slice(0,10)===value?value:null;
}
const dateLabel=day=>new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
const addDays=(day,amount)=>new Date(Date.parse(day+'T12:00:00Z')+amount*86400000).toISOString().slice(0,10);
function createdAt(value){
 if(typeof value!=='string'||!calendar(value.slice(0,10))||!Number.isFinite(Date.parse(value)))return null;
 return value.slice(0,10);
}
function due(value,today){
 const day=calendar(value);
 if(!day)return {day:null,state:'undated',text:value==null||value===''?'Sin fecha definida':'Fecha por corregir'};
 return {day,state:day<today?'overdue':day===today?'today':'upcoming',text:(day<today?'Vencida · ':day===today?'Hoy · ':'')+dateLabel(day)};
}
function taskOrder(a,b){
 const x=calendar(a.due_on),y=calendar(b.due_on);
 if(Boolean(x)!==Boolean(y))return x?-1:1;
 return (x||'').localeCompare(y||'')||(Number.isFinite(a.position)?a.position:Infinity)-(Number.isFinite(b.position)?b.position:Infinity)||String(a.id||'').localeCompare(String(b.id||''));
}

function createElementFactory(document){
 if(!document?.createElement)throw new TypeError('Falta el documento del Home.');
 return (tag,props={},...children)=>{
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(props)){
   if(key==='text')node.textContent=String(value??'');
   else if(key==='class')node.className=value;
   else if(key in node)node[key]=value;
   else node.setAttribute(key,String(value));
  }
  for(const child of children.flat())if(child!=null)node.append(child.nodeType?child:document.createTextNode(String(child)));
  return node;
 };
}

/** Display-only Home over the authorized, already company-scoped snapshot.
 * No fetch, writes, source-wide access, identity inference or simulated state.
 */
export function renderWorkspaceHome({document,data={},projectId=null,companyLabel,nowDate,busy=false,onOpenProject,onTask,onAllTasks,onProgress,onFiles}={}){
 const el=createElementFactory(document);
 const button=(text,action,props={})=>{
  if(typeof action!=='function')return null;
  const node=el('button',{type:'button',class:'uwh-link',text,...props,disabled:busy});
  node.addEventListener('click',()=>{if(!node.disabled)action();});return node;
 };
 const today=calendar(nowDate)||calendar(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
 const until=addDays(today,7);
 const available=['projects','services','stages','tasks'].every(key=>Array.isArray(data?.[key]));
 const all=available?data.projects:[];
 const projects=projectId===null?all.slice():all.filter(p=>p.id===projectId);
 const active=projects.filter(p=>p.status==='active');
 const activeIds=new Set(active.map(p=>p.id));
 const selected=projectId===null?null:projects[0]||null;
 const company=label(companyLabel,'Todas las empresas');
 const context=projectId===null?company:selected?company+' · '+label(selected.title,'Proyecto sin título'):company+' · Proyecto no disponible';
 const root=el('section',{class:'unara-workspace-home','aria-label':'Home del espacio de trabajo'},
  el('header',{class:'uwh-heading'},el('div',{},el('h1',{text:'Home'}),el('p',{class:'uwh-context',text:context})),
   el('time',{class:'uwh-date',dateTime:today,text:new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(today+'T12:00:00Z'))})));

 const selectedIds=new Set(projects.map(p=>p.id));
 const services=available?data.services.filter(s=>selectedIds.has(s.project_id)):[];
 const activeServices=services.filter(s=>s.active===true&&activeIds.has(s.project_id));
 const serviceMap=new Map(activeServices.map(s=>[s.id,s]));
 const projectMap=new Map(active.map(p=>[p.id,p]));
 const stageMap=new Map((available?data.stages:[]).filter(s=>serviceMap.has(s.service_id)).map(s=>[s.id,s]));
 const tasks=active.flatMap(p=>projectTasks(data,p.id)).filter(t=>stageMap.has(t.stage_id));
 const openTasks=tasks.filter(pending).slice().sort(taskOrder);
 const upcoming=openTasks.filter(task=>{const day=calendar(task.due_on);return day&&day>=today&&day<until;});
 const scopeFor=task=>{const service=serviceMap.get(stageMap.get(task.stage_id)?.service_id);return service?{projectId:service.project_id,serviceId:service.id}:null;};
 const empty=(text)=>el('p',{class:'uwh-empty',text});
 const unavailable='La información no está disponible en esta lectura.';
 const missing=projectId!==null&&!selected;
 const canShow=available&&!missing;
 const card=(key,title,action=null)=>el('section',{class:'uwh-card uwh-'+key,'aria-label':title},el('header',{class:'uwh-card-head'},el('h2',{text:title}),action));
 const note=text=>el('p',{class:'uwh-muted',text});

 const client=card('client','Client info');
 client.append(note('La ficha completa del cliente aún no está conectada'),el('p',{class:'uwh-source',text:'Fuente: Datos del proyecto'}));
 if(!canShow)client.append(empty(missing?'Este proyecto no está disponible en la lectura actual.':unavailable));
 else if(!projects.length)client.append(empty('No hay proyectos en este espacio.'));
 else{
  client.append(el('p',{class:'uwh-count-label',text:projectId===null?'Proyectos · '+projects.length:'Proyecto'}));
  const projectList=el('ul',{class:'uwh-project-list'});
  for(const project of projects){
   const own=services.filter(s=>s.project_id===project.id);
   const added=createdAt(project.created_at);
   const details=el('dl',{class:'uwh-pairs'},el('dt',{text:'Estado'}),el('dd',{text:statusLabel(project.status)}),el('dt',{text:'Alta'}),el('dd',{text:added?dateLabel(added):'No disponible'}));
   if(project.development_route==='shovel_ready'||project.development_route==='from_scratch')details.append(el('dt',{text:'Modalidad'}),el('dd',{text:project.development_route==='shovel_ready'?'Shovel Ready':'Desarrollo desde cero'}));
   if(project.disposition==='retain'||project.disposition==='sell')details.append(el('dt',{text:'Destino'}),el('dd',{text:project.disposition==='retain'?'Conservar':'Vender'}));
   const serviceList=el('ul',{class:'uwh-service-list'});
   for(const service of own){const firm=FIRMS[service.firm_key]||'Empresa no identificada';serviceList.append(el('li',{},el('strong',{text:firm}),el('span',{text:label(service.title,'Servicio sin título')+(service.active===true?'':' · Inactivo')})));}
   const name=label(project.title,'Proyecto sin título');
   const open=projectId===null&&typeof onOpenProject==='function'?button('Abrir proyecto',()=>onOpenProject(project.id),{'aria-label':'Abrir proyecto: '+name}):null;
   projectList.append(el('li',{class:'uwh-project'},el('h3',{text:name}),details,el('p',{class:'uwh-count-label',text:'Servicios / empresas'}),own.length?serviceList:note('Sin servicios registrados'),open));
  }
  client.append(projectList);
  if(typeof onFiles==='function')client.append(button('Ver archivos',()=>onFiles(projectId),{class:'uwh-link uwh-files'}));
 }

 const taskCard=card('tasks','Tasks',canShow&&typeof onAllTasks==='function'?button('Ver todas',()=>onAllTasks()):null);
 if(!canShow)taskCard.append(empty(unavailable));
 else if(!openTasks.length)taskCard.append(empty('No hay tareas pendientes en este espacio.'));
 else{
  taskCard.append(note('Mostrando '+Math.min(5,openTasks.length)+' de '+openTasks.length+' tareas pendientes.'));
  const taskList=el('ul',{class:'uwh-task-list'});
  for(const task of openTasks.slice(0,5)){
   const target=scopeFor(task),project=projectMap.get(target?.projectId),service=serviceMap.get(target?.serviceId),when=due(task.due_on,today),name=label(task.title,'Tarea sin título');
   const subtitle=label(project?.title,'Proyecto')+' · '+(FIRMS[service?.firm_key]||label(service?.title,'Servicio'));
   const title=target&&typeof onTask==='function'?button(name,()=>onTask(task,target),{class:'uwh-task-link','aria-label':'Abrir tarea: '+name+' · '+subtitle}):el('strong',{text:name});
   taskList.append(el('li',{class:'uwh-task-row'},el('div',{class:'uwh-task-copy'},title,note(subtitle),note(label(task.assignee_label,'Responsable por asignar'))),
    el('div',{class:'uwh-task-meta'},el('span',{class:'uwh-due','data-state':when.state,text:when.text}),el('span',{class:'uwh-status','data-status':task.status,text:STATUSES[task.status]||'Estado por revisar'}))));
  }
  taskCard.append(taskList);
 }

 const progressCard=card('progress','Progress',canShow&&typeof onProgress==='function'?button('Ver cronograma',()=>onProgress(projectId)):null);
 const ratioRow=(ratio,description)=>el('div',{class:'uwh-ratio'},el('div',{class:'uwh-ratio-head'},el('span',{text:description}),el('strong',{text:ratio.percent===null?'—':ratio.percent+'%'})),
  ratio.percent===null?note('Sin tareas aplicables'):el('progress',{max:100,value:ratio.percent,'aria-label':description+': '+ratio.completed+' de '+ratio.total+' tareas aplicables completadas'}),
  ratio.percent===null?null:note(ratio.completed+' de '+ratio.total+' tareas completadas'));
 if(!canShow)progressCard.append(empty(unavailable));
 else{
  progressCard.append(ratioRow(progress(tasks),'Avance de coordinación'),note('Calculado con tareas de servicios activos; no representa avance físico de obra.'));
  if(active.length){
   const rows=el('ul',{class:'uwh-progress-list'});
   for(const project of active){const own=tasks.filter(t=>scopeFor(t)?.projectId===project.id);rows.append(el('li',{},ratioRow(progress(own),label(project.title,'Proyecto sin título'))));}
   progressCard.append(el('p',{class:'uwh-count-label',text:'Por proyecto'}),rows);
  }else progressCard.append(empty('No hay proyectos activos.'));
 }

 const events=card('events','Upcoming events');
 events.append(el('p',{class:'uwh-count-label',text:'Vencimientos de tareas · próximos 7 días'}),note('Calendario de citas pendiente de conexión'));
 if(!canShow)events.append(empty(unavailable));
 else if(!upcoming.length)events.append(empty('No hay vencimientos de tareas en los próximos 7 días.'));
 else{
  const deadlines=el('ul',{class:'uwh-events-list'});
  for(const task of upcoming){
   const target=scopeFor(task),project=projectMap.get(target?.projectId),name=label(task.title,'Tarea sin título'),day=calendar(task.due_on);
   const title=target&&typeof onTask==='function'?button(name,()=>onTask(task,target),{class:'uwh-task-link','aria-label':'Abrir tarea: '+name}):el('strong',{text:name});
   deadlines.append(el('li',{class:'uwh-event-row'},el('time',{class:'uwh-event-date',dateTime:day,text:dateLabel(day)}),el('div',{},title,note(label(project?.title,'Proyecto')))));
  }
  events.append(deadlines);
 }
 root.append(el('div',{class:'uwh-grid'},client,taskCard,progressCard,events));
 return root;
}

export function renderNotesUnavailable({document,companyLabel,projectTitle,onBack}={}){
 const el=createElementFactory(document);
 const context=[label(companyLabel,null),label(projectTitle,null)].filter(Boolean).join(' · ');
 const root=el('section',{class:'unara-workspace-home uwh-notes','aria-label':'Notes'},
  el('header',{class:'uwh-heading'},el('div',{},el('h1',{text:'Notes'}),context?el('p',{class:'uwh-context',text:context}):null)),
  el('section',{class:'uwh-card uwh-notes-panel'},el('h2',{text:'Notas pendientes de conexión'}),
   el('p',{class:'uwh-muted',text:'Las notas aún no están conectadas a este espacio de trabajo. No se pueden consultar ni guardar desde aquí.'})));
 if(typeof onBack==='function'){const back=el('button',{type:'button',class:'uwh-link',text:'Volver al Home'});back.addEventListener('click',()=>onBack());root.append(back);}
 return root;
}
