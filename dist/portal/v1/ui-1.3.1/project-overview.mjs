import {FIRMS,STATUSES} from '../1.5.43/model.mjs';
import {createCompanyFolderMark} from '../1.5.7/company-folder-marks.mjs';
import {projectOverviewModel,overviewGanttAssignees,normalizeOverviewGanttView,filteredOverviewGantt,overviewGanttRange,overviewGanttGeometry} from './project-overview-model.mjs?v=1.3.12.1';

const text=value=>typeof value==='string'?value.trim():'';
const label=text,rows=value=>Array.isArray(value)?value:[];
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
function factory(document){
 if(!document?.createElement)throw TypeError('Falta el documento de Overview.');
 return (tag,props={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='text')n.textContent=String(v??'');else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,String(v));}for(const c of children.flat())if(c!=null)n.append(c.nodeType?c:document.createTextNode(String(c)));return n;};
}
const dateText=value=>value?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Sin fecha';
/** Consolidated presentation only. Every supplied dataset must already be
 * authorized by its reader. No fetch, Auth operation, or provider integration. */
export function renderProjectOverview({development=null,onOpenFirm,document,project=null,services=[],loadState={status:'loading'},busy=false,onRefresh,onChangeProject,onOperationalTask,details=null,operationalTasks=[],allowedFirmKeys=null,nowDate,activeTab='summary',onTabChange,getView,view=null,onViewChange,permissions={},panels={}}={}){
 const el=factory(document),status=loadState?.status||'loading',root=el('section',{class:'unara-project-overview po55 po60','aria-label':'Overview del proyecto','aria-busy':busy||status==='loading'||status==='idle'?'true':'false'});
 const button=(title,fn,disabled=false)=>{const n=el('button',{type:'button',class:'po-button',text:title,disabled:busy||disabled||typeof fn!=='function'});n.addEventListener('click',()=>{if(!n.disabled)fn();});return n;};
 const notice=(title,error=false)=>el('p',{class:'po-notice'+(error?' po-notice--error':''),role:error?'alert':'status',text:title});
 const heading=el('header',{class:'po-heading'},el('div',{class:'po-heading-copy'},el('h2',{text:'Overview'}),el('p',{class:'po-muted',text:project?.title||'Todos los servicios del proyecto en un solo lugar.'}))),actions=el('div',{class:'po-actions'});
 actions.append(button('Cambiar proyecto',onChangeProject),button('Actualizar',onRefresh,status==='loading'||status==='idle'));heading.append(actions);root.append(heading);
 const tabs=[['summary','Resumen'],['services','Servicios'],['tasks','Tareas'],['gantt','Gantt'],['billing','Cobros'],['notes','Notas'],['files','Archivos']];
 const available=key=>['summary','services','tasks','gantt'].includes(key)||(permissions[key]===true&&typeof panels[key]==='function');
 let selected=tabs.some(([key])=>key===activeTab)&&available(activeTab)?activeTab:'summary';
 const nav=el('nav',{class:'po55-menu','aria-label':'Menú 2 · Overview'}),body=el('div',{class:'po55-panel'}),buttons=new Map();
 for(const[key,title]of tabs){const tab=button(title,()=>selectTab(key),status!=='ready'||!available(key));tab.classList.add('po55-tab');tab.setAttribute('aria-disabled',String(tab.disabled));if(!available(key))tab.title='Sin acceso a esta sección';nav.append(tab);buttons.set(key,tab);}
 root.append(nav,body);
 let model=null,errorMessage='';
 if(status==='ready'&&project){try{model=projectOverviewModel({project,services,details,operationalTasks,allowedFirmKeys,...(nowDate?{nowDate}:{})});}catch{errorMessage='No se pudo confirmar el detalle del proyecto. Actualiza la lectura antes de continuar.';}}
 let ganttView=null;
 if(model){let supplied=view;try{if(typeof getView==='function')supplied=getView(model.project.id);}catch{}ganttView=normalizeOverviewGanttView(model,supplied);}
 function selectTab(key){const target=buttons.get(key);if(busy||status!=='ready'||!target||target.disabled||!available(key))return;selected=key;onTabChange?.(key);draw();target.focus();}
 function empty(title,description){return el('div',{class:'po-empty'},el('h3',{text:title}),el('p',{class:'po-muted',text:description}));}
 function renderServices(){
  if(!model.services.length)return empty('Sin servicios para mostrar',model.operational_tasks.length?'Este proyecto tiene tareas independientes, sin una plantilla de servicio.':'Los servicios disponibles del proyecto aparecerán aquí.');
  const grid=el('div',{class:'po-service-grid'});
  for(const s of model.services){
   const mark=createCompanyFolderMark(document,s.firm_key),identity=el('header',{class:'po-service-heading'}),art=el('span',{class:'po-company-mark','aria-hidden':'true'});
   if(mark)art.append(mark);identity.append(art,el('div',{class:'po-service-titles'},el('p',{class:'po-muted',text:FIRMS[s.firm_key]}),el('h3',{text:s.title})));
   const card=el('article',{class:'po-service-card'},identity,el('div',{class:'po-progress-label'},el('span',{text:s.total_tasks?s.completed_tasks+'/'+s.total_tasks+' tareas completadas':'Sin tareas aplicables'}),el('strong',{text:s.percent===null?'—':s.percent+'%'})));
   if(s.percent!==null)card.append(el('progress',{class:'po-progress',max:100,value:s.percent,'aria-label':'Avance de '+s.title}));
   const meta=el('div',{class:'po-service-meta'});
   if(s.stage_count!==null)meta.append(el('span',{text:s.completed_stage_count+'/'+s.stage_count+' etapas completadas'}));
   meta.append(el('span',{class:s.overdue_count?'po-overdue':'po-no-overdue',text:s.overdue_count?s.overdue_count+' tareas atrasadas':'Sin tareas atrasadas'}));
   if(s.start_on||s.end_on)meta.append(el('span',{text:dateText(s.start_on)+' → '+dateText(s.end_on)}));
   card.append(meta);if(typeof onOpenFirm==='function')card.append(button('Abrir '+FIRMS[s.firm_key],()=>onOpenFirm(s.firm_key)));grid.append(card);
  }return grid;
 }
 function renderSummary(){
  const m=model.summary,grid=el('div',{class:'po55-metrics po60-summary-metrics','aria-label':'Indicadores del proyecto'});
  for(const [title,value]of [['Servicios activos',m.services],['Empresas / equipos',m.companies],['Tareas aplicables',m.total_tasks],['Tareas pendientes',m.pending_tasks],['Tareas atrasadas',m.overdue_count]])grid.append(el('section',{class:'po55-metric'},el('span',{text:title}),el('strong',{text:value})));
  const progress=el('div',{class:'po60-consolidated'},el('span',{text:m.total_tasks?'Avance consolidado · '+m.completed_tasks+'/'+m.total_tasks+' tareas completadas':'Todavía no hay tareas aplicables.'}),el('strong',{text:m.percent===null?'—':m.percent+'%'}));
  if(m.percent!==null)progress.append(el('progress',{class:'po-progress',max:100,value:m.percent,'aria-label':'Avance consolidado del proyecto'}));
  const services=el('section',{class:'po60-summary-services'},el('header',{class:'po60-section-heading'},el('div',{},el('h3',{text:'Servicios del proyecto'}),el('p',{class:'po-muted',text:'Avance por tareas aplicables de cada equipo.'})),progress),renderServices());
  const compact=el('section',{class:'po60-summary-gantt'},el('header',{class:'po60-section-heading'},el('div',{},el('h3',{text:'Cronograma general'}),el('p',{class:'po-muted',text:'Una línea por servicio y tarea independiente. Las fechas son las registradas en el proyecto.'})),button('Ver Gantt detallado',()=>selectTab('gantt'))));
  compact.append(renderGanttChart(filteredOverviewGantt(model,null,{compact:true}),{compact:true}));
  const independent=model.operational_tasks.length?el('section',{class:'po60-independent-summary'},el('h3',{text:'Tareas independientes'}),el('p',{class:'po-muted',text:model.operational_tasks.filter(t=>t.status==='completed').length+'/'+model.operational_tasks.length+' completadas · sin servicio'}),button('Ver tareas independientes',()=>selectTab('tasks'))):null;
  return el('section',{class:'po60-summary'},grid,development?.('summary'),services,independent,compact);
 }
 function renderTasks(){
  if(!model.details_available)return empty('Detalle de tareas no disponible','Esta lectura contiene el avance consolidado. El detalle de tareas todavía no está disponible en esta vista.');
  const section=el('section',{},el('h3',{text:'Tareas de todos los equipos'})),filters=el('div',{class:'po55-filters'}),query=el('input',{type:'search',maxLength:240,placeholder:'Buscar tarea, etapa o responsable','aria-label':'Buscar tareas del proyecto'}),company=el('select',{'aria-label':'Empresa o equipo de la tarea'}),state=el('select',{'aria-label':'Estado de las tareas'}),list=el('div',{class:'po55-task-list'}),result=el('p',{class:'po-muted',role:'status','aria-live':'polite'}),pages=el('nav',{class:'po-actions','aria-label':'Páginas de tareas'});
  company.append(el('option',{value:'all',text:'Todos los equipos'}));
  for(const key of new Set([...model.services.map(s=>s.firm_key),...model.operational_tasks.map(t=>t.firm_key)]))company.append(el('option',{value:key,text:FIRMS[key]}));
  for(const [value,title]of [['all','Todas'],['pending','Pendientes'],['overdue','Atrasadas'],['completed','Completadas']])state.append(el('option',{value,text:title}));
  const kind=el('select',{'aria-label':'Tipo de tarea'});for(const [value,title]of [['all','Todos los tipos'],['service','Tareas de servicios'],['operational','Tareas independientes']])kind.append(el('option',{value,text:title}));
  filters.append(query,company,state,kind);if(!model.service_details_available&&model.services.some(s=>s.total_tasks>0))section.append(notice('Se muestran las tareas independientes. El detalle de tareas de servicios no está incluido en esta lectura.'));section.append(filters,result,list,pages);let page=1;
  function redraw(){
   const term=fold(query.value),filtered=model.tasks.filter(t=>(kind.value==='all'||kind.value==='operational'&&t.task_kind==='operational'||kind.value==='service'&&t.task_kind!=='operational')&&(company.value==='all'||t.firm_key===company.value)&&(state.value==='all'||state.value==='pending'&&!['completed','not_applicable'].includes(t.status)||state.value==='overdue'&&t.overdue||state.value==='completed'&&t.status==='completed')&&(!term||fold([t.title,t.stage_title,t.service_title,t.assignee_label].join(' ')).includes(term))),totalPages=Math.max(1,Math.ceil(filtered.length/30));page=Math.min(page,totalPages);
   list.replaceChildren();pages.replaceChildren();result.textContent=filtered.length+' tarea'+(filtered.length===1?'':'s');pages.hidden=totalPages===1;
   if(!filtered.length){list.append(empty(model.tasks.length?'Sin tareas para este filtro':'Sin tareas disponibles',model.tasks.length?'Prueba con otro equipo, estado o búsqueda.':'Las tareas disponibles del proyecto aparecerán aquí.'));return;}
   for(const t of filtered.slice((page-1)*30,page*30)){
    const card=el('article',{class:'po55-task'+(t.overdue?' po55-task--overdue':'')},el('p',{class:'po-muted',text:FIRMS[t.firm_key]+' · '+t.service_title+' · '+t.stage_title}),el('h4',{},t.task_kind==='operational'?button(t.title,typeof onOperationalTask==='function'?()=>onOperationalTask(t,{taskKind:'operational',key:t.key,taskId:t.id,projectId:model.project.id,firmKey:t.firm_key,serviceId:null}):undefined):t.title),el('p',{text:STATUSES[t.status]+(t.overdue?' · Atrasada':'')}),el('p',{class:'po-muted',text:'Inicio: '+dateText(t.starts_on)+' · Entrega: '+dateText(t.due_on)}));
    if(t.assignee_label)card.append(el('p',{class:'po-muted',text:'Responsable: '+t.assignee_label}));
    if(t.dependency_blocked)card.append(notice('En espera de la tarea anterior.'));
    else if(t.predecessor_id){const parent=model.tasks.find(v=>v.task_kind!=='operational'&&v.service_id===t.service_id&&v.id===t.predecessor_id);if(parent)card.append(el('p',{class:'po-muted',text:'Depende de: '+parent.title}));}
    list.append(card);
   }
   if(totalPages>1)pages.append(button('Anterior',()=>{page--;redraw();},page===1),el('span',{text:'Página '+page+' de '+totalPages}),button('Siguiente',()=>{page++;redraw();},page===totalPages));
  }
  for(const control of [query,company,state,kind])control.addEventListener(control===query?'input':'change',()=>{page=1;redraw();});redraw();return section;
 }
 function scheduleCopy(row){
  if(row.kind==='service'&&row.detail_available===false)return 'Fechas no disponibles en esta vista';
  if(row.schedule_state==='scheduled')return dateText(row.start)+' → '+dateText(row.end);
  if(row.schedule_state==='invalid_order')return 'Fechas por revisar: '+dateText(row.start)+' → '+dateText(row.end);
  if(row.schedule_state==='partial')return (row.start?'Inicio: '+dateText(row.start):'Inicio pendiente')+' · '+(row.end?'Entrega: '+dateText(row.end):'Entrega pendiente');
  return 'Sin fechas programadas';
 }
 function renderGanttChart(filtered,{compact=false}={}){
  const section=el('div',{class:'po60-chart','data-gantt-mode':compact?'summary':'detail'});
  if(filtered.invalidRange){section.append(notice('La fecha Hasta debe ser igual o posterior a Desde.',true));return section;}
  const source=filtered.rows;
  if(!source.length){
   section.append(empty(filtered.availableCount?'Sin coincidencias para estas fechas':compact?'Sin servicios para programar':'Sin coincidencias','Revisa los filtros o consulta los servicios y sus fechas registradas.'));
   if(filtered.excludedUndated)section.append(notice(filtered.excludedUndated+' registro(s) sin un intervalo completo quedaron fuera del filtro de fechas.'));
   return section;
  }
  const f=filtered.view.gantt,range=overviewGanttRange(source,{from:f.from,to:f.to}),legend=el('div',{class:'po60-legend'},el('span',{},el('i',{class:'po60-legend-plan','aria-hidden':'true'}),'Plan registrado'),el('span',{},el('i',{class:'po60-legend-done','aria-hidden':'true'}),'Tareas completadas'));
  if(range){section.append(el('p',{class:'po60-range',text:dateText(range.from)+' — '+dateText(range.to)}),legend);}
  const table=el('div',{class:'po55-gantt po60-gantt'+(compact?' po60-gantt--compact':' po60-gantt--detail'),'aria-label':compact?'Cronograma simplificado de servicios':'Gantt detallado del proyecto'});
  if(range){
   const DAY=86400000,ticks=[range.min];
   if(range.days>2)ticks.push(range.min+Math.floor((range.days-1)/2)*DAY);
   if(range.max!==range.min)ticks.push(range.max);
   table.append(el('div',{class:'po60-gantt-axis'},el('strong',{text:compact?'Servicio':'Servicio / tarea'}),el('div',{class:'po60-axis-labels'},ticks.map(n=>el('span',{text:new Intl.DateTimeFormat('es-MX',{month:'short',day:'numeric',timeZone:'UTC',...(range.from.slice(0,4)!==range.to.slice(0,4)?{year:'2-digit'}:{})}).format(new Date(n))}))),el('strong',{class:'po60-axis-value',text:'Avance'})));
  }
  for(const row of source){
   const copy=el('div',{class:'po60-gantt-label'},el('strong',{text:row.title}),el('span',{class:'po-muted',text:FIRMS[row.firm_key]+(row.kind==='operational'?' · Tarea independiente':row.kind==='task'?' · '+row.service_title+' · '+row.stage_title:'')}),el('span',{class:'po-muted',text:scheduleCopy(row)}));
   if(row.kind==='task'||row.kind==='operational'){
    copy.append(el('span',{class:'po60-task-state'+(row.overdue?' po-overdue':''),text:STATUSES[row.status]+(row.overdue?' · Atrasada':'')+' · '+(row.assignee_label||'Sin responsable')}));
    if(row.dependency_blocked)copy.append(el('span',{class:'po-muted',text:'En espera de la tarea anterior'}));
   }
   const item=el('article',{class:'po55-gantt-row po55-gantt-row--'+row.kind+' po60-gantt-row','data-gantt-kind':row.kind,'data-gantt-key':row.key},copy);
   const geometry=overviewGanttGeometry(row,range);
   if(geometry){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('po60-gantt-plot');svg.setAttribute('viewBox','0 0 1000 22');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('role','img');svg.setAttribute('aria-label',row.title+': '+dateText(row.start)+' a '+dateText(row.end)+(row.percent===null?' · Sin avance calculable':' · '+row.percent+'% completado'));
    const addRect=(x,width,className)=>{const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('x',String(x));rect.setAttribute('y','4');rect.setAttribute('width',String(width));rect.setAttribute('height','14');rect.setAttribute('rx',String(Math.min(3,width/2)));rect.setAttribute('class',className);svg.append(rect);};
    addRect(0,1000,'po55-gantt-track');addRect(geometry.x,geometry.width,'po55-gantt-bar po55-gantt-bar--'+row.firm_key);
    if(geometry.completeWidth>0)addRect(geometry.x,geometry.completeWidth,'po55-gantt-complete po60-complete--'+row.firm_key);
    item.append(svg);
   }else item.append(el('div',{class:'po60-gantt-plot po60-unplanned',text:row.kind==='service'&&row.detail_available===false?'Sin detalle de fechas':row.schedule_state==='invalid_order'?'Revisar fechas':'Por programar'}));
   item.append(el('div',{class:'po60-gantt-value',text:row.percent===null?'—':row.percent+'%','aria-label':row.percent===null?'Sin avance calculable':row.percent+'% de tareas completadas'}));table.append(item);
  }
  section.append(table);
  if(range)section.append(el('p',{class:'po-muted po60-chart-note',text:'El relleno indica tareas completadas, no el tiempo transcurrido ni avance físico de obra.'}));
  const undated=source.filter(r=>r.schedule_state!=='scheduled').length;
  if(undated)section.append(el('p',{class:'po-muted',text:undated+' registro(s) sin intervalo completo se muestran sin barra.'}));
  if(filtered.excludedUndated)section.append(notice(filtered.excludedUndated+' registro(s) sin un intervalo completo quedaron fuera del filtro de fechas.'));
  return section;
 }
 function renderGantt(){
  const section=el('section',{class:'po60-full-gantt'},el('h3',{text:'Gantt del proyecto'}),el('p',{class:'po-muted',text:'Consulta servicios y tareas por sus fechas programadas. Filtra por servicio o tareas independientes, intervalo de fechas o responsable.'}));
  const controls=el('div',{class:'po60-gantt-filters','aria-label':'Filtros del cronograma'}),result=el('p',{class:'po-muted',role:'status','aria-live':'polite'}),chart=el('div',{class:'po60-chart-container'}),service=el('select',{name:'gantt_service','aria-label':'Servicio del Gantt',disabled:busy}),from=el('input',{type:'date',name:'gantt_from','aria-label':'Desde',disabled:busy}),to=el('input',{type:'date',name:'gantt_to','aria-label':'Hasta',disabled:busy}),assignee=el('select',{name:'gantt_assignee','aria-label':'Responsable del Gantt',disabled:busy});
  service.append(el('option',{value:'all',text:'Todos los servicios y tareas'}));if(model.operational_tasks.length)service.append(el('option',{value:'operational',text:'Tareas independientes'}));for(const row of model.services)service.append(el('option',{value:row.id,text:FIRMS[row.firm_key]+' · '+row.title}));
  for(const row of overviewGanttAssignees(model))assignee.append(el('option',{value:row.value,text:row.label}));
  const field=(caption,input)=>el('label',{class:'po60-filter'},el('span',{text:caption}),input);
  controls.append(field('Servicio',service),field('Desde',from),field('Hasta',to),field('Responsable',assignee),button('Limpiar filtros',()=>{ganttView=normalizeOverviewGanttView(model);sync();publish();redraw();}));
  section.append(controls,result,chart);
  function sync(){const f=ganttView.gantt;service.value=f.serviceId;from.value=f.from;to.value=f.to;assignee.value=f.assignee;}
  function publish(){try{onViewChange?.(ganttView);}catch{/* Presentation state callbacks do not change the authorized data. */}}
  function redraw(){
   const filtered=filteredOverviewGantt(model,ganttView);result.textContent=filtered.invalidRange?'Revisa el intervalo de fechas.':filtered.rows.length+' registro(s)'+(ganttView.gantt.assignee==='all'?'':' · solo tareas del responsable seleccionado');
   chart.replaceChildren(renderGanttChart(filtered));
  }
  function changed(){if(busy)return;ganttView=normalizeOverviewGanttView(model,{projectId:model.project.id,gantt:{serviceId:service.value,from:from.value,to:to.value,assignee:assignee.value}});sync();publish();redraw();}
  for(const control of [service,from,to,assignee])control.addEventListener('change',changed);
  sync();redraw();if(development)section.prepend(development('gantt'));return section;
 }
 function renderPanel(key){
  if(permissions[key]===true&&typeof panels[key]==='function'){
   try{const panel=panels[key]({document,project:model.project,services:model.services,busy});if(panel?.nodeType)return panel;}catch{return notice('No se pudo mostrar esta sección. Actualiza para intentarlo de nuevo.',true);}
  }
  if(key==='billing')return empty('Billing no disponible','La información de Billing de este proyecto todavía no está disponible en esta vista.');
  if(key==='notes')return empty('Notas del proyecto','Esta vista todavía no incluye notas del proyecto para tu acceso.');
  return empty('Archivos del proyecto','Esta vista todavía no incluye los archivos disponibles del proyecto.');
 }
 function draw(){
  if(!available(selected))selected='summary';
  for(const [key,n]of buttons){n.setAttribute('aria-current',key===selected?'page':'false');n.classList.toggle('is-active',key===selected);}
  body.replaceChildren();
  if(status==='loading'||status==='idle'){body.append(notice('Consultando el proyecto…'));return;}
  if(status!=='ready'){body.append(notice(text(loadState?.message)||'No se pudo consultar Overview. Actualiza para intentarlo de nuevo.',true));return;}
  if(!project){body.append(empty('Selecciona un proyecto','Elige un proyecto disponible para consultar su información consolidada.'));return;}
  if(errorMessage||!model){body.append(notice(errorMessage||'No se pudo confirmar el proyecto.',true));return;}
  if(loadState.message)body.append(notice(loadState.message));
  body.append(selected==='summary'?renderSummary():selected==='services'?renderServices():selected==='tasks'?renderTasks():selected==='gantt'?renderGantt():renderPanel(selected));
 }
 draw();return root;
}

/** Staff picker: only project IDs/titles. No directory or cover data is read. */
export function renderOverviewProjectPicker({document,projects=[],onSelectProject,busy=false,message='',requestedCompany=null}={}){
 const el=factory(document),root=el('section',{class:'unara-overview-project-picker','aria-label':'Seleccionar proyecto','aria-busy':busy?'true':'false'}),company=Object.hasOwn(FIRMS,requestedCompany)?FIRMS[requestedCompany]:null;
 root.append(el('header',{class:'opp-heading'},el('h2',{text:'Selecciona un proyecto'}),el('p',{class:'opp-muted',text:company?'Elige un proyecto para el espacio de '+company+'.':'Elige un proyecto disponible para continuar.'})));
 if(message)root.append(el('p',{class:'opp-notice',role:'status',text:message}));
 const source=rows(projects),valid=Array.isArray(projects)&&source.every(row=>row&&typeof row.id==='string'&&row.id&&label(row.title)),unique=new Map(source.map(row=>[row?.id,row]));
 if(!valid||unique.size!==source.length){root.append(el('p',{class:'opp-notice opp-notice--error',role:'alert',text:'No se pudieron confirmar los proyectos disponibles. Actualiza la lectura.'}));return root;}
 const search=el('input',{type:'search',name:'overview_project_search',class:'opp-search',maxLength:240,placeholder:'Buscar proyecto','aria-label':'Buscar proyecto',autocomplete:'off',disabled:busy}),results=el('p',{class:'opp-results',role:'status','aria-live':'polite'}),grid=el('div',{class:'opp-project-grid'}),pagination=el('nav',{class:'opp-pagination','aria-label':'Páginas de proyectos'});
 const ordered=[...unique.values()].sort((a,b)=>a.title.localeCompare(b.title,'es',{numeric:true,sensitivity:'base'}));let page=1;
 root.append(search,results,grid,pagination);
 const button=(text,fn,disabled=false)=>{const node=el('button',{type:'button',class:'opp-page-button',text,disabled:busy||disabled});node.addEventListener('click',()=>{if(!node.disabled)fn();});return node;};
 function draw(){
  const term=fold(search.value),filtered=ordered.filter(project=>!term||fold(project.title).includes(term)),pages=Math.max(1,Math.ceil(filtered.length/24));page=Math.min(page,pages);const start=(page-1)*24,visible=filtered.slice(start,start+24);grid.replaceChildren();pagination.replaceChildren();pagination.hidden=pages<=1;
  results.textContent=busy?'Consultando proyectos…':filtered.length+' proyecto'+(filtered.length===1?'':'s');
  if(!ordered.length&&label(message)&&!busy){results.textContent='';pagination.hidden=true;return;}
  if(!filtered.length){grid.append(el('div',{class:'opp-empty'},el('h3',{text:busy?'Consultando proyectos…':ordered.length?'Sin resultados':'No hay proyectos disponibles'}),el('p',{class:'opp-muted',text:busy?'Estamos comprobando los proyectos disponibles para tu acceso.':ordered.length?'Prueba con otro nombre de proyecto.':'Los proyectos disponibles aparecerán aquí cuando estén asignados a tu acceso.'})));return;}
  for(const project of visible){const node=el('button',{type:'button',class:'opp-project',disabled:busy||typeof onSelectProject!=='function','aria-label':'Abrir proyecto: '+project.title},el('strong',{text:project.title}),el('span',{text:'Ver proyecto','aria-hidden':'true'}));node.addEventListener('click',()=>{if(!node.disabled)onSelectProject(project.id);});grid.append(node);}
  if(pages>1)pagination.append(button('Anterior',()=>{page--;draw();grid.querySelector('.opp-project')?.focus();},page<=1),el('span',{text:'Página '+page+' de '+pages}),button('Siguiente',()=>{page++;draw();grid.querySelector('.opp-project')?.focus();},page>=pages));
 }
 search.addEventListener('input',()=>{if(busy)return;page=1;draw();});draw();return root;
}
