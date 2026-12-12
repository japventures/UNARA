import {FIRMS,STATUSES,progress} from '../1.5.43/model.mjs';
import {HOME_TABS,calendarDate,buildHomeSummary,homeGanttModel} from './home-summary.mjs';
const dateText=day=>calendarDate(day)?new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z')):'Por configurar';
export function renderAdminHome({document:doc,data={},nowDate,onNewTask,onCreateProject,onOpenProject,onTask,onOperationalTask,operationalTasks=[],onAllProjects,taskView={},onTaskViewChange,busy=false,firmScope='all',scopeLabel=null,allowedFirms,tab='overview',onTabChange,showNavigation=false}={}){
 if(!doc?.createElement)throw new TypeError('Falta el documento del Home.');
 const el=(tag,props={},...children)=>{const n=doc.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const child of children.flat())if(child!=null)n.append(child.nodeType?child:doc.createTextNode(String(child)));return n;};
 const button=(text,action,props={})=>{const n=el('button',{type:'button',text,...props,disabled:busy||typeof action!=='function'});n.addEventListener('click',()=>{if(!n.disabled)action();});return n;};
 const chosen=HOME_TABS.some(([key])=>key===tab)?tab:'overview',root=el('section',{class:'unara-admin-home','aria-label':'Home del equipo','data-home-tab':chosen});
 if(showNavigation){const nav=el('nav',{class:'unara-context-tabs','aria-label':'Menú 2 · Home'});for(const[key,text]of HOME_TABS){const b=button(text,typeof onTabChange==='function'?()=>onTabChange(key):undefined);b.setAttribute('aria-current',key===chosen?'page':'false');nav.append(b);}root.append(nav);}
 const today=calendarDate(nowDate)||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const heading=el('header',{class:'uah-heading'},el('h1',{text:HOME_TABS.find(([key])=>key===chosen)[1]}));root.append(heading);
 let summary;try{summary=buildHomeSummary(data,{today,firmScope,allowedFirms,operationalTasks});}catch{root.append(el('p',{class:'uah-empty',role:'status',text:'La información del Home no está disponible en esta lectura.'}));return root;}
 root.append(el('p',{class:'uah-muted uah-global-scope',text:scopeLabel?'Información de '+scopeLabel:'Información de tus empresas y equipos disponibles'}));
 const taskKey=task=>task.task_kind==='operational'?task.key:task.id,targetFor=task=>summary.taskTargets.get(taskKey(task)),taskAction=(task,target)=>task.task_kind==='operational'?(typeof onOperationalTask==='function'?()=>onOperationalTask(task,target):undefined):(typeof onTask==='function'?()=>onTask(task,target):undefined),taskList=el('ul',{class:'uah-task-list'});
 const isBlocked=t=>t.status==='blocked'||t.dependency_blocked===true;
 function row(task){
  const target=targetFor(task),project=summary.projectMap.get(target.projectId),service=summary.serviceMap.get(target.serviceId),day=calendarDate(task.due_on),blocked=task.dependency_blocked===true;
  return el('li',{class:'uah-task-row'},el('div',{class:'uah-task-copy'},button(task.title||'Tarea sin título',taskAction(task,target),{class:'uah-task-title'}),el('p',{class:'uah-muted',text:(project?.title||'Proyecto')+' · '+(FIRMS[target.firmKey]||target.firmKey)+(task.task_kind==='operational'?' · Tarea independiente':'')}),el('p',{class:'uah-muted',text:task.assignee_label||'Responsable por asignar'})),el('div',{class:'uah-task-state'},el('span',{class:'uah-date-badge','data-state':!blocked&&day&&day<today?'overdue':'normal',text:blocked?'En espera de la tarea anterior':day?(day<today?'Vencida · ':day===today?'Hoy · ':'')+dateText(day):'Sin fecha definida'}),el('small',{text:STATUSES[task.status]||'Estado por revisar'})));
 }
 if(chosen==='tasks'){
  const panel=el('section',{class:'uah-panel uah-tasks'},el('h2',{text:'Tareas del Equipo'})),caption=el('p',{class:'uah-muted uah-caption',role:'status'}),filters=el('nav',{class:'uah-filters','aria-label':'Filtrar tareas del equipo'}),filterButtons=new Map(),pager=el('div',{class:'uah-filters','aria-label':'Páginas de tareas'});
  const initial=taskView&&typeof taskView==='object'?taskView:{},fixed=summary.firms.includes(firmScope)?firmScope:null;
  let selectedFirm=fixed||(summary.firms.includes(initial.firm)?initial.firm:'all'),due=['all','overdue','upcoming','blocked','undated'].includes(initial.due)?initial.due:'all',page=1;
  const options=[['all','Todos mis equipos'],...Object.entries(FIRMS).filter(([key])=>key!=='casa_norte')],select=el('select',{name:'home_team','aria-label':'Equipo de las tareas',disabled:busy||Boolean(fixed)},options.map(([value,text])=>el('option',{value,text,disabled:value!=='all'&&!summary.firms.includes(value)})));select.value=selectedFirm;
  const remember=()=>{if(typeof onTaskViewChange==='function')onTaskViewChange({firm:selectedFirm,due});};
  function paint(){
   const late=new Set(summary.overdue.map(taskKey)),upcoming=new Set(summary.upcoming.map(taskKey));
   const selected=summary.pending.filter(t=>(selectedFirm==='all'||targetFor(t).firmKey===selectedFirm)&&(due==='overdue'?late.has(taskKey(t)):due==='upcoming'?upcoming.has(taskKey(t)):due==='blocked'?isBlocked(t):due==='undated'?!calendarDate(t.due_on):true)).slice().sort((a,b)=>(calendarDate(a.due_on)||'9999-12-31').localeCompare(calendarDate(b.due_on)||'9999-12-31')||String(a.id).localeCompare(String(b.id)));
   const pages=Math.max(1,Math.ceil(selected.length/50));page=Math.min(page,pages);for(const[key,node]of filterButtons)node.setAttribute('aria-pressed',String(key===due));
   taskList.replaceChildren(...selected.slice((page-1)*50,page*50).map(row));if(!selected.length)taskList.append(el('li',{class:'uah-empty',text:'No hay tareas pendientes para este filtro.'}));
   caption.textContent=selected.length+' tareas pendientes · '+(selectedFirm==='all'?'todos mis equipos':FIRMS[selectedFirm])+(pages>1?' · página '+page+' de '+pages:'');
   pager.replaceChildren();if(pages>1){const prev=button('Anterior',()=>{page--;paint();}),next=button('Siguiente',()=>{page++;paint();});prev.disabled=busy||page<=1;next.disabled=busy||page>=pages;pager.append(prev,next);}
  }
  select.addEventListener('change',()=>{if(busy||fixed)return;selectedFirm=summary.firms.includes(select.value)?select.value:'all';page=1;remember();paint();});
  for(const[key,label]of [['all','Todas'],['overdue','Vencidas'],['upcoming','Próximos 7 días'],['blocked','Bloqueadas'],['undated','Sin fecha']]){const b=button(label,()=>{due=key;page=1;remember();paint();},{class:'uah-filter'});filterButtons.set(key,b);filters.append(b);}
  panel.append(el('label',{class:'uah-team-filter'},el('span',{text:'Equipo'}),select),filters,caption,taskList,pager);paint();root.append(panel);return root;
 }
 if(chosen==='gantt'){
  const panel=el('section',{class:'uah-panel uah-gantt'},el('h2',{text:'Gantt UNARA'}));
  const controls=el('div',{class:'uah-filters'}),chart=el('div',{class:'uah-gantt-results'});
  const picker=(label,all)=>{
   const select=el('select',{'aria-label':label,disabled:busy},el('option',{value:'',text:all}));
   controls.append(el('label',{class:'uah-team-filter'},el('span',{text:label}),select));
   return select;
  };
  const projectPicker=picker('Proyecto','Todos los proyectos'),servicePicker=picker('Servicio','Todos los servicios y tareas');
  const scheduledProjects=new Set([...summary.services,...summary.operationalTasks].map(row=>row.project_id));
  for(const project of summary.projects.filter(row=>scheduledProjects.has(row.id)))projectPicker.append(el('option',{value:project.id,text:project.title}));
  function servicesInProject(){
   return summary.services.filter(row=>!projectPicker.value||row.project_id===projectPicker.value);
  }
  function updateServices(){
   servicePicker.options.length=1;
   for(const service of servicesInProject()){
    const project=summary.projectMap.get(service.project_id);
    servicePicker.append(el('option',{value:service.id,text:projectPicker.value?service.title:service.title+' · '+project.title}));
   }
  }
  function drawChart(){
   chart.replaceChildren();
   const services=servicesInProject().filter(row=>!servicePicker.value||row.id===servicePicker.value);
   const operationalTasks=summary.operationalTasks.filter(row=>!servicePicker.value&&(!projectPicker.value||row.project_id===projectPicker.value));
   const model=homeGanttModel({...summary,services,operationalTasks});
  if(model.start&&model.end)chart.append(el('p',{class:'uah-gantt-window',text:dateText(model.start)+' — '+dateText(model.end)}));
  if(!model.rows.length)chart.append(el('p',{class:'uah-empty',text:'Todavía no hay servicios ni tareas independientes para mostrar.'}));
  for(const item of model.rows){
   const independent=item.kind==='operational',task=item.task,service=item.service,stageIds=new Set(independent?[]:summary.stages.filter(g=>g.service_id===service.id).map(g=>g.id)),counts=progress(independent?[task]:summary.serviceTasks.filter(t=>stageIds.has(t.stage_id))),firmKey=independent?task.firm_key:service.firm_key,projectId=independent?task.project_id:service.project_id,track=el('div',{class:'uah-gantt-track','aria-label':item.dated?'Del '+dateText(item.start)+' al '+dateText(item.end):'Fechas por configurar'});
   if(item.dated){const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),bar=doc.createElementNS(ns,'rect');svg.setAttribute('viewBox','0 0 100 32');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');bar.setAttribute('class','uah-gantt-bar');bar.setAttribute('x',String(item.left));bar.setAttribute('y','6');bar.setAttribute('width',String(item.width));bar.setAttribute('height','20');bar.setAttribute('rx','1');svg.append(bar);track.append(svg);}else track.append(el('span',{class:'uah-muted',text:'Fechas por configurar'}));
   chart.append(el('article',{class:'uah-gantt-row','data-task-kind':independent?'operational':'service','data-gantt-key':item.key},el('div',{},button(item.project?.title||'Proyecto',typeof onOpenProject==='function'?()=>onOpenProject(projectId):undefined,{class:'uah-project-title'}),independent?button(task.title,taskAction(task,targetFor(task)),{class:'uah-task-title'}):el('p',{class:'uah-muted',text:service.title}),el('p',{class:'uah-muted',text:FIRMS[firmKey]+(independent?' · Tarea independiente':'')}),el('small',{text:dateText(item.start)+' — '+dateText(item.end)})),track,el('span',{class:'uah-muted',text:counts.total?counts.completed+'/'+counts.total+' tareas · '+counts.percent+'%':'Sin tareas aplicables'})));
  }
  }
  projectPicker.addEventListener('change',()=>{updateServices();drawChart();});
  servicePicker.addEventListener('change',drawChart);
  panel.append(controls,chart);updateServices();drawChart();
  root.append(panel);return root;
 }
 const metrics=el('dl',{class:'uah-metrics'});for(const[name,value]of [['Proyectos activos',summary.projects.length],['Proyectos con tareas vencidas',summary.lateProjects],['Tareas aplicables',summary.tasks.filter(task=>task.status!=='not_applicable').length],['Tareas pendientes',summary.pending.length],['Tareas vencidas',summary.overdue.length],['Servicios activos',summary.services.length],['Próximos 7 días',summary.upcoming.length]])metrics.append(el('div',{},el('dt',{text:name}),el('dd',{text:value})));
 function overdueAction(firm){
  if(typeof onTaskViewChange!=='function'||typeof onTabChange!=='function')return undefined;
  return ()=>{onTaskViewChange({firm,due:'overdue'});onTabChange('tasks');};
 }
 const teams=el('section',{class:'uah-panel uah-team-summary'},el('h2',{text:'Resumen por empresa / equipo'})),table=el('table',{class:'uah-summary-table'}),head=el('tr');for(const name of ['Empresa / equipo','Proyectos activos','Proyectos con atrasos','Tareas aplicables','Tareas pendientes','Tareas vencidas'])head.append(el('th',{scope:'col',text:name}));const body=el('tbody');for(const team of summary.teams){const tr=el('tr');tr.append(el('th',{scope:'row',text:FIRMS[team.key]}));for(const value of [team.projects,team.lateProjects,team.total,team.pending])tr.append(el('td',{text:value}));
  const cell=el('td');
  if(team.overdue>0)cell.append(button(String(team.overdue),overdueAction(team.key),{class:'uah-link','aria-label':'Ver tareas vencidas de '+FIRMS[team.key]+': '+team.overdue}));
  else cell.textContent='0';
  tr.append(cell);body.append(tr);}table.append(el('thead',{},head),body);teams.append(el('div',{class:'uah-table-scroll',role:'region',tabIndex:0,'aria-label':'Resumen por empresa y equipo; desplaza para ver todas las columnas'},table));if(!summary.teams.length)teams.append(el('p',{class:'uah-empty',text:'No hay empresas disponibles en esta lectura.'}));
 heading.append(button('+ Nueva tarea',onNewTask,{class:'ui-new'}));
 const indicators=el('div',{class:'ui-indicators'});
 for(const [key,label,count] of [
  ['overdue','Vencidas',summary.overdue.length],
  ['upcoming','Próximos 7 días',summary.upcoming.length],
  ['blocked','Bloqueadas',summary.pending.filter(isBlocked).length]
 ]){
  const action=typeof onTaskViewChange==='function'&&typeof onTabChange==='function'
   ?()=>{onTaskViewChange({firm:firmScope,due:key});onTabChange('tasks');}:undefined;
  const control=button('',action,{class:'ui-indicator','data-due':key});
  const ns='http://www.w3.org/2000/svg',ring=doc.createElementNS(ns,'svg');
  ring.setAttribute('viewBox','0 0 40 40');ring.setAttribute('aria-hidden','true');
  for(const arc of [false,true]){
   const circle=doc.createElementNS(ns,'circle');
   for(const [k,v] of Object.entries({cx:20,cy:20,r:17,pathLength:100}))circle.setAttribute(k,String(v));
   if(arc)circle.setAttribute('stroke-dasharray',String(count*100/Math.max(1,summary.pending.length))+' 100');
   ring.append(circle);
  }
  control.append(ring,el('strong',{text:count}),el('span',{text:label}));
  indicators.append(control);
 }
 const byDate=(a,b)=>(calendarDate(a.due_on)||'9999').localeCompare(calendarDate(b.due_on)||'9999');
 const ordered=summary.pending.slice().sort(byDate);
 const attention=el('section',{class:'uah-panel uah-tasks'},el('div',{class:'uah-panel-heading'},
  el('h2',{text:'Requiere atención'}),button('Ver vencidas',overdueAction(firmScope),{class:'uah-link'})));
 const priority=new Set([...summary.overdue.sort(byDate),...ordered.filter(t=>t.due_on===today||isBlocked(t)),...ordered]);
 for(const task of [...priority].slice(0,5))taskList.append(row(task));
 if(!priority.size)taskList.append(el('li',{class:'uah-empty',text:'Sin tareas pendientes en esta vista.'}));
 attention.append(taskList);
 const projects=el('section',{class:'uah-panel uah-projects'},el('div',{class:'uah-panel-heading'},
  el('h2',{text:'Proyectos en curso'}),button('Ver todos',onAllProjects,{class:'uah-link'})));
 const nextByProject=new Map();
 for(const t of ordered){
  const id=targetFor(t)?.projectId,previous=nextByProject.get(id);
  if(!previous||isBlocked(previous)&&!isBlocked(t))nextByProject.set(id,t);
 }
 for(const p of summary.projects.slice(0,6)){
  const next=nextByProject.get(p.id);
  const stage=next?.task_kind==='operational'?'Tarea independiente':summary.stageMap.get(next?.stage_id)?.title;
  const open=button('',typeof onOpenProject==='function'?()=>onOpenProject(p.id):undefined,{class:'ui-project'});
  open.append(el('strong',{text:p.title||'Proyecto sin título'}),el('span',{text:stage||(next?'En curso':'Sin pendientes')}),
   el('small',{text:next?(isBlocked(next)?'En espera · ':'Siguiente · ')+next.title:'Ver ficha del proyecto'}));
  projects.append(open);
 }
 if(!summary.projects.length)projects.append(el('p',{class:'uah-empty',text:'Todavía no hay proyectos activos disponibles.'}));
 root.append(indicators,el('div',{class:'ui-panels'},attention,projects),
  el('details',{class:'ui-totals'},el('summary',{text:'Indicadores y resumen por empresa'}),metrics,teams));
 return root;
}
